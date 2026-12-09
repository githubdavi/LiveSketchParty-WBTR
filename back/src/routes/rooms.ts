import { Router } from "express";
import { prisma } from "../prisma";
import { auth } from "../middlewares/auth";

const router = Router();

router.get("/", auth, async (_req, res) => {
  const rooms = await prisma.room.findMany({
    orderBy: {
      id: "asc",
    },
  });

  res.json(rooms);
});

export default router;
