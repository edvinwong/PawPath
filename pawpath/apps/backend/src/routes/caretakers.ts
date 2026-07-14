import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db.js";
import { AppError } from "../errors.js";

const CaretakerUpdateBody = z.object({
  bio: z.string().max(2000).optional(),
  address: z.string().max(500).optional(),
  service_radius_km: z.number().int().min(1).max(100).optional(),
  hourly_rate_cents: z.number().int().min(0).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

export default async function caretakerRoutes(app: FastifyInstance) {
  app.get<{ Params: { id: string } }>("/caretakers/:id", async (req) => {
    const c = await prisma.caretaker.findUnique({
      where: { id: req.params.id },
      include: { user: { select: { id: true, name: true, createdAt: true } } },
    });
    if (!c) throw new AppError("USER_NOT_FOUND");
    return c;
  });

  app.get<{ Params: { id: string } }>("/caretakers/:id/listings", async (req) => {
    return prisma.listing.findMany({
      where: { caretakerId: req.params.id, isVisible: true, deletedAt: null },
      orderBy: { createdAt: "desc" },
    });
  });

  app.patch("/caretakers/me", { preHandler: [app.authenticate] }, async (req: any) => {
    if (req.user.role !== "caretaker") throw new AppError("FORBIDDEN_ROLE");
    const body = CaretakerUpdateBody.parse(req.body);
    const caretaker = await prisma.caretaker.findUnique({ where: { userId: req.user.sub } });
    if (!caretaker) throw new AppError("USER_NOT_FOUND");
    const { lat, lng, ...rest } = body;
    // For PostGIS update use raw SQL:
    // UPDATE caretakers SET location = ST_SetSRID(ST_MakePoint($1,$2),4326)::geography WHERE id = $3
    if (lat !== undefined && lng !== undefined) {
      await prisma.$executeRawUnsafe(
        `UPDATE caretakers SET location = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography WHERE id = $3`,
        lng, lat, caretaker.id,
      );
    }
    return prisma.caretaker.update({ where: { id: caretaker.id }, data: rest });
  });

  app.post("/caretakers/me/onboard", { preHandler: [app.authenticate] }, async (req: any) => {
    if (req.user.role !== "caretaker") throw new AppError("FORBIDDEN_ROLE");
    // Stripe Connect Express onboarding — returns AccountLink URL
    // Real impl: stripe.accountLinks.create(...)
    return { url: `https://connect.stripe.com/setup/e/acct_${req.user.sub.slice(0, 8)}` };
  });

  app.get("/caretakers/me/stats", { preHandler: [app.authenticate] }, async (req: any) => {
    if (req.user.role !== "caretaker") throw new AppError("FORBIDDEN_ROLE");
    const caretaker = await prisma.caretaker.findUnique({ where: { userId: req.user.sub } });
    if (!caretaker) throw new AppError("USER_NOT_FOUND");
    const [completed, total, grossCents] = await Promise.all([
      prisma.booking.count({ where: { caretakerId: caretaker.id, state: "completed" } }),
      prisma.booking.count({ where: { caretakerId: caretaker.id, state: { in: ["completed", "cancelled", "expired"] } } }),
      prisma.booking.aggregate({
        _sum: { subtotalCents: true },
        where: { caretakerId: caretaker.id, state: "completed" },
      }),
    ]);
    return {
      completed_bookings: completed,
      total_bookings: total,
      completion_rate: total > 0 ? completed / total : 0,
      gross_earnings_cents: grossCents._sum.subtotalCents ?? 0,
      rating_avg: caretaker.ratingAvg,
      rating_count: caretaker.ratingCount,
    };
  });

  // Geo search: postgis distance
  app.get("/search/caretakers", async (req) => {
    const lat = parseFloat((req.query as any).lat);
    const lng = parseFloat((req.query as any).lng);
    const radiusKm = parseFloat((req.query as any).radius_km ?? "15");
    const petType = (req.query as any).pet_type as string | undefined;
    if (Number.isNaN(lat) || Number.isNaN(lng)) throw new AppError("VALIDATION_FAILED", "lat & lng required");
    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT c.id, c.bio, c.rating_avg, c.rating_count, c.hourly_rate_cents,
              ST_Distance(c.location, ST_SetSRID(ST_MakePoint($1,$2),4326)::geography) AS distance_m
       FROM caretakers c
       JOIN users u ON u.id = c.user_id
       WHERE c.is_active = true
         AND c.kyc_status = 'verified'
         AND ST_DWithin(c.location, ST_SetSRID(ST_MakePoint($1,$2),4326)::geography, $3)
         ${petType ? "AND c.id IN (SELECT l.caretaker_id FROM listings l WHERE l.services @> $4)" : ""}
       ORDER BY distance_m ASC
       LIMIT 50`,
      lng, lat, radiusKm * 1000,
      ...(petType ? [JSON.stringify([{ pet_type: petType }])] : []),
    );
    return rows;
  });
}
