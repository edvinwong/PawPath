import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db.js";
import { AppError } from "../errors.js";
import { PLATFORM_FEE_PCT } from "../env.js";
import { enqueuePayout } from "../queue/notify.js";

const IntentBody = z.object({
  booking_id: z.string().uuid(),
  idempotency_key: z.string().min(1).max(120),
});

const ConfirmBody = z.object({
  payment_intent_id: z.string().min(1),
  booking_id: z.string().uuid(),
});

export default async function paymentRoutes(app: FastifyInstance) {
  app.post("/payments/intent", { preHandler: [app.authenticate] }, async (req: any) => {
    const body = IntentBody.parse(req.body);
    const b = await prisma.booking.findUnique({ where: { id: body.booking_id }, include: { caretaker: true } });
    if (!b) throw new AppError("RESOURCE_GONE");
    if (b.customerId !== req.user.sub) throw new AppError("FORBIDDEN_RESOURCE_OWNER");
    // Idempotency via booking.payment_intent_id
    if (b.paymentIntentId) return { payment_intent_id: b.paymentIntentId, client_secret: `pi_${b.paymentIntentId}_secret_dev` };
    // Real impl: stripe.paymentIntents.create({ amount: b.totalCents, currency: b.currency.toLowerCase(), transfer_group: `tg_${b.id}`, ... }, { idempotencyKey: body.idempotency_key })
    const piId = `pi_dev_${b.id.slice(0, 8)}`;
    await prisma.booking.update({
      where: { id: b.id },
      data: { paymentIntentId: piId, transferGroup: `tg_${b.id}` },
    });
    return { payment_intent_id: piId, client_secret: `${piId}_secret_dev` };
  });

  app.post("/payments/confirm", { preHandler: [app.authenticate] }, async (req: any) => {
    const body = ConfirmBody.parse(req.body);
    const b = await prisma.booking.findUnique({ where: { id: body.booking_id } });
    if (!b) throw new AppError("RESOURCE_GONE");
    if (b.paymentIntentId !== body.payment_intent_id) throw new AppError("PAYMENT_INTENT_FAILED");
    // Real impl: stripe.paymentIntents.retrieve(...) — confirm status
    return { booking_id: b.id, status: "succeeded" };
  });

  app.get<{ Params: { id: string } }>("/payments/:id", { preHandler: [app.authenticate] }, async (req: any) => {
    const p = await prisma.payout.findUnique({ where: { id: req.params.id }, include: { booking: { include: { caretaker: true } } } });
    if (!p) throw new AppError("RESOURCE_GONE");
    if (p.booking.caretaker.userId !== req.user.sub) throw new AppError("FORBIDDEN_RESOURCE_OWNER");
    return p;
  });

  app.get("/me/payouts", { preHandler: [app.authenticate] }, async (req: any) => {
    if (req.user.role !== "caretaker") throw new AppError("FORBIDDEN_ROLE");
    const c = await prisma.caretaker.findUnique({ where: { userId: req.user.sub } });
    if (!c) throw new AppError("USER_NOT_FOUND");
    return prisma.payout.findMany({ where: { caretakerId: c.id }, orderBy: { scheduledFor: "desc" } });
  });

  // Internal: enqueue due payouts (called by cron / scheduler)
  app.post("/internal/payouts/run", async () => {
    const due = await prisma.payout.findMany({
      where: { status: "pending", scheduledFor: { lte: new Date() } },
      take: 50,
    });
    for (const p of due) await enqueuePayout(p.id);
    return { enqueued: due.length };
  });
}
