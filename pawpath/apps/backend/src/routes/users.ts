import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db.js";
import { AppError } from "../errors.js";

const UpdateMeBody = z.object({
  name: z.string().min(1).max(120).optional(),
  phone: z.string().min(6).optional(),
  photo_url: z.string().url().optional(),
});

const RegisterDeviceBody = z.object({
  platform: z.enum(["ios", "android"]),
  push_token: z.string().min(1),
  app_version: z.string().optional(),
});

export default async function userRoutes(app: FastifyInstance) {
  app.get("/users/me", { preHandler: [app.authenticate] }, async (req: any) => {
    const u = await prisma.user.findUnique({
      where: { id: req.user.sub },
      include: { caretaker: true, notificationPrefs: true },
    });
    if (!u) throw new AppError("USER_NOT_FOUND");
    const { passwordHash, ...rest } = u as any;
    return rest;
  });

  app.patch("/users/me", { preHandler: [app.authenticate] }, async (req: any) => {
    const body = UpdateMeBody.parse(req.body);
    const u = await prisma.user.update({ where: { id: req.user.sub }, data: body });
    const { passwordHash, ...rest } = u as any;
    return rest;
  });

  app.delete("/users/me", { preHandler: [app.authenticate] }, async (req: any) => {
    // Soft delete; 90d grace before hard delete job runs
    await prisma.user.update({ where: { id: req.user.sub }, data: { status: "suspended", deletedAt: new Date() } });
    return { ok: true };
  });

  app.get<{ Params: { id: string } }>("/users/:id", async (req) => {
    const u = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: { id: true, name: true, createdAt: true, caretaker: { select: { bio: true, ratingAvg: true, ratingCount: true } } },
    });
    if (!u) throw new AppError("USER_NOT_FOUND");
    return u;
  });

  app.post("/users/me/devices", { preHandler: [app.authenticate] }, async (req: any) => {
    const body = RegisterDeviceBody.parse(req.body);
    const d = await prisma.device.upsert({
      where: { pushToken: body.push_token },
      update: { lastSeen: new Date(), platform: body.platform, appVersion: body.app_version },
      create: { userId: req.user.sub, platform: body.platform, pushToken: body.push_token, appVersion: body.app_version },
    });
    return d;
  });
}
