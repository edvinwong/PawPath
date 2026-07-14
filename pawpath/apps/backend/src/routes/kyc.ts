import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db.js";
import { AppError } from "../errors.js";

export default async function kycRoutes(app: FastifyInstance) {
  app.post("/kyc/start", { preHandler: [app.authenticate] }, async (req: any) => {
    if (req.user.role !== "caretaker") throw new AppError("FORBIDDEN_ROLE");
    const c = await prisma.caretaker.findUnique({ where: { userId: req.user.sub } });
    if (!c) throw new AppError("USER_NOT_FOUND");
    // Real impl: Onfido.sdk.workflow_run_create(...) or Stripe Identity session create
    const sessionId = `kyc_dev_${Date.now()}`;
    await prisma.kycRecord.create({
      data: { caretakerId: c.id, provider: "onfido", status: "pending", data: { sessionId } },
    });
    await prisma.caretaker.update({ where: { id: c.id }, data: { kycStatus: "pending" } });
    return { session_id: sessionId, redirect_url: `https://onfido.example/verify/${sessionId}` };
  });

  app.post("/kyc/resubmit", { preHandler: [app.authenticate] }, async (req: any) => {
    if (req.user.role !== "caretaker") throw new AppError("FORBIDDEN_ROLE");
    const c = await prisma.caretaker.findUnique({ where: { userId: req.user.sub } });
    if (!c) throw new AppError("USER_NOT_FOUND");
    const last = await prisma.kycRecord.findFirst({ where: { caretakerId: c.id }, orderBy: { submittedAt: "desc" } });
    if (last?.status !== "needs_more") throw new AppError("KYC_RESUBMIT_REQUIRED");
    return { ok: true, session_id: `kyc_dev_${Date.now()}` };
  });

  app.get("/kyc/me", { preHandler: [app.authenticate] }, async (req: any) => {
    if (req.user.role !== "caretaker") throw new AppError("FORBIDDEN_ROLE");
    const c = await prisma.caretaker.findUnique({ where: { userId: req.user.sub } });
    if (!c) throw new AppError("USER_NOT_FOUND");
    return {
      kyc_status: c.kycStatus,
      records: await prisma.kycRecord.findMany({ where: { caretakerId: c.id }, orderBy: { submittedAt: "desc" } }),
    };
  });
}
