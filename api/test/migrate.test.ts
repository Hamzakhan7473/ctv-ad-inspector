import { describe, expect, it } from "vitest";
import { runMigrations } from "../src/migrate.js";
import { createTestDb, migrationsDir } from "./memory-db.js";

describe("runMigrations", () => {
  it("applies SQL files once and records them", async () => {
    const db = await createTestDb();
    const second = await runMigrations(db, migrationsDir);
    const sessions = await db.query("SELECT id FROM sessions");
    const events = await db.query("SELECT id FROM ad_events");
    const views = await db.query("SELECT tag_id FROM fill_rate");

    expect(second).toEqual([]);
    expect(sessions.rows).toEqual([]);
    expect(events.rows).toEqual([]);
    expect(views.rows).toEqual([]);
  });
});
