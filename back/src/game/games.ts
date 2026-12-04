import type { Server } from "socket.io";
import { Game } from "./Game";

const games = new Map<number, Game>();

export function getGame(roomId: number, io: Server): Game {
  let game = games.get(roomId);

  if (!game) {
    game = new Game(roomId, io);
    games.set(roomId, game);
  }

  return game;
}

export function getAllGames(): Game[] {
  return Array.from(games.values());
}
