import fp from "fastify-plugin";
import jwt from "@fastify/jwt";
import { env } from "../env.js";

declare module "fastify" {
  interface FastifyInstance {
    authenticate: (req: any, reply: any) => Promise<void>;
  }
}

export default fp(async (app) => {
  await app.register(jwt, {
    secret: env.JWT_ACCESS_SECRET,
    sign: { expiresIn: "15m" },
  });

  app.decorate("authenticate", async (req: any, reply: any) => {
    try {
      await req.jwtVerify();
    } catch {
      reply.code(401).send({ code: "AUTH_TOKEN_INVALID", message: "Invalid or missing access token" });
    }
  });
});
