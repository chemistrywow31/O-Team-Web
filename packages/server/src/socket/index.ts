import { Server as HttpServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import { logger } from "../logger.js";
import { handleRunRoomJoin } from "./catchup-handler.js";

let io: SocketIOServer;

export function setupSocketIO(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: { origin: "*" },
  });

  io.on("connection", (socket) => {
    logger.info(`Socket connected: ${socket.id}`);

    socket.on("join", ({ room }: { room: string }) => {
      socket.join(room);
      logger.debug(`Socket ${socket.id} joined room ${room}`);
      const runRoomMatch = room.match(/^run:([^:]+)$/);
      if (runRoomMatch) {
        void handleRunRoomJoin(socket, runRoomMatch[1]);
      }
    });

    socket.on("leave", ({ room }: { room: string }) => {
      socket.leave(room);
      logger.debug(`Socket ${socket.id} left room ${room}`);
    });

    socket.on("disconnect", () => {
      logger.info(`Socket disconnected: ${socket.id}`);
    });
  });

  return io;
}

export function getIO(): SocketIOServer {
  if (!io) throw new Error("Socket.IO not initialized");
  return io;
}
