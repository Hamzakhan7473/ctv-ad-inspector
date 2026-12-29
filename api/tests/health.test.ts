import { createServer } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { closeDatabase } from "../src/db.js";

async function withServer(run: (baseUrl: string) => Promise<void>): Promise<void> {
  const app = createApp();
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

describe("GET /health", () => {
  afterEach(async () => {
    delete process.env.DATABASE_URL;
    await closeDatabase();
  });

  it("returns ok when the database is not configured", async () => {
    delete process.env.DATABASE_URL;

    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/health`);
      const body = (await response.json()) as {
        status: string;
        service: string;
        database: { configured: boolean };
      };

      expect(response.status).toBe(200);
      expect(body.status).toBe("ok");
      expect(body.service).toBe("ctv-ad-inspector-api");
      expect(body.database.configured).toBe(false);
    });
  });
});
