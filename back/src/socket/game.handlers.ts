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
}
