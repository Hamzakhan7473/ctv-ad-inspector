import { createServer } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import type { Queryable } from "../src/db.js";
import { createTestDb } from "./memory-db.js";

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

async function seedSession(db: Queryable): Promise<void> {
  await db.query(
    `INSERT INTO sessions (id, device_type, tag_id, created_at, latency_ms, source)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      "11111111-1111-4111-8111-111111111111",
      "ctv",
      "single-preroll",
      "2026-12-20T12:00:00.000Z",
      180,
      "SYNTHETIC",
    ],
  );
  await db.query(
    `INSERT INTO sessions (id, device_type, tag_id, created_at, latency_ms, source)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      "11111111-1111-4111-8111-111111111112",
      "mobile",
      "redirect-error",
      "2026-12-21T12:00:00.000Z",
      420,
      "SYNTHETIC",
    ],
  );

  const events = [
    [
      "11111111-1111-4111-8111-111111111111",
      "single-preroll",
      "ctv",
      "AD_LOADED",
      null,
    ],
    [
      "11111111-1111-4111-8111-111111111111",
      "single-preroll",
      "ctv",
      "IMPRESSION",
      null,
    ],
    ["11111111-1111-4111-8111-111111111111", "single-preroll", "ctv", "STARTED", null],
    [
      "11111111-1111-4111-8111-111111111111",
      "single-preroll",
      "ctv",
      "FIRST_QUARTILE",
      null,
    ],
    ["11111111-1111-4111-8111-111111111111", "single-preroll", "ctv", "COMPLETE", null],
    [
      "11111111-1111-4111-8111-111111111112",
      "redirect-error",
      "mobile",
      "AD_ERROR",
      303,
    ],
  ] as const;

  for (const [sessionId, tagId, deviceType, eventType, errorCode] of events) {
    await db.query(
      `INSERT INTO ad_events (
         session_id, tag_id, device_type, event_type, error_code, ts, source
       ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        sessionId,
        tagId,
        deviceType,
        eventType,
        errorCode,
        "2026-12-20T12:00:01.000Z",
        "SYNTHETIC",
      ],
    );
  }
}

describe("analytics views", () => {
  afterEach(() => {
    delete process.env.DATABASE_URL;
  });

  it("returns 503 when the database is not configured", async () => {
    delete process.env.DATABASE_URL;
    await withServer(undefined, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/analytics/fill-rate`);
      expect(response.status).toBe(503);
    });
  });

  it("rejects an unknown device filter", async () => {
    const db = await createTestDb();
    await withServer(db, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/analytics/fill-rate?deviceType=tv`);
      expect(response.status).toBe(400);
    });
  });

  it("exposes fill, impression, funnel, errors, latency, and daily trends", async () => {
    const db = await createTestDb();
    await seedSession(db);

    await withServer(db, async (baseUrl) => {
      const fill = (await (
        await fetch(`${baseUrl}/analytics/fill-rate?deviceType=ctv`)
      ).json()) as { rows: Array<{ fillRate: number; fills: number }> };
      const impressions = (await (
        await fetch(`${baseUrl}/analytics/impression-rate`)
      ).json()) as { rows: Array<{ impressions: number }> };
      const funnel = (await (
        await fetch(`${baseUrl}/analytics/quartile-funnel?tagId=single-preroll`)
      ).json()) as { rows: Array<{ step: string; sessions: number }> };
      const errors = (await (
        await fetch(`${baseUrl}/analytics/error-codes`)
      ).json()) as {
        rows: Array<{ errorCode: number; errors: number }>;
      };
      const latency = (await (await fetch(`${baseUrl}/analytics/latency`)).json()) as {
        rows: Array<{ samples: number }>;
      };
      const trends = (await (
        await fetch(`${baseUrl}/analytics/daily-trends`)
      ).json()) as { rows: Array<{ day: string; requests: number }> };
      const filters = (await (await fetch(`${baseUrl}/analytics/filters`)).json()) as {
        tags: string[];
        syntheticEvents: number;
        sourceLabel: string;
      };

      expect(fill.rows).toEqual([expect.objectContaining({ fills: 1, fillRate: 1 })]);
      expect(impressions.rows.some((row) => row.impressions === 1)).toBe(true);
      expect(funnel.rows.find((row) => row.step === "COMPLETE")?.sessions).toBe(1);
      expect(errors.rows).toEqual([{ errorCode: 303, errors: 1 }]);
      expect(latency.rows.length).toBeGreaterThan(0);
      expect(trends.rows.length).toBeGreaterThan(0);
      expect(filters.tags).toEqual(["redirect-error", "single-preroll"]);
      expect(filters.syntheticEvents).toBe(6);
      expect(filters.sourceLabel).toBe("SYNTHETIC");
    });
  });
});
