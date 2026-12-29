import pg from "pg";

const { Pool } = pg;

export type DatabaseStatus = {
  configured: boolean;
  ok: boolean;
  reason?: string;
};

export type QueryResult<T extends pg.QueryResultRow = pg.QueryResultRow> = {
  rows: T[];
};

export type Queryable = {
  query: <T extends pg.QueryResultRow = pg.QueryResultRow>(
    text: string,
    params?: unknown[],
  ) => Promise<QueryResult<T>>;
};

let pool: pg.Pool | undefined;

export function getPool(): pg.Pool | undefined {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    return undefined;
  }

  if (!pool) {
    pool = new Pool({ connectionString, max: 5 });
  }

  return pool;
}

export async function checkDatabase(): Promise<DatabaseStatus> {
  const clientPool = getPool();
  if (!clientPool) {
    return {
      configured: false,
      ok: false,
      reason: "DATABASE_URL is not set",
    };
  }

  try {
    await clientPool.query("SELECT 1");
    return { configured: true, ok: true };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Unknown database error";
    return { configured: true, ok: false, reason };
  }
}

export async function closeDatabase(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}
