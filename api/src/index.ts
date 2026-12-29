import { createApp } from "./app.js";
import { closeDatabase, getPool } from "./db.js";
import { runMigrations } from "./migrate.js";

const port = Number(process.env.PORT ?? 4000);

async function start() {
  const pool = getPool();
  if (pool) {
    await runMigrations(pool);
  }

  const app = createApp();
  const server = app.listen(port, () => {
    console.log(`ctv-ad-inspector API listening on port ${port}`);
  });

  async function shutdown() {
    server.close();
    await closeDatabase();
  }

  process.on("SIGINT", () => {
    void shutdown();
  });
  process.on("SIGTERM", () => {
    void shutdown();
  });
}

start().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
