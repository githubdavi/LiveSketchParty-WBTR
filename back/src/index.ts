import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { createServer } from "node:http";
import { prisma } from "./prisma";
import { config } from "./config";
import authRoutes from "./routes/auth";
import { initSocket } from "./socket";
import roomRoutes from "./routes/rooms";

const port = Number(process.env.PORT ?? 3000);
const app = express();
const httpServer = createServer(app);

app.use(cors({
  origin: config.frontUrl,
  credentials: true,
}));

app.use(express.json());
app.use(cookieParser());

app.use("/api/auth", authRoutes);
app.use("/api/rooms", roomRoutes);

app.get("/api/health", async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ status: "ok", database: "connected" });
});

await prisma.$connect();
console.log("Connecté à la base de données");

initSocket(httpServer);

httpServer.listen(port, () => {
  console.log(`Serveur lancé sur http://localhost:${port}`);
});