import path from "node:path";
import { fileURLToPath } from "node:url";
import { newDb } from "pg-mem";
import { describe, expect, it } from "vitest";
import type { Queryable } from "../src/db.js";
import { runMigrations } from "../src/migrate.js";

const migrationsDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../db/migrations",
);

describe("runMigrations", () => {
  it("applies SQL files once and records them", async () => {
    const memory = newDb({ noAstCoverageCheck: true });
    const { Pool } = memory.adapters.createPg();
    const db = new Pool() as unknown as Queryable;

    const first = await runMigrations(db, migrationsDir);
    const second = await runMigrations(db, migrationsDir);
    const sessions = await db.query("SELECT id FROM sessions");
    const events = await db.query("SELECT id FROM ad_events");

    expect(first).toEqual(["001_ad_events.sql"]);
    expect(second).toEqual([]);
    expect(sessions.rows).toEqual([]);
    expect(events.rows).toEqual([]);
  });
});
