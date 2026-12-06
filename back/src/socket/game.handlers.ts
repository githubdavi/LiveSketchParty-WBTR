import type { Server, Socket } from "socket.io";
import { getGame } from "../game/games";
import type { GuessResult, Stroke } from "../game/Game";

type DrawData = {
  roomId: number;
  stroke: Stroke;
};

type RoomData = {
  roomId: number;
};

type GuessData = {
  roomId: number;
  text: string;
};

type ShareImageData = {
  roomId: number;
  dataUrl: string;
};

const MAX_IMAGE_LENGTH = 900000;

export function registerGameHandlers(io: Server, socket: Socket) {
  const user = socket.data.user;

  socket.on("game:draw", (data: DrawData) => {
    const channel = `room:${data.roomId}`;
    if (!socket.rooms.has(channel)) {
      return;
    }

    const game = getGame(data.roomId, io);
    const accepted = game.addStroke(user.id, data.stroke);

    if (accepted) {
      socket.to(channel).emit("game:draw", {
        roomId: data.roomId,
        stroke: data.stroke,
      });
    }
  });

  socket.on("game:clear", (data: RoomData) => {
    const channel = `room:${data.roomId}`;
    if (!socket.rooms.has(channel)) {
      return;
    }

    const game = getGame(data.roomId, io);
    const accepted = game.clearStrokes(user.id);

    if (accepted) {
      socket.to(channel).emit("game:clear", {
        roomId: data.roomId,
      });
    }
  });

  socket.on("game:guess", (data: GuessData, callback: (result: GuessResult) => void) => {
    if (typeof callback !== "function") {
      return;
    }

    const channel = `room:${data.roomId}`;
    if (!socket.rooms.has(channel)) {
      callback({ ok: false, reason: "Tu n'es pas dans ce salon" });
      return;
    }

    const game = getGame(data.roomId, io);
    const result = game.guess(user.id, data.text);
    callback(result);
  });

  socket.on("chat:image", (data: ShareImageData, callback: (result: GuessResult) => void) => {
    if (typeof callback !== "function") {
      return;
    }

    const channel = `room:${data.roomId}`;
    if (!socket.rooms.has(channel)) {
      callback({ ok: false, reason: "Tu n'es pas dans ce salon" });
      return;
    }

    if (typeof data.dataUrl !== "string" || !data.dataUrl.startsWith("data:image/png;base64,")) {
      callback({ ok: false, reason: "L'image n'est pas valide" });
      return;
    }

    if (data.dataUrl.length > MAX_IMAGE_LENGTH) {
      callback({ ok: false, reason: "L'image est trop lourde" });
      return;
    }

    io.to(channel).emit("chat:image", {
      roomId: data.roomId,
      username: user.username,
      dataUrl: data.dataUrl,
    });

    callback({ ok: true, reason: "" });
  });
}
