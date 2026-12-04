import type { Server } from "socket.io";
import { randomWord } from "./words";

const TURN_DURATION = 80;
const PAUSE_DURATION = 5;
const TURNS_PER_GAME = 6;
const GUESS_POINTS = 50;
const DRAWER_POINTS = 10;

type Status = "waiting" | "drawing" | "pause";

export type GuessResult = {
  ok: boolean;
  reason: string;
};

function cleanText(text: string): string {
  return text.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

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
  foundIds: number[] = [];
  turnsPlayed: number = 0;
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

    if (this.status !== "drawing") {
      return;
    }

    if (id === this.drawerId || this.everyoneFound()) {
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
    this.foundIds = [];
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

  guess(userId: number, text: string): GuessResult {
    const player = this.players.find((player) => player.id === userId);
    if (!player) {
      return { ok: false, reason: "Tu n'es pas dans ce salon" };
    }
    if (this.status !== "drawing") {
      return { ok: false, reason: "Aucune manche en cours" };
    }
    if (userId === this.drawerId) {
      return { ok: false, reason: "Tu es le dessinateur, tu ne peux pas deviner" };
    }
    if (this.foundIds.includes(userId)) {
      return { ok: false, reason: "Tu as déjà trouvé le mot" };
    }

    if (cleanText(text) !== cleanText(this.word)) {
      this.io.to(this.getChannel()).emit("game:guess", {
        roomId: this.roomId,
        username: player.username,
        text: text,
      });
      return { ok: false, reason: "Ce n'est pas le bon mot" };
    }

    const secondsLeft = Math.round((this.endsAt - Date.now()) / 1000);
    player.score = player.score + GUESS_POINTS + secondsLeft;

    const drawer = this.players.find((player) => player.id === this.drawerId);
    if (drawer) {
      drawer.score = drawer.score + DRAWER_POINTS;
    }

    this.foundIds.push(userId);

    this.io.to(this.getChannel()).emit("game:correct", {
      roomId: this.roomId,
      userId: userId,
      username: player.username,
      players: this.players,
    });

    if (this.everyoneFound()) {
      this.endTurn();
    }

    return { ok: true, reason: "" };
  }

  containsWord(text: string): boolean {
    if (this.status !== "drawing") {
      return false;
    }
    return cleanText(text).includes(cleanText(this.word));
  }

  everyoneFound(): boolean {
    for (const player of this.players) {
      if (player.id !== this.drawerId && !this.foundIds.includes(player.id)) {
        return false;
      }
    }
    return true;
  }

  endTurn() {
    this.clearTimer();
    this.status = "pause";
    this.turnsPlayed = this.turnsPlayed + 1;

    this.io.to(this.getChannel()).emit("game:turnEnd", {
      roomId: this.roomId,
      word: this.word,
      players: this.players,
    });

    if (this.turnsPlayed >= TURNS_PER_GAME) {
      this.endGame();
    }

    this.timer = setTimeout(() => this.startTurn(), PAUSE_DURATION * 1000);
  }

  endGame() {
    const ranking = this.players.slice().sort((a, b) => b.score - a.score);

    this.io.to(this.getChannel()).emit("game:end", {
      roomId: this.roomId,
      ranking: ranking,
    });

    for (const player of this.players) {
      player.score = 0;
    }
    this.turnsPlayed = 0;
  }

  stop() {
    this.clearTimer();
    this.status = "waiting";
    this.drawerId = null;
    this.word = "";
    this.strokes = [];
    this.foundIds = [];
    this.turnsPlayed = 0;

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
