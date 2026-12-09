import type { Request, Response, NextFunction } from "express";
import { verifyToken } from "../auth/jwt";

declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: number;
        role: "USER" | "ADMIN";
      };
    }
  }
}

export function auth(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const token = req.cookies?.token;

  if (!token) {
    res.status(401).json({ message: "Non authentifié" });
    return;
  }

  try {
    req.user = verifyToken(token);
    next();
  } catch {
    res.status(401).json({ message: "Token invalide ou expiré" });
  }
}
