import { Server, Socket } from "socket.io";
import { prisma } from "../prisma";

type Player = {
  id: number;
  username: string;
  role: "USER" | "ADMIN";
};

type Ack = (response: {
  ok: boolean;
  reason?: string;
}) => void;

export async function broadcastPlayers(
  io: Server,
  roomId: number
) {
  const sockets = await io.in(`room:${roomId}`).fetchSockets();

  const players = new Map<number, Player>();

  for (const socket of sockets) {
    const user = socket.data.user as Player;

    players.set(user.id, user);
  }

  io.to(`room:${roomId}`).emit("room:players", {
    roomId,
    players: Array.from(players.values()),
  });
}

export function registerRoomHandlers(
  io: Server,
  socket: Socket
) {
  const user = socket.data.user as Player;

  socket.on("room:join", async (data, ack?: Ack) => {
    const roomId = data?.roomId;

    if (!Number.isInteger(roomId) || roomId <= 0) {
      ack?.({ ok: false, reason: "Salon invalide" });
      return;
    }

    try {
      const room = await prisma.room.findUnique({
        where: { id: roomId },
      });

      if (!room) {
        ack?.({ ok: false, reason: "Salon introuvable" });
        return;
      }

      const ban = await prisma.ban.findFirst({
        where: {
          roomId,
          userId: user.id,
        },
      });

      if (ban) {
        ack?.({
          ok: false,
          reason: "Tu es exclu de ce salon",
        });
        return;
      }

      if (!socket.connected) {
        return;
      }


    const messages = await prisma.message.findMany({
    where: { roomId },
    orderBy: { id: "desc" },
    take: 50,
    include: {
        user: {
        select: {
            id: true,
            username: true,
            role: true,
        },
        },
    },
    });

    if (!socket.connected) {
    return;
    }

    await socket.join(`room:${roomId}`);

    ack?.({ ok: true });

    for (const message of messages.reverse()) {
    socket.emit("chat:message", message);
    }

    await broadcastPlayers(io, roomId);

    } catch (error) {
      console.error(error);
      ack?.({
        ok: false,
        reason: "Impossible de rejoindre le salon",
      });
    }
  });

  socket.on("room:leave", async (data, ack?: Ack) => {
    const roomId = data?.roomId;

    if (!Number.isInteger(roomId) || roomId <= 0) {
      ack?.({ ok: false, reason: "Salon invalide" });
      return;
    }

    const roomName = `room:${roomId}`;

    if (!socket.rooms.has(roomName)) {
      ack?.({
        ok: false,
        reason: "Tu ne fais pas partie de ce salon",
      });
      return;
    }

    await socket.leave(roomName);

    ack?.({ ok: true });

    await broadcastPlayers(io, roomId);
  });


    socket.on("chat:send", async (data, ack?: Ack) => {
    const roomId = data?.roomId;
    const content = data?.content;

    if (!Number.isInteger(roomId) || roomId <= 0) {
        ack?.({ ok: false, reason: "Salon invalide" });
        return;
    }

    if (
        typeof content !== "string" ||
        content.trim().length === 0 ||
        content.trim().length > 500
    ) {
        ack?.({ ok: false, reason: "Message invalide" });
        return;
    }

    const roomName = `room:${roomId}`;

    if (!socket.rooms.has(roomName)) {
        ack?.({
        ok: false,
        reason: "Tu ne fais pas partie de ce salon",
        });
        return;
    }

    try {
        const ban = await prisma.ban.findFirst({
        where: {
            roomId,
            userId: user.id,
        },
        });

        if (ban) {
        ack?.({
            ok: false,
            reason: "Tu es exclu de ce salon",
        });
        return;
        }

        if (!socket.connected || !socket.rooms.has(roomName)) {
        ack?.({
            ok: false,
            reason: "Tu ne fais plus partie de ce salon",
        });
        return;
        }

        const message = await prisma.message.create({
        data: {
            roomId,
            userId: user.id,
            type: "TEXT",
            content: content.trim(),
        },
        include: {
            user: {
            select: {
                id: true,
                username: true,
                role: true,
            },
            },
        },
        });

        io.to(roomName).emit("chat:message", message);

        ack?.({ ok: true });
    } catch (error) {
        console.error(error);

        ack?.({
        ok: false,
        reason: "Impossible d'envoyer le message",
        });
    }
    });

  let disconnectedRooms: number[] = [];

  socket.on("disconnecting", () => {
    disconnectedRooms = Array.from(socket.rooms)
      .filter((room) => room.startsWith("room:"))
      .map((room) => Number(room.split(":")[1]));
  });

  socket.on("disconnect", async () => {
    for (const roomId of disconnectedRooms) {
      await broadcastPlayers(io, roomId);
    }
  });
}
