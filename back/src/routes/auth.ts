import { Router, type Response } from "express";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { prisma } from "../prisma";
import { signToken } from "../auth/jwt";
import { auth } from "../middlewares/auth";
import { config } from "../config";

const router = Router();

const cookieOptions = {
  httpOnly: true,
  secure: config.isProduction,
  sameSite: "lax" as const,
  path: "/",
};

function setToken(
  res: Response,
  user: { id: number; role: "USER" | "ADMIN" }
) {
  const token = signToken({
    userId: user.id,
    role: user.role,
  });

  res.cookie("token", token, {
    ...cookieOptions,
    maxAge: 24 * 60 * 60 * 1000,
  });
}

router.post("/register", async (req, res) => {
  const { username, password } = req.body ?? {};

  if (
    typeof username !== "string" ||
    typeof password !== "string" ||
    username.trim().length < 3 ||
    username.trim().length > 30 ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    res.status(400).json({
      message: "Identifiant ou mot de passe invalide",
    });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);

  try {
    const user = await prisma.user.create({
      data: {
        username: username.trim(),
        passwordHash,
        role: "USER",
      },
      select: {
        id: true,
        username: true,
        role: true,
      },
    });

    setToken(res, user);

    res.status(201).json(user);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      res.status(409).json({
        message: "Ce nom d'utilisateur est déjà utilisé",
      });
      return;
    }

    throw error;
  }
});

router.post("/login", async (req, res) => {
  const { username, password } = req.body ?? {};

  if (
    typeof username !== "string" ||
    typeof password !== "string" ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    res.status(400).json({
      message: "Identifiants invalides",
    });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { username: username.trim() },
  });

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    res.status(401).json({
      message: "Identifiant ou mot de passe incorrect",
    });
    return;
  }

  setToken(res, user);

  res.json({
    id: user.id,
    username: user.username,
    role: user.role,
  });
});

router.post("/logout", (_req, res) => {
  res.clearCookie("token", cookieOptions);
  res.json({ message: "Déconnexion réussie" });
});

router.get("/me", auth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.userId },
    select: {
      id: true,
      username: true,
      role: true,
    },
  });

  if (!user) {
    res.status(401).json({
      message: "Utilisateur introuvable",
    });
    return;
  }

  res.json(user);
});

export default router;
