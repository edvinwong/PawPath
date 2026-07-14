import type { FastifyInstance } from "fastify";
import { prisma } from "../db.js";
import { AppError } from "../errors.js";

export default async function adminRoutes(app: FastifyInstance) {
  const requireAdmin = async (req: any) => {
    if (req.user.role !== "admin") throw new AppError("FORBIDDEN_ROLE");
  };

  app.get("/admin/users", { preHandler: [app.authenticate] }, async (req: any) => {
    await requireAdmin(req);
    return prisma.user.findMany({ take: 100, orderBy: { createdAt: "desc" } });
  });

  app.patch<{ Params: { id: string } }>("/admin/users/:id/status", { preHandler: [app.authenticate] }, async (req: any) => {
    await requireAdmin(req);
    return prisma.user.update({ where: { id: req.params.id }, data: { status: req.body.status as any } });
  });

  app.patch<{ Params: { id: string } }>("/admin/bookings/:id/override", { preHandler: [app.authenticate] }, async (req: any) => {
    await requireAdmin(req);
    const b = await prisma.booking.update({
      where: { id: req.params.id },
      data: { state: req.body.state as any, version: { increment: 1 } },
    });
    return b;
  });
}
