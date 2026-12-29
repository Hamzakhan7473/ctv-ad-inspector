import path from "node:path";
import { fileURLToPath } from "node:url";
import { DataType, newDb } from "pg-mem";
import type { Queryable } from "../src/db.js";
import { runMigrations } from "../src/migrate.js";

export const migrationsDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../db/migrations",
);

export async function createTestDb(): Promise<Queryable> {
  const memory = newDb({ noAstCoverageCheck: true });
  memory.public.registerFunction({
    name: "percentile_cont",
    args: [DataType.float],
    returns: DataType.float,
    implementation: () => 0,
  });
  const { Pool } = memory.adapters.createPg();
  const db = new Pool() as unknown as Queryable;
  await runMigrations(db, migrationsDir);
  return db;
}
