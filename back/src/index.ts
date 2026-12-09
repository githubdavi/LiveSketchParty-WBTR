import express from "express";
import { prisma } from "./prisma";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/auth";
import cors from "cors";
import { config } from "./config";

const port = Number(process.env.PORT ?? 3000);
const app = express();
app.use(cookieParser());

app.get("/api/health", async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ status: "ok", database: "connected" });
});

app.use(cors({
  origin: config.frontUrl,
  credentials: true,
}));

app.use(express.json());


await prisma.$connect();
console.log("Connecté à la base de données");

app.listen(port, () => {
  console.log(`Serveur lancé sur http://localhost:${port}`);
});

app.use("/api/auth", authRoutes);
