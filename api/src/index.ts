import { createApp } from "./app.js";
import { closeDatabase } from "./db.js";

const port = Number(process.env.PORT ?? 4000);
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
