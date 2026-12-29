import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { closeDatabase, getPool, type Queryable } from "./db.js";

function defaultMigrationsDir(): string {
  if (process.env.MIGRATIONS_DIR) {
    return process.env.MIGRATIONS_DIR;
  }

  const here = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(here, "../../db/migrations");
}

function statementsFromSql(sql: string): string[] {
  return sql
    .split(";")
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
}

export async function runMigrations(
  db: Queryable,
  migrationsDir = defaultMigrationsDir(),
): Promise<string[]> {
  await db.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  const files = (await readdir(migrationsDir))
    .filter((file) => file.endsWith(".sql"))
    .sort();
  const applied: string[] = [];

  for (const file of files) {
    const existing = await db.query<{ id: string }>(
      "SELECT id FROM schema_migrations WHERE id = $1",
      [file],
    );
    if (existing.rows.length > 0) {
      continue;
    }

    const sql = await readFile(path.join(migrationsDir, file), "utf8");
    for (const statement of statementsFromSql(sql)) {
      await db.query(statement);
    }
    await db.query("INSERT INTO schema_migrations (id) VALUES ($1)", [file]);
    applied.push(file);
  }

  return applied;
}

async function main() {
  const pool = getPool();
  if (!pool) {
    throw new Error("DATABASE_URL is required to run migrations.");
  }

  const applied = await runMigrations(pool);
  console.log(
    applied.length > 0
      ? `Applied migrations: ${applied.join(", ")}`
      : "No pending migrations.",
  );
  await closeDatabase();
}

const invokedDirectly = process.argv[1] === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
}
