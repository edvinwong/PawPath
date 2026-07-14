import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db.js";
import { AppError } from "../errors.js";

const ReviewBody = z.object({
  booking_id: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  body: z.string().max(2000).optional(),
});

const ResponseBody = z.object({ body: z.string().min(1).max(1000) });

export default async function reviewRoutes(app: FastifyInstance) {
  app.post("/reviews", { preHandler: [app.authenticate] }, async (req: any) => {
    if (req.user.role !== "customer") throw new AppError("FORBIDDEN_ROLE");
    const body = ReviewBody.parse(req.body);
    const b = await prisma.booking.findUnique({ where: { id: body.booking_id } });
    if (!b) throw new AppError("RESOURCE_GONE");
    if (b.customerId !== req.user.sub) throw new AppError("FORBIDDEN_RESOURCE_OWNER");
    if (b.state !== "completed") throw new AppError("BOOKING_INVALID_STATE_TRANSITION", "Booking not completed");
    if (new Date().getTime() - b.updatedAt.getTime() > 72 * 60 * 60 * 1000) {
      throw new AppError("BOOKING_CANCEL_WINDOW_EXPIRED", "Review window expired");
    }
    const review = await prisma.review.create({
      data: { bookingId: b.id, customerId: b.customerId, caretakerId: b.caretakerId, rating: body.rating, body: body.body },
    });
    // Recompute rating avg/count
    const agg = await prisma.review.aggregate({
      _avg: { rating: true }, _count: { rating: true },
      where: { caretakerId: b.caretakerId },
    });
    await prisma.caretaker.update({
      where: { id: b.caretakerId },
      data: { ratingAvg: agg._avg.rating as any, ratingCount: agg._count.rating },
    });
    return review;
  });

  app.get<{ Params: { id: string } }>("/caretakers/:id/reviews", async (req) => {
    return prisma.review.findMany({
      where: { caretakerId: req.params.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
  });

  app.post<{ Params: { id: string } }>("/reviews/:id/response", { preHandler: [app.authenticate] }, async (req: any) => {
    if (req.user.role !== "caretaker") throw new AppError("FORBIDDEN_ROLE");
    const body = ResponseBody.parse(req.body);
    const r = await prisma.review.findUnique({ where: { id: req.params.id }, include: { booking: { include: { caretaker: true } } } });
    if (!r) throw new AppError("RESOURCE_GONE");
    if (r.booking.caretaker.userId !== req.user.sub) throw new AppError("FORBIDDEN_RESOURCE_OWNER");
    return prisma.review.update({
      where: { id: r.id },
      data: { caretakerResponse: body.body, caretakerRespondedAt: new Date() },
    });
  });
}
