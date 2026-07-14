import type { FastifyInstance, FastifyRequest } from "fastify";
import { AppError } from "./errors.js";

export type AuthClaims = {
  sub: string; // userId
  role: "customer" | "caretaker" | "admin";
  iat: number;
  exp: number;
};

export const requireAuth = async (req: FastifyRequest): Promise<AuthClaims> => {
  try {
    await req.jwtVerify();
  } catch {
    throw new AppError("AUTH_TOKEN_INVALID", "Invalid or missing access token");
  }
  const claims = req.user as AuthClaims;
  if (!claims?.sub) throw new AppError("AUTH_TOKEN_INVALID");
  return claims;
};

export const requireRole = (claims: AuthClaims, ...roles: AuthClaims["role"][]) => {
  if (!roles.includes(claims.role)) throw new AppError("FORBIDDEN_ROLE");
};

export const registerAuthPlugin = async (app: FastifyInstance) => {
  await app.register(import("@fastify/jwt"), {
    secret: envJwtAccessSecret(),
    sign: { expiresIn: "15m" },
  });
};

import { env } from "../env.js";
const envJwtAccessSecret = () => env.JWT_ACCESS_SECRET;
