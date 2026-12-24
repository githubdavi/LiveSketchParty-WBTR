export type Role = "USER" | "ADMIN";

export interface User {
  id: number;
  username: string;
  role: Role;
}

export interface Room {
  id: number;
  name: string;
}

export interface Credentials {
  username: string;
  password: string;
}

export interface Message {
  id: number;
  roomId: number;
  userId: number;
  type: "TEXT" | "IMAGE";
  content: string;
  createdAt: string;
  user: User;
}

export interface PrivateMessage {
  roomId: number;
  fromUserId: number;
  fromUsername: string;
  toUserId: number;
  toUsername: string;
  content: string;
  createdAt: string;
}