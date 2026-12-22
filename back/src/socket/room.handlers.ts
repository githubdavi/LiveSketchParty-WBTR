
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

  const typingTimers = new Map<number, ReturnType<typeof setTimeout>>();

  function stopTyping(roomId: number) {
    const timer = typingTimers.get(roomId);

    if (!timer) {
      return;
    }

    clearTimeout(timer);
    typingTimers.delete(roomId);

    socket.to(`room:${roomId}`).emit("chat:typing", {
      roomId,
      userId: user.id,
      username: user.username,
      isTyping: false,
    });
  }

  socket.on("room:join", async (data, ack?: Ack) => {
    const roomId = data?.roomId;
    const lastMessageId = data?.lastMessageId;

    if (!Number.isInteger(roomId) || roomId <= 0) {
      ack?.({ ok: false, reason: "Salon invalide" });
      return;
    }

    if (
    lastMessageId !== undefined &&
    (!Number.isInteger(lastMessageId) || lastMessageId < 0)
    ) {
    ack?.({
        ok: false,
        reason: "Dernier message invalide",
    });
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

      await socket.join(`room:${roomId}`);

    const messages = await prisma.message.findMany({
    where: {
        roomId,
        ...(lastMessageId !== undefined
        ? { id: { gt: lastMessageId } }
        : {}),
    },
    orderBy: {
        id: lastMessageId !== undefined ? "asc" : "desc",
    },
    ...(lastMessageId === undefined ? { take: 50 } : {}),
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

    if (!socket.connected || !socket.rooms.has(`room:${roomId}`)) {
    return;
    }

    if (lastMessageId === undefined) {
    messages.reverse();
    }

    for (const message of messages) {
    socket.emit("chat:message", message);
    }

    await broadcastPlayers(io, roomId);

    ack?.({ ok: true });
    } catch (error) {
      console.error(error);

      await socket.leave(`room:${roomId}`);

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

    stopTyping(roomId);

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

      stopTyping(roomId);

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

  socket.on("chat:typing", (data) => {
    const roomId = data?.roomId;
    const isTyping = data?.isTyping;

    if (
      !Number.isInteger(roomId) ||
      roomId <= 0 ||
      typeof isTyping !== "boolean"
    ) {
      return;
    }

    const roomName = `room:${roomId}`;

    if (!socket.rooms.has(roomName)) {
      return;
    }

    if (!isTyping) {
      stopTyping(roomId);
      return;
    }

    const timer = typingTimers.get(roomId);

    if (timer) {
      clearTimeout(timer);
    } else {
      socket.to(roomName).emit("chat:typing", {
        roomId,
        userId: user.id,
        username: user.username,
        isTyping: true,
      });
    }

    typingTimers.set(
      roomId,
      setTimeout(() => stopTyping(roomId), 3000)
    );
  });

  let disconnectedRooms: number[] = [];

  socket.on("disconnecting", () => {
    disconnectedRooms = Array.from(socket.rooms)
      .filter((room) => room.startsWith("room:"))
      .map((room) => Number(room.split(":")[1]));

    for (const roomId of typingTimers.keys()) {
      stopTyping(roomId);
    }
  });

  socket.on("disconnect", async () => {
    for (const roomId of disconnectedRooms) {
      await broadcastPlayers(io, roomId);
    }
  });
}
