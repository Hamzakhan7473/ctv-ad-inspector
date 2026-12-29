import cors from "cors";
import express from "express";
import { checkDatabase } from "./db.js";

export function createApp() {
  const app = express();
  const corsOrigin = process.env.CORS_ORIGIN ?? "http://localhost:3000";

  app.use(cors({ origin: corsOrigin }));
  app.use(express.json({ limit: "1mb" }));

  app.get("/health", async (_req, res) => {
    const database = await checkDatabase();
    const healthy = !database.configured || database.ok;

    res.status(healthy ? 200 : 503).json({
      status: healthy ? "ok" : "degraded",
      service: "ctv-ad-inspector-api",
      database,
    });
  });

  return app;
}
