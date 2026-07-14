import type { FastifyInstance } from "fastify";
import Stripe from "stripe";
import { prisma } from "../db.js";
import { env } from "../env.js";
import { AppError } from "../errors.js";
import { enqueueNotification } from "../queue/notify.js";

const stripe = new Stripe(env.STRIPE_SECRET_KEY, { apiVersion: "2024-06-20" as any });

const WEBHOOK_EVENTS: Set<Stripe.Event["type"]> = new Set([
  "payment_intent.succeeded",
  "payment_intent.payment_failed",
  "charge.refunded",
  "charge.dispute.created",
  "charge.dispute.closed",
  "account.updated",
  "transfer.created",
  "transfer.failed",
]);

export default async function webhookRoutes(app: FastifyInstance) {
  // Stripe needs raw body for signature verification
  app.addContentTypeParser("application/json", { parseAs: "buffer" }, (_req, body, done) => done(null, body));

  app.post("/webhooks/stripe", async (req, reply) => {
    const sig = req.headers["stripe-signature"];
    if (!sig) throw new AppError("AUTH_TOKEN_INVALID", "Missing stripe-signature");
    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(req.body as Buffer, sig as string, env.STRIPE_WEBHOOK_SECRET);
    } catch (err: any) {
      throw new AppError("VALIDATION_FAILED", `Stripe signature verification failed: ${err.message}`);
    }

    if (!WEBHOOK_EVENTS.has(event.type)) return reply.send({ received: true });

    // Idempotency via Stripe event id (24h dedupe)
    const dedupKey = `wh:${event.id}`;
    const set = await (await import("../redis.js")).redis.set(dedupKey, "1", "EX", 86400, "NX");
    if (set !== "OK") return reply.send({ received: true, deduped: true });

    switch (event.type) {
      case "payment_intent.succeeded": {
        const pi = event.data.object as Stripe.PaymentIntent;
        const b = await prisma.booking.findFirst({ where: { paymentIntentId: pi.id } });
        if (b) await enqueueNotification({ event: "payment_succeeded", recipientId: b.customerId, bookingId: b.id });
        break;
      }
      case "payment_intent.payment_failed": {
        const pi = event.data.object as Stripe.PaymentIntent;
        const b = await prisma.booking.findFirst({ where: { paymentIntentId: pi.id } });
        if (b) await enqueueNotification({ event: "payment_failed", recipientId: b.customerId, bookingId: b.id });
        break;
      }
      case "charge.refunded": {
        const ch = event.data.object as Stripe.Charge;
        const b = await prisma.booking.findFirst({ where: { paymentIntentId: ch.payment_intent as string } });
        if (b) await enqueueNotification({ event: "refund_issued", recipientId: b.customerId, bookingId: b.id });
        break;
      }
      case "charge.dispute.created": {
        const dp = event.data.object as Stripe.Dispute;
        const b = await prisma.booking.findFirst({ where: { paymentIntentId: dp.payment_intent as string }, include: { caretaker: true } });
        if (b) {
          await prisma.dispute.create({
            data: { bookingId: b.id, filedBy: b.customerId, reason: dp.reason, status: "open" },
          });
          await enqueueNotification({ event: "dispute_opened", recipientId: b.caretakerId, bookingId: b.id });
        }
        break;
      }
      case "charge.dispute.closed":
        // handled by admin route; emit notification if needed
        break;
      case "account.updated": {
        const acc = event.data.object as Stripe.Account;
        await prisma.caretaker.updateMany({
          where: { stripeAccountId: acc.id },
          data: { isActive: !!(acc.charges_enabled && acc.payouts_enabled) },
        });
        break;
      }
      case "transfer.created": {
        const t = event.data.object as Stripe.Transfer;
        const p = await prisma.payout.findFirst({ where: { stripeTransferId: t.id } });
        if (p) {
          await prisma.payout.update({ where: { id: p.id }, data: { status: "paid" } });
          await enqueueNotification({ event: "payout_paid", recipientId: p.caretakerId });
        }
        break;
      }
      case "transfer.failed": {
        const t = event.data.object as Stripe.Transfer;
        const p = await prisma.payout.findFirst({ where: { stripeTransferId: t.id } });
        if (p) {
          await prisma.payout.update({ where: { id: p.id }, data: { status: "failed", failureCode: t.failure_code ?? null } });
          await enqueueNotification({ event: "payout_failed", recipientId: p.caretakerId });
        }
        break;
      }
    }

    return reply.send({ received: true });
  });

  // KYC webhooks (Onfido / Stripe Identity)
  app.post("/webhooks/kyc", async (req, reply) => {
    const body = req.body as { provider: string; caretaker_id: string; status: "approved" | "rejected" | "needs_more" };
    await prisma.caretaker.update({
      where: { id: body.caretaker_id },
      data: { kycStatus: body.status === "approved" ? "verified" : body.status === "rejected" ? "rejected" : "pending" },
    });
    await prisma.kycRecord.create({
      data: {
        caretakerId: body.caretaker_id,
        provider: body.provider as any,
        status: body.status,
        data: req.body as any,
        reviewedAt: new Date(),
      },
    });
    return reply.send({ ok: true });
  });
}
