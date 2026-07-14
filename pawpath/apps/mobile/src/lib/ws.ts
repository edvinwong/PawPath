import { io, type Socket } from "socket.io-client";
import { config } from "./config";

let socket: Socket | null = null;

export const connectWS = (token: string) => {
  if (socket?.connected) return socket;
  socket = io(config.wsUrl, {
    path: "/ws",
    query: { token },
    transports: ["websocket"],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 30_000,
  });
  return socket;
};

export const getSocket = () => socket;

export const subscribeBooking = (bookingId: string) => {
  socket?.emit("subscribe:booking", { booking_id: bookingId });
};
export const unsubscribeBooking = (bookingId: string) => {
  socket?.emit("unsubscribe:booking", { booking_id: bookingId });
};
export const sendTyping = (bookingId: string, typing: boolean) => {
  socket?.emit("typing", { booking_id: bookingId, typing });
};
