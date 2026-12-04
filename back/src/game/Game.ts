import type { Server } from "socket.io";
import { randomWord } from "./words";

const TURN_DURATION = 80;
const PAUSE_DURATION = 5;

type Status = "waiting" | "drawing" | "pause";

export type Player = {
  id: number;
  username: string;
  score: number;
};

export type Stroke = {
  points: number[][];
  color: string;
  size: number;
};

export class Game {
  roomId: number;
  io: Server;
  players: Player[] = [];
  status: Status = "waiting";
  drawerId: number | null = null;
  word: string = "";
  endsAt: number = 0;
  strokes: Stroke[] = [];
  timer: NodeJS.Timeout | null = null;

  constructor(roomId: number, io: Server) {
    this.roomId = roomId;
    this.io = io;
  }

  getChannel(): string {
    return `room:${this.roomId}`;
  }

  getMask(): string {
    return "_".repeat(this.word.length);
  }

  addPlayer(id: number, username: string) {
    const existing = this.players.find((player) => player.id === id);
    if (existing) {
      return;
    }

    this.players.push({ id: id, username: username, score: 0 });
    this.sendPlayers();

    if (this.status === "waiting" && this.players.length >= 2) {
      this.startTurn();
    }
  }

  removePlayer(id: number) {
    this.players = this.players.filter((player) => player.id !== id);
    this.sendPlayers();

    if (this.players.length < 2) {
      this.stop();
      return;
    }

    if (id === this.drawerId && this.status === "drawing") {
      this.endTurn();
    }
  }

  getNextDrawerId(): number {
    const currentIndex = this.players.findIndex((player) => player.id === this.drawerId);
    const nextIndex = (currentIndex + 1) % this.players.length;
    return this.players[nextIndex].id;
  }

  startTurn() {
    if (this.players.length < 2) {
      this.stop();
      return;
    }

    this.drawerId = this.getNextDrawerId();
    this.word = randomWord();
    this.strokes = [];
    this.status = "drawing";
    this.endsAt = Date.now() + TURN_DURATION * 1000;

    this.clearTimer();
    this.timer = setTimeout(() => this.endTurn(), TURN_DURATION * 1000);

    this.io.to(this.getChannel()).emit("game:turn", {
      roomId: this.roomId,
      drawerId: this.drawerId,
      mask: this.getMask(),
      endsAt: this.endsAt,
    });

    this.io.to(`user:${this.drawerId}`).emit("game:word", {
      roomId: this.roomId,
      word: this.word,
    });
  }

  endTurn() {
    this.clearTimer();
    this.status = "pause";

    this.io.to(this.getChannel()).emit("game:turnEnd", {
      roomId: this.roomId,
      word: this.word,
      players: this.players,
    });

    this.timer = setTimeout(() => this.startTurn(), PAUSE_DURATION * 1000);
  }

  stop() {
    this.clearTimer();
    this.status = "waiting";
    this.drawerId = null;
    this.word = "";
    this.strokes = [];

    this.io.to(this.getChannel()).emit("game:waiting", {
      roomId: this.roomId,
    });
  }

  clearTimer() {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  addStroke(userId: number, stroke: Stroke): boolean {
    if (this.status !== "drawing" || userId !== this.drawerId) {
      return false;
    }

    this.strokes.push(stroke);
    return true;
  }

  clearStrokes(userId: number): boolean {
    if (this.status !== "drawing" || userId !== this.drawerId) {
      return false;
    }

    this.strokes = [];
    return true;
  }

  sendPlayers() {
    this.io.to(this.getChannel()).emit("room:players", {
      roomId: this.roomId,
      players: this.players,
    });
  }

  getState(userId: number) {
    let word = "";
    if (userId === this.drawerId) {
      word = this.word;
    }

    return {
      roomId: this.roomId,
      status: this.status,
      drawerId: this.drawerId,
      mask: this.getMask(),
      word: word,
      endsAt: this.endsAt,
      players: this.players,
      strokes: this.strokes,
    };
  }
}
