export type Stroke = {
  points: number[][];
  color: string;
  size: number;
};

export type Player = {
  id: number;
  username: string;
  score: number;
};

export type GuessResult = {
  ok: boolean;
  reason: string;
};
