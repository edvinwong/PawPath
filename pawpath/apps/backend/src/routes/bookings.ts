import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db.js";
import { AppError } from "../errors.js";
import { PLATFORM_FEE_PCT } from "../env.js";
import { getIO } from "../ws.js";
import { enqueueNotification } from "../queue/notify.js";

const CreateBookingBody = z.object({
  listing_id: z.string().uuid(),
  pet_id: z.string().uuid(),
  start_at: z.string().datetime(),
  end_at: z.string().datetime(),
  address: z.string().min(1).max(500).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  notes: z.string().max(2000).optional(),
});

const CancelBody = z.object({
  reason: z.enum([
    "customer_changed_mind", "customer_schedule_conflict", "customer_no_show",
    "caretaker_no_show", "caretaker_emergency", "pet_illness",
    "weather", "force_majeure", "duplicate_booking", "other",
  ]),
  detail: z.string().max(500).optional(),
});

const ExtensionBody = z.object({ new_end_at: z.string().datetime() });
const ExtensionDecisionBody = z.object({ accept: z.boolean() });

/** Returns refund % to customer and payout % to caretaker for a customer cancellation. */
export const customerCancelPolicy = (msToStart: number) => {
  if (msToStart > 7 * 24 * 60 * 60 * 1000) return { refundPct: 1.0, payoutPct: 0.0 };
  if (msToStart > 24 * 60 * 60 * 1000) return { refundPct: 1.0, payoutPct: 0.0 };
  if (msToStart > 12 * 60 * 60 * 1000) return { refundPct: 0.5, payoutPct: 0.0 };
  if (msToStart > 2 * 60 * 60 * 1000) return { refundPct: 0.25, payoutPct: 0.0 };
  if (msToStart > 0) return { refundPct: 0.0, payoutPct: 0.0 };
  return { refundPct: 0.0, payoutPct: 0.0 };
};

/** Caretaker cancellation: customer always 100% refund; caretaker gets diminishing goodwill. */
export const caretakerCancelPolicy = (msToStart: number) => {
  if (msToStart > 7 * 24 * 60 * 60 * 1000) return { refundPct: 1.0, payoutPct: 0.0 };
  if (msToStart > 24 * 60 * 60 * 1000) return { refundPct: 1.0, payoutPct: 0.5 };
  if (msToStart > 12 * 60 * 60 * 1000) return { refundPct: 1.0, payoutPct: 0.25 };
  if (msToStart > 2 * 60 * 60 * 1000) return { refundPct: 1.0, payoutPct: 0.10 };
  return { refundPct: 1.0, payoutPct: 0.0 };
};

const transition = async (bookingId: string, from: string, to: string, actor: string, reason?: string) => {
  const b = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!b) throw new AppError("RESOURCE_GONE");
  if (b.state !== from) throw new AppError("BOOKING_INVALID_STATE_TRANSITION", `Expected state ${from}, got ${b.state}`);
  const updated = await prisma.booking.update({
    where: { id: bookingId },
    data: { state: to as any, version: { increment: 1 } },
  });
  await prisma.bookingEvent.create({
    data: { bookingId, fromState: from as any, toState: to as any, actor, reason },
  });
  const io = getIO();
  io?.to(`booking:${bookingId}`).emit("booking:state_changed", {
    booking_id: bookingId, from_state: from, to_state: to, at: new Date().toISOString(), actor,
  });
  return updated;
};

export default async function bookingRoutes(app: FastifyInstance) {
  app.post("/bookings", { preHandler: [app.authenticate] }, async (req: any) => {
    if (req.user.role !== "customer") throw new AppError("FORBIDDEN_ROLE");
    const body = CreateBookingBody.parse(req.body);
    const startAt = new Date(body.start_at);
    const endAt = new Date(body.end_at);
    if (startAt >= endAt) throw new AppError("VALIDATION_FAILED", "start_at must be < end_at");

    const listing = await prisma.listing.findUnique({ where: { id: body.listing_id } });
    if (!listing || !listing.isVisible || listing.deletedAt) throw new AppError("RESOURCE_GONE");
    const caretaker = await prisma.caretaker.findUnique({ where: { id: listing.caretakerId } });
    if (!caretaker || caretaker.kycStatus !== "verified") throw new AppError("BOOKING_CARETAKER_KYC_INCOMPLETE");

    const pet = await prisma.pet.findUnique({ where: { id: body.pet_id } });
    if (!pet || pet.archivedAt || pet.ownerId !== req.user.sub) throw new AppError("BOOKING_PET_PROFILE_INCOMPLETE");

    const subtotal = listing.priceCents;
    const fee = Math.round(subtotal * PLATFORM_FEE_PCT);
    const total = subtotal + fee;

    const booking = await prisma.$transaction(async (tx) => {
      const b = await tx.booking.create({
        data: {
          listingId: listing.id,
          customerId: req.user.sub,
          caretakerId: listing.caretakerId,
          petId: pet.id,
          state: "pending",
          startAt, endAt,
          subtotalCents: subtotal,
          feeCents: fee,
          totalCents: total,
          address: body.address,
          notes: body.notes,
        },
      });
      if (body.lat !== undefined && body.lng !== undefined) {
        await tx.$executeRawUnsafe(
          `UPDATE bookings SET location = ST_SetSRID(ST_MakePoint($1,$2),4326)::geography WHERE id = $3`,
          body.lng, body.lat, b.id,
        );
      }
      return b;
    });

    await enqueueNotification({ event: "booking_new_request", recipientId: listing.caretakerId, bookingId: booking.id });
    await enqueueNotification({ event: "booking_request_sent", recipientId: req.user.sub, bookingId: booking.id });
    return booking;
  });

  app.get("/bookings", { preHandler: [app.authenticate] }, async (req: any) => {
    const where = req.user.role === "caretaker"
      ? { caretaker: { userId: req.user.sub } }
      : { customerId: req.user.sub };
    return prisma.booking.findMany({ where, orderBy: { startAt: "desc" } });
  });

  app.get<{ Params: { id: string } }>("/bookings/:id", { preHandler: [app.authenticate] }, async (req: any) => {
    const b = await prisma.booking.findUnique({
      where: { id: req.params.id },
      include: { messages: { take: 50, orderBy: { createdAt: "asc" } }, review: true, pet: true, listing: true },
    });
    if (!b) throw new AppError("RESOURCE_GONE");
    if (b.customerId !== req.user.sub && req.user.role !== "admin") {
      const c = await prisma.caretaker.findUnique({ where: { id: b.caretakerId } });
      if (c?.userId !== req.user.sub) throw new AppError("FORBIDDEN_RESOURCE_OWNER");
    }
    return b;
  });

  app.patch<{ Params: { id: string } }>("/bookings/:id/cancel", { preHandler: [app.authenticate] }, async (req: any) => {
    const body = CancelBody.parse(req.body);
    const b = await prisma.booking.findUnique({ where: { id: req.params.id }, include: { caretaker: true } });
    if (!b) throw new AppError("RESOURCE_GONE");
    const isCustomer = b.customerId === req.user.sub;
    const isCaretaker = b.caretaker.userId === req.user.sub;
    if (!isCustomer && !isCaretaker) throw new AppError("FORBIDDEN_RESOURCE_OWNER");
    if (["completed", "cancelled", "expired"].includes(b.state)) throw new AppError("BOOKING_INVALID_STATE_TRANSITION");
    const msToStart = b.startAt.getTime() - Date.now();
    const policy = isCaretaker ? caretakerCancelPolicy(msToStart) : customerCancelPolicy(msToStart);
    await prisma.booking.update({
      where: { id: b.id },
      data: { state: "cancelled", cancelReason: body.reason, version: { increment: 1 } },
    });
    await prisma.bookingEvent.create({
      data: { bookingId: b.id, fromState: b.state, toState: "cancelled", actor: req.user.sub, reason: body.reason },
    });
    // Real impl: enqueue refund (customer payout % of subtotal) + caretaker payout (policy.payoutPct) + Stripe transfer
    return { booking_id: b.id, refund_pct: policy.refundPct, payout_pct: policy.payoutPct, reason: body.reason };
  });

  app.patch<{ Params: { id: string } }>("/bookings/:id/accept", { preHandler: [app.authenticate] }, async (req: any) => {
    const b = await prisma.booking.findUnique({ where: { id: req.params.id }, include: { caretaker: true } });
    if (!b) throw new AppError("RESOURCE_GONE");
    if (b.caretaker.userId !== req.user.sub) throw new AppError("FORBIDDEN_RESOURCE_OWNER");
    return transition(b.id, "pending", "confirmed", req.user.sub);
  });

  app.patch<{ Params: { id: string } }>("/bookings/:id/decline", { preHandler: [app.authenticate] }, async (req: any) => {
    const b = await prisma.booking.findUnique({ where: { id: req.params.id }, include: { caretaker: true } });
    if (!b) throw new AppError("RESOURCE_GONE");
    if (b.caretaker.userId !== req.user.sub) throw new AppError("FORBIDDEN_RESOURCE_OWNER");
    return transition(b.id, "pending", "cancelled", req.user.sub, "caretaker_declined");
  });

  app.patch<{ Params: { id: string } }>("/bookings/:id/start", { preHandler: [app.authenticate] }, async (req: any) => {
    const b = await prisma.booking.findUnique({ where: { id: req.params.id }, include: { caretaker: true } });
    if (!b) throw new AppError("RESOURCE_GONE");
    if (b.caretaker.userId !== req.user.sub) throw new AppError("FORBIDDEN_RESOURCE_OWNER");
    if (b.state !== "confirmed") throw new AppError("BOOKING_INVALID_STATE_TRANSITION");
    return transition(b.id, "confirmed", "in_progress", req.user.sub);
  });

  app.patch<{ Params: { id: string } }>("/bookings/:id/complete", { preHandler: [app.authenticate] }, async (req: any) => {
    const b = await prisma.booking.findUnique({ where: { id: req.params.id }, include: { caretaker: true } });
    if (!b) throw new AppError("RESOURCE_GONE");
    if (b.caretaker.userId !== req.user.sub) throw new AppError("FORBIDDEN_RESOURCE_OWNER");
    if (b.state !== "in_progress") throw new AppError("BOOKING_INVALID_STATE_TRANSITION");
    const updated = await transition(b.id, "in_progress", "completed", req.user.sub);
    // Schedule payout for 48h later (allow dispute window)
    await prisma.payout.create({
      data: {
        bookingId: updated.id,
        caretakerId: updated.caretakerId,
        amountCents: updated.subtotalCents - updated.feeCents,
        currency: updated.currency,
        scheduledFor: new Date(Date.now() + 48 * 60 * 60 * 1000),
      },
    });
    return updated;
  });

  app.patch<{ Params: { id: string } }>("/bookings/:id/extend", { preHandler: [app.authenticate] }, async (req: any) => {
    const body = ExtensionBody.parse(req.body);
    const b = await prisma.booking.findUnique({ where: { id: req.params.id }, include: { caretaker: true } });
    if (!b) throw new AppError("RESOURCE_GONE");
    if (b.caretaker.userId !== req.user.sub) throw new AppError("FORBIDDEN_RESOURCE_OWNER");
    const ext = await prisma.extension.create({
      data: { bookingId: b.id, requestedBy: req.user.sub, newEndAt: new Date(body.new_end_at) },
    });
    return ext;
  });

  app.patch<{ Params: { id: string; extId: string } }>("/bookings/:id/extend/:extId", { preHandler: [app.authenticate] }, async (req: any) => {
    const body = ExtensionDecisionBody.parse(req.body);
    const b = await prisma.booking.findUnique({ where: { id: req.params.id } });
    if (!b || b.customerId !== req.user.sub) throw new AppError("FORBIDDEN_RESOURCE_OWNER");
    const ext = await prisma.extension.update({
      where: { id: req.params.extId },
      data: { status: body.accept ? "accepted" : "declined", resolvedAt: new Date() },
    });
    if (body.accept) {
      await prisma.booking.update({ where: { id: b.id }, data: { endAt: ext.newEndAt } });
    }
    return ext;
  });
}
