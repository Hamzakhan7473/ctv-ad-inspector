import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { newDb } from "pg-mem";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import type { Queryable } from "../src/db.js";
import { runMigrations } from "../src/migrate.js";

const migrationsDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../db/migrations",
);

async function createTestDb(): Promise<Queryable> {
  const memory = newDb({ noAstCoverageCheck: true });
  const { Pool } = memory.adapters.createPg();
  const db = new Pool() as unknown as Queryable;
  await runMigrations(db, migrationsDir);
  return db;
}

async function withServer(
  db: Queryable | undefined,
  run: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const app = createApp({ db });
  const server = createServer(app);

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Expected the test server to bind to a TCP port");
  }

  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

const validEvent = {
  sessionId: "11111111-1111-4111-8111-111111111111",
  tagId: "single-preroll",
  deviceType: "ctv",
  eventType: "IMPRESSION",
  ts: "2026-12-29T07:00:00.000Z",
};

describe("POST /events", () => {
  afterEach(() => {
    delete process.env.DATABASE_URL;
  });

  it("rejects an invalid batch", async () => {
    const db = await createTestDb();
    await withServer(db, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/events`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ events: [{ tagId: "missing-fields" }] }),
      });
      expect(response.status).toBe(400);
    });
  });

  it("returns 503 when no database is configured", async () => {
    await withServer(undefined, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/events`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ events: [validEvent] }),
      });
      expect(response.status).toBe(503);
    });
  });

  it("inserts a batch of events and creates the session", async () => {
    const db = await createTestDb();
    await withServer(db, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/events`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          events: [
            validEvent,
            {
              ...validEvent,
              eventType: "AD_ERROR",
              errorCode: 303,
              errorMessage: "No ads",
            },
          ],
        }),
      });
      const body = (await response.json()) as { inserted: number };
      expect(response.status).toBe(201);
      expect(body.inserted).toBe(2);

      const events = await db.query<{ event_type: string; error_code: number | null }>(
        "SELECT event_type, error_code FROM ad_events ORDER BY id",
      );
      const sessions = await db.query<{ id: string }>("SELECT id FROM sessions");
      expect(events.rows.map((row) => row.event_type)).toEqual([
        "IMPRESSION",
        "AD_ERROR",
      ]);
      expect(events.rows[1]?.error_code).toBe(303);
      expect(sessions.rows).toHaveLength(1);
    });
  });
});
