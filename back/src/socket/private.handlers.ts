import { Server, Socket } from "socket.io";
import { prisma } from "../prisma";

type Ack = (response: {
  ok: boolean;
  reason?: string;
}) => void;

export function registerPrivateHandlers(
  io: Server,
  socket: Socket
) {
  const user = socket.data.user;

  socket.on("private:send", async (data, ack?: Ack) => {
    const roomId = data?.roomId;
    const toUserId = data?.toUserId;
    const content = data?.content;

    if (!Number.isInteger(roomId) || roomId <= 0) {
      ack?.({ ok: false, reason: "Salon invalide" });
      return;
    }

    if (!Number.isInteger(toUserId) || toUserId <= 0) {
      ack?.({ ok: false, reason: "Destinataire invalide" });
      return;
    }

    if (toUserId === user.id) {
      ack?.({
        ok: false,
        reason: "Tu ne peux pas t'envoyer un message privé",
      });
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
          userId: {
            in: [user.id, toUserId],
          },
        },
      });

      if (ban) {
        ack?.({
          ok: false,
          reason: "Message impossible : joueur exclu du salon",
        });
        return;
      }

      const sockets = await io.in(roomName).fetchSockets();

      const recipient = sockets.find(
        (member) => member.data.user.id === toUserId
      );

      if (!recipient) {
        ack?.({
          ok: false,
          reason: "Le destinataire ne fait pas partie du salon",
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

      const message = {
        roomId,
        fromUserId: user.id,
        fromUsername: user.username,
        toUserId,
        toUsername: recipient.data.user.username,
        content: content.trim(),
        createdAt: new Date().toISOString(),
      };

      io.to(`user:${user.id}`)
        .to(`user:${toUserId}`)
        .emit("private:message", message);

      ack?.({ ok: true });
    } catch (error) {
      console.error(error);

      ack?.({
        ok: false,
        reason: "Impossible d'envoyer le message privé",
      });
    }
  });
}
