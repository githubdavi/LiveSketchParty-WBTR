const jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret) {
  throw new Error("JWT_SECRET est manquant");
}

export const config = {
  jwtSecret,
  frontUrl: process.env.FRONT_URL ?? "http://localhost:5173",
  isProduction: process.env.NODE_ENV === "production",
};