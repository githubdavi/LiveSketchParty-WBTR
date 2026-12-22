import { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { parseCookie } from "cookie";
import { config } from "../config";
import { verifyToken } from "../auth/jwt";
import { prisma } from "../prisma";
import { registerRoomHandlers } from "./room.handlers";
import { registerPrivateHandlers } from "./private.handlers";

export function initSocket(httpServer: HttpServer) {
  const io = new Server(httpServer, {
    transports: ["websocket"],
    cors: {
        origin: config.frontUrl,
        credentials: true,
    },
    allowRequest: (req, callback) => {
        const origin = req.headers.origin;

        const allowedOrigins = [config.frontUrl];

        if (!config.isProduction) {
        allowedOrigins.push("http://localhost:3000");
        }

        callback(null, !origin || allowedOrigins.includes(origin));
    },
    });

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookie(socket.handshake.headers.cookie ?? "");
      const token = cookies.token;

      if (!token) {
        return next(new Error("Non authentifié"));
      }

      const payload = verifyToken(token);

      const user = await prisma.user.findUnique({
        where: { id: payload.userId },
        select: {
          id: true,
          username: true,
          role: true,
        },
      });

      if (!user) {
        return next(new Error("Utilisateur introuvable"));
      }

      socket.data.user = user;

      next();
    } catch {
      next(new Error("Authentification impossible"));
    }
  });

io.on("connection", (socket) => {
    const user = socket.data.user;

    socket.join(`user:${user.id}`);

    console.log(`${user.username} connecté : ${socket.id}`);

    registerRoomHandlers(io, socket);
    registerPrivateHandlers(io, socket);

    socket.on("disconnect", () => {
        console.log(`${user.username} déconnecté : ${socket.id}`);
    });
    });
    

  return io;
}
