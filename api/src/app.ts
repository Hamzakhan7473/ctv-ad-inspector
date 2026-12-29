import cors from "cors";
import express from "express";
import { checkDatabase, getPool, type Queryable } from "./db.js";
import { eventsBatchSchema } from "./events/schema.js";
import { insertAdEvents } from "./events/store.js";
import { inspectAdTag } from "./inspect/inspect.js";
import { inspectRequestSchema } from "./inspect/schema.js";
import type { FetchLike } from "./inspect/types.js";
import { loadSsaiSamples } from "./ssai/samples.js";
import { stitchRequestSchema, validateRequestSchema } from "./ssai/schema.js";
import { stitchPlaylists } from "./ssai/stitch.js";
import { validateStitchedPlaylist } from "./ssai/validate.js";

export type AppOptions = {
  fetchImpl?: FetchLike;
  db?: Queryable;
};

export function createApp(options: AppOptions = {}) {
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

  app.post("/inspect", async (req, res) => {
    const parsed = inspectRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid inspect request",
        details: parsed.error.issues.map((issue) => issue.message),
      });
      return;
    }

    const result = await inspectAdTag(parsed.data, { fetchImpl: options.fetchImpl });
    res.json(result);
  });

  app.post("/events", async (req, res) => {
    const parsed = eventsBatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid events payload",
        details: parsed.error.issues.map((issue) => issue.message),
      });
      return;
    }

    const db = options.db ?? getPool();
    if (!db) {
      res.status(503).json({ error: "DATABASE_URL is not set" });
      return;
    }

    const inserted = await insertAdEvents(db, parsed.data.events);
    res.status(201).json({ inserted });
  });

  app.get("/ssai/samples", (_req, res) => {
    res.json(loadSsaiSamples());
  });

  app.post("/ssai/stitch", (req, res) => {
    const parsed = stitchRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid stitch request",
        details: parsed.error.issues.map((issue) => issue.message),
      });
      return;
    }

    try {
      res.json(stitchPlaylists(parsed.data));
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : "Could not stitch playlists",
      });
    }
  });

  app.post("/ssai/validate", (req, res) => {
    const parsed = validateRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid validate request",
        details: parsed.error.issues.map((issue) => issue.message),
      });
      return;
    }

    try {
      res.json(validateStitchedPlaylist(parsed.data));
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : "Could not validate playlist",
      });
    }
  });

  return app;
}
