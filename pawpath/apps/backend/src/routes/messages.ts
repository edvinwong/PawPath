import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db.js";
import { AppError } from "../errors.js";
import { getIO } from "../ws.js";

const SendMessageBody = z.object({
  body: z.string().min(1).max(2000),
  client_msg_id: z.string().min(1).max(64),
});

const bookingAccess = async (bookingId: string, userId: string) => {
  const b = await prisma.booking.findUnique({ where: { id: bookingId }, include: { caretaker: true } });
  if (!b) throw new AppError("RESOURCE_GONE");
  if (b.customerId !== userId && b.caretaker.userId !== userId) throw new AppError("FORBIDDEN_RESOURCE_OWNER");
  return b;
};

export default async function messageRoutes(app: FastifyInstance) {
  app.get<{ Params: { id: string } }>("/bookings/:id/messages", { preHandler: [app.authenticate] }, async (req: any) => {
    await bookingAccess(req.params.id, req.user.sub);
    return prisma.message.findMany({
      where: { bookingId: req.params.id },
      orderBy: { createdAt: "asc" },
    });
  });

  app.post<{ Params: { id: string } }>("/bookings/:id/messages", { preHandler: [app.authenticate] }, async (req: any) => {
    const b = await bookingAccess(req.params.id, req.user.sub);
    const body = SendMessageBody.parse(req.body);
    // Idempotency: dedupe by client_msg_id
    const existing = await prisma.message.findFirst({
      where: { bookingId: b.id, clientMsgId: body.client_msg_id },
    });
    if (existing) return existing;
    const msg = await prisma.message.create({
      data: { bookingId: b.id, fromUserId: req.user.sub, body: body.body, clientMsgId: body.client_msg_id },
    });
    const io = getIO();
    io?.to(`booking:${b.id}`).emit("message:new", {
      booking_id: b.id,
      message: { id: msg.id, from: msg.fromUserId, body: msg.body, sent_at: msg.createdAt.toISOString() },
    });
    return msg;
  });

  app.post<{ Params: { id: string; mid: string } }>("/bookings/:id/messages/:mid/read", { preHandler: [app.authenticate] }, async (req: any) => {
    await bookingAccess(req.params.id, req.user.sub);
    const m = await prisma.message.update({
      where: { id: req.params.mid },
      data: { readAt: new Date() },
    });
    const io = getIO();
    io?.to(`booking:${req.params.id}`).emit("message:read", {
      booking_id: req.params.id, message_id: m.id, read_by: req.user.sub, read_at: m.readAt!.toISOString(),
    });
    return m;
  });
}
