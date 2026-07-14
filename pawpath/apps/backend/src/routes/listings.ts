import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db.js";
import { AppError } from "../errors.js";

const ListingBody = z.object({
  title: z.string().min(1).max(120),
  description: z.string().max(4000).optional(),
  price_cents: z.number().int().min(0),
  currency: z.string().length(3).default("EUR"),
  services: z.array(z.object({
    type: z.enum(["day_care", "visit", "overnight", "boarding"]),
    pet_type: z.enum(["dog", "cat", "bird", "reptile", "other"]),
    duration_min: z.number().int().optional(),
    rate_cents: z.number().int().optional(),
  })).min(1),
  photos: z.array(z.string().url()).default([]),
  is_visible: z.boolean().default(true),
});

export default async function listingRoutes(app: FastifyInstance) {
  app.get<{ Params: { id: string } }>("/listings/:id", async (req) => {
    const l = await prisma.listing.findUnique({ where: { id: req.params.id } });
    if (!l || l.deletedAt || !l.isVisible) throw new AppError("RESOURCE_GONE");
    return l;
  });

  app.post("/listings", { preHandler: [app.authenticate] }, async (req: any) => {
    if (req.user.role !== "caretaker") throw new AppError("FORBIDDEN_ROLE");
    const body = ListingBody.parse(req.body);
    const caretaker = await prisma.caretaker.findUnique({ where: { userId: req.user.sub } });
    if (!caretaker) throw new AppError("USER_NOT_FOUND");
    return prisma.listing.create({
      data: { ...body, services: body.services as any, caretakerId: caretaker.id },
    });
  });

  app.patch<{ Params: { id: string } }>("/listings/:id", { preHandler: [app.authenticate] }, async (req: any) => {
    const body = ListingBody.partial().parse(req.body);
    const l = await prisma.listing.findUnique({ where: { id: req.params.id } });
    if (!l) throw new AppError("RESOURCE_GONE");
    if (l.caretakerId !== (await getCaretakerId(req.user.sub))) throw new AppError("FORBIDDEN_RESOURCE_OWNER");
    return prisma.listing.update({ where: { id: l.id }, data: { ...body, services: body.services as any } });
  });

  app.delete<{ Params: { id: string } }>("/listings/:id", { preHandler: [app.authenticate] }, async (req: any) => {
    const l = await prisma.listing.findUnique({ where: { id: req.params.id } });
    if (!l) throw new AppError("RESOURCE_GONE");
    if (l.caretakerId !== (await getCaretakerId(req.user.sub))) throw new AppError("FORBIDDEN_RESOURCE_OWNER");
    await prisma.listing.update({ where: { id: l.id }, data: { deletedAt: new Date() } });
  });

  app.post<{ Params: { id: string } }>("/listings/:id/photos", { preHandler: [app.authenticate] }, async (req: any) => {
    // Real impl: generate presigned PUT URLs for S3/R2
    return {
      uploads: [
        { key: `listings/${req.params.id}/${Date.now()}.jpg`, url: "https://uploads.example.com/presigned", headers: { "Content-Type": "image/jpeg" } },
      ],
    };
  });
}

const getCaretakerId = async (userId: string) => {
  const c = await prisma.caretaker.findUnique({ where: { userId }, select: { id: true } });
  return c?.id;
};
