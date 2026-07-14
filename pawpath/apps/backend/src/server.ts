import Fastify, { type FastifyError } from "fastify";
import cors from "@fastify/cors";
import sensible from "@fastify/sensible";
import rateLimit from "@fastify/rate-limit";
import { ZodError } from "zod";
import jwtPlugin from "./plugins/jwt.js";
import { env } from "./env.js";
import { AppError, errorResponse } from "./errors.js";
import authRoutes from "./routes/auth.js";
import userRoutes from "./routes/users.js";
import petRoutes from "./routes/pets.js";
import caretakerRoutes from "./routes/caretakers.js";
import listingRoutes from "./routes/listings.js";
import bookingRoutes from "./routes/bookings.js";
import messageRoutes from "./routes/messages.js";
import reviewRoutes from "./routes/reviews.js";
import paymentRoutes from "./routes/payments.js";
import kycRoutes from "./routes/kyc.js";
import adminRoutes from "./routes/admin.js";
import webhookRoutes from "./routes/webhooks.js";
import { initIO } from "./ws.js";
import { startWorkers } from "./queue/notify.js";

const app = Fastify({
  logger: {
    level: env.LOG_LEVEL,
    transport: env.NODE_ENV === "development" ? { target: "pino-pretty" } : undefined,
  },
  trustProxy: true,
  bodyLimit: 10 * 1024 * 1024,
});

await app.register(sensible);
await app.register(cors, { origin: env.CORS_ORIGIN, credentials: true });
await app.register(rateLimit, {
  max: 100,
  timeWindow: "1 minute",
  keyGenerator: (req) => (req.headers.authorization ? `u:${req.headers.authorization.slice(0, 30)}` : `ip:${req.ip}`),
});
await app.register(jwtPlugin);

app.setErrorHandler((err: FastifyError | AppError | ZodError, req, reply) => {
  const requestId = (req.id as string) ?? "unknown";
  if (err instanceof ZodError) {
    return reply.code(400).send(errorResponse("VALIDATION_FAILED", requestId, "Invalid request", err.flatten()));
  }
  if (err instanceof AppError) {
    return reply.code(err.http).send(errorResponse(err.code, requestId, err.message, err.details));
  }
  req.log.error({ err }, "unhandled error");
  return reply.code(500).send(errorResponse("INTERNAL_ERROR", requestId, "Internal server error"));
});

app.setNotFoundHandler((req, reply) => {
  return reply.code(404).send(errorResponse("INTERNAL_ERROR", req.id as string, "Route not found"));
});

await app.register(async (api) => {
  await api.register(authRoutes);
  await api.register(userRoutes);
  await api.register(petRoutes);
  await api.register(caretakerRoutes);
  await api.register(listingRoutes);
  await api.register(bookingRoutes);
  await api.register(messageRoutes);
  await api.register(reviewRoutes);
  await api.register(paymentRoutes);
  await api.register(kycRoutes);
  await api.register(adminRoutes);
}, { prefix: "/v1" });

// Webhooks register at root (no /v1 prefix per spec)
await app.register(webhookRoutes);

app.get("/healthz", async () => ({ ok: true, ts: Date.now() }));

// Initialize WS and queue workers
const server = await app.listen({ host: "0.0.0.0", port: env.PORT });
initIO(app.server);
startWorkers();

console.log(`[pawpath] listening on ${server}`);
console.log(`[pawpath] ws path: /ws (Socket.IO)`);
