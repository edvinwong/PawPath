import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db.js";
import { AppError } from "../errors.js";

const PetBody = z.object({
  name: z.string().min(1).max(80),
  type: z.enum(["dog", "cat", "bird", "reptile", "other"]),
  breed: z.string().max(120).optional(),
  age_years: z.number().int().min(0).max(50).optional(),
  notes: z.string().max(2000).optional(),
});

export default async function petRoutes(app: FastifyInstance) {
  app.get("/pets", { preHandler: [app.authenticate] }, async (req: any) => {
    return prisma.pet.findMany({
      where: { ownerId: req.user.sub, archivedAt: null },
      orderBy: { createdAt: "desc" },
    });
  });

  app.post("/pets", { preHandler: [app.authenticate] }, async (req: any) => {
    if (req.user.role !== "customer") throw new AppError("FORBIDDEN_ROLE");
    const body = PetBody.parse(req.body);
    return prisma.pet.create({ data: { ...body, ownerId: req.user.sub } });
  });

  app.get<{ Params: { id: string } }>("/pets/:id", async (req) => {
    const p = await prisma.pet.findUnique({ where: { id: req.params.id } });
    if (!p || p.archivedAt) throw new AppError("RESOURCE_GONE");
    return p;
  });

  app.patch<{ Params: { id: string } }>("/pets/:id", { preHandler: [app.authenticate] }, async (req: any) => {
    const body = PetBody.partial().parse(req.body);
    const p = await prisma.pet.findUnique({ where: { id: req.params.id } });
    if (!p || p.archivedAt) throw new AppError("RESOURCE_GONE");
    if (p.ownerId !== req.user.sub) throw new AppError("FORBIDDEN_RESOURCE_OWNER");
    return prisma.pet.update({ where: { id: p.id }, data: body });
  });

  app.delete<{ Params: { id: string } }>("/pets/:id", { preHandler: [app.authenticate] }, async (req: any) => {
    const p = await prisma.pet.findUnique({ where: { id: req.params.id } });
    if (!p || p.archivedAt) throw new AppError("RESOURCE_GONE");
    if (p.ownerId !== req.user.sub) throw new AppError("FORBIDDEN_RESOURCE_OWNER");
    await prisma.pet.update({ where: { id: p.id }, data: { archivedAt: new Date() } });
    return reply => reply; // placeholder, Fastify expects 204
  });
}
