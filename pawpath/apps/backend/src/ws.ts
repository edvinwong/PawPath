import type { Server as HttpServer } from "http";
import { Server as IOServer } from "socket.io";
import jwt from "@fastify/jwt";
import { env } from "./env.js";

let io: IOServer | null = null;

export const initIO = (server: HttpServer) => {
  io = new IOServer(server, {
    cors: { origin: env.CORS_ORIGIN, credentials: true },
    path: "/ws",
  });

  io.use((socket, next) => {
    const token = socket.handshake.query.token as string | undefined;
    if (!token) return next(new Error("AUTH_REQUIRED"));
    try {
      const claims = jwt.verify(token, env.JWT_ACCESS_SECRET) as { sub: string; role: string };
      (socket as any).user = claims;
      next();
    } catch {
      next(new Error("AUTH_TOKEN_INVALID"));
    }
  });

  io.on("connection", (socket) => {
    const user = (socket as any).user as { sub: string; role: string };
    socket.join(`user:${user.sub}`);

    socket.on("subscribe:booking", async ({ booking_id }: { booking_id: string }) => {
      socket.join(`booking:${booking_id}`);
      socket.emit("subscribed", { booking_id });
    });
    socket.on("unsubscribe:booking", ({ booking_id }) => socket.leave(`booking:${booking_id}`));
    socket.on("typing", ({ booking_id, typing }) => {
      socket.to(`booking:${booking_id}`).emit("booking:counterparty_typing", {
        booking_id, from_user_id: user.sub, typing,
      });
    });

    // 30s heartbeat — disconnect if missed
    let missedPongs = 0;
    const hb = setInterval(() => {
      missedPongs++;
      if (missedPongs > 3) {
        socket.disconnect(true);
        clearInterval(hb);
      } else {
        socket.emit("ping");
      }
    }, 30_000);
    socket.on("pong", () => { missedPongs = 0; });
    socket.on("disconnect", () => clearInterval(hb));
  });

  return io;
};

export const getIO = () => io;
