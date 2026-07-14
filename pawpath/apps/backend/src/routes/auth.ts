import { z } from "zod";
import type { FastifyInstance } from "fastify";
import { nanoid } from "nanoid";
import argon2 from "argon2";
import { prisma } from "../db.js";
import { AppError } from "../errors.js";
import { env } from "../env.js";
import { redis } from "../redis.js";

const SignupBody = z.object({
  email: z.string().email(),
  phone: z.string().min(6).optional(),
  password: z.string().min(8).max(128),
  name: z.string().min(1).max(120),
  role: z.enum(["customer", "caretaker"]),
});

const LoginBody = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const RefreshBody = z.object({ refresh_token: z.string().min(1) });

const ForgotBody = z.object({ email: z.string().email() });
const ResetBody = z.object({
  token: z.string().min(1),
  new_password: z.string().min(8).max(128),
});

const VerifyEmailBody = z.object({ token: z.string().min(1) });
const VerifyPhoneBody = z.object({ code: z.string().length(6), phone: z.string().min(6) });

const issueTokens = async (app: any, userId: string, role: "customer" | "caretaker" | "admin") => {
  const access = await app.jwt.sign({ sub: userId, role });
  const refresh = nanoid(64);
  const tokenHash = await argon2.hash(refresh);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await prisma.refreshToken.create({ data: { userId, tokenHash, expiresAt } });
  await redis.set(`rt:${refresh.slice(0, 16)}`, userId, "EX", 30 * 24 * 60 * 60);
  return { access_token: access, refresh_token: refresh };
};

export default async function authRoutes(app: FastifyInstance) {
  app.post("/auth/signup", async (req, reply) => {
    const body = SignupBody.parse(req.body);
    const exists = await prisma.user.findUnique({ where: { email: body.email } });
    if (exists) throw new AppError("VALIDATION_FAILED", "Email already registered");
    const passwordHash = await argon2.hash(body.password);
    const user = await prisma.user.create({
      data: {
        email: body.email,
        phone: body.phone,
        name: body.name,
        role: body.role,
        passwordHash,
        ...(body.role === "caretaker"
          ? { caretaker: { create: { kycStatus: "unverified" } } }
          : {}),
        notificationPrefs: { create: {} },
      },
    });
    const tokens = await issueTokens(app, user.id, user.role as any);
    return reply.code(201).send({ user: { id: user.id, email: user.email, role: user.role }, ...tokens });
  });

  app.post("/auth/login", async (req, reply) => {
    const body = LoginBody.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: body.email } });
    if (!user) throw new AppError("AUTH_INVALID_CREDENTIALS");
    if (user.status === "suspended") throw new AppError("USER_SUSPENDED");
    const ok = await argon2.verify(user.passwordHash, body.password);
    if (!ok) throw new AppError("AUTH_INVALID_CREDENTIALS");
    const tokens = await issueTokens(app, user.id, user.role as any);
    return reply.send({ user: { id: user.id, email: user.email, role: user.role }, ...tokens });
  });

  app.post("/auth/refresh", async (req, reply) => {
    const { refresh_token } = RefreshBody.parse(req.body);
    const prefix = refresh_token.slice(0, 16);
    const userId = await redis.get(`rt:${prefix}`);
    if (!userId) throw new AppError("AUTH_REFRESH_INVALID");
    const tokens = await prisma.refreshToken.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
    });
    let matched: { id: string } | null = null;
    for (const t of tokens) {
      if (await argon2.verify(t.tokenHash, refresh_token)) {
        matched = t;
        break;
      }
    }
    if (!matched) throw new AppError("AUTH_REFRESH_INVALID");
    await prisma.refreshToken.update({ where: { id: matched.id }, data: { revokedAt: new Date() } });
    await redis.del(`rt:${prefix}`);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError("AUTH_REFRESH_INVALID");
    const fresh = await issueTokens(app, user.id, user.role as any);
    return reply.send(fresh);
  });

  app.post("/auth/logout", { preHandler: [app.authenticate] }, async (req: any, reply) => {
    const { refresh_token } = RefreshBody.parse(req.body);
    const prefix = refresh_token.slice(0, 16);
    await redis.del(`rt:${prefix}`);
    await prisma.refreshToken.updateMany({
      where: { userId: req.user.sub, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return reply.code(204).send();
  });

  app.post("/auth/forgot-password", async (req, reply) => {
    const { email } = ForgotBody.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      const token = nanoid(48);
      await redis.set(`pwreset:${token}`, user.id, "EX", 60 * 60);
      // Enqueue email job — BullMQ worker picks it up
      // await enqueueEmail({ to: email, template: "password_reset", data: { token } });
      void token; // wired in queue/email.ts
    }
    return reply.send({ ok: true });
  });

  app.post("/auth/reset-password", async (req, reply) => {
    const { token, new_password } = ResetBody.parse(req.body);
    const userId = await redis.get(`pwreset:${token}`);
    if (!userId) throw new AppError("AUTH_TOKEN_INVALID", "Invalid or expired reset token");
    const passwordHash = await argon2.hash(new_password);
    await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
    await redis.del(`pwreset:${token}`);
    return reply.send({ ok: true });
  });

  app.post("/auth/verify-email", async (req, reply) => {
    const { token } = VerifyEmailBody.parse(req.body);
    const userId = await redis.get(`emailverify:${token}`);
    if (!userId) throw new AppError("AUTH_TOKEN_INVALID", "Invalid or expired email token");
    await prisma.user.update({ where: { id: userId }, data: { emailVerified: true } });
    await redis.del(`emailverify:${token}`);
    return reply.send({ ok: true });
  });

  app.post("/auth/verify-phone", { preHandler: [app.authenticate] }, async (req: any, reply) => {
    const { code, phone } = VerifyPhoneBody.parse(req.body);
    const expected = await redis.get(`phoneverify:${req.user.sub}`);
    if (expected !== code) throw new AppError("VALIDATION_FAILED", "Invalid verification code");
    await prisma.user.update({
      where: { id: req.user.sub },
      data: { phone, phoneVerified: true },
    });
    await redis.del(`phoneverify:${req.user.sub}`);
    return reply.send({ ok: true });
  });
}
