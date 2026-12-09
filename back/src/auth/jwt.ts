import jwt from "jsonwebtoken";
import { config } from "../config";

type TokenPayload = {
  userId: number;
  role: "USER" | "ADMIN";
};

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: "24h",
  });
}

export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, config.jwtSecret) as TokenPayload;
}