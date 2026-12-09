import type { Request, Response, NextFunction } from "express";

export function admin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (req.user?.role !== "ADMIN") {
    res.status(403).json({ message: "Accès interdit" });
    return;
  }

  next();
}
