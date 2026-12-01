import express from "express";
import { prisma } from "./prisma";

const port = Number(process.env.PORT ?? 3000);
const app = express();

app.get("/api/health", async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ status: "ok", database: "connected" });
});

await prisma.$connect();
console.log("Connecté à la base de données");

app.listen(port, () => {
  console.log(`Serveur lancé sur http://localhost:${port}`);
});
