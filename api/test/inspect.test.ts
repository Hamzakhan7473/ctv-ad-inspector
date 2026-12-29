import { createServer } from "node:http";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { inspectAdTag } from "../src/inspect/inspect.js";
import { createMockFetch, loadFixture } from "./helpers.js";

async function withServer(
  fetchImpl: ReturnType<typeof createMockFetch> | undefined,
  run: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const app = createApp({ fetchImpl });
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

describe("inspectAdTag", () => {
  it("records hop metadata for a fetched tag", async () => {
    const fetchImpl = createMockFetch({
      "https://ads.example.com/ok.xml": {
        body: loadFixture("vast4-valid.xml"),
        contentType: "application/xml",
      },
    });

    const result = await inspectAdTag(
      { tagUrl: "https://ads.example.com/ok.xml" },
      { fetchImpl },
    );

    expect(result.chain).toHaveLength(1);
    expect(result.chain[0]).toMatchObject({
      url: "https://ads.example.com/ok.xml",
      status: 200,
      contentType: "application/xml",
      vastVersion: "4.2",
    });
    expect(result.chain[0]?.bytes).toBeGreaterThan(0);
    expect(result.summary.errors).toBe(0);
  });

  it("follows a VMAP AdTagURI and keeps pre-roll and post-roll ads", async () => {
    const fetchImpl = createMockFetch({
      "https://ads.example.com/vmap.xml": { body: loadFixture("vmap-valid.xml") },
      "https://ads.example.com/midroll.xml": {
        body: loadFixture("vast3-valid.xml"),
      },
    });

    const result = await inspectAdTag(
      { tagUrl: "https://ads.example.com/vmap.xml" },
      { fetchImpl },
    );

    expect(result.ads.map((ad) => ad.id)).toEqual([
      "vmap-preroll",
      "vmap-postroll",
      "vast3-ad",
    ]);
    expect(result.chain).toHaveLength(2);
  });
});

describe("POST /inspect", () => {
  it("inspects raw XML", async () => {
    await withServer(undefined, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/inspect`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ rawXml: loadFixture("vast2-valid.xml") }),
      });
      const body = (await response.json()) as {
        ads: unknown[];
        findings: unknown[];
        summary: { errors: number };
      };

      expect(response.status).toBe(200);
      expect(body.ads).toHaveLength(1);
      expect(body.summary.errors).toBe(0);
    });
  });

  it("inspects a tag URL with mocked HTTP", async () => {
    const fetchImpl = createMockFetch({
      "https://ads.example.com/ok.xml": { body: loadFixture("vast3-valid.xml") },
    });

    await withServer(fetchImpl, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/inspect`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tagUrl: "https://ads.example.com/ok.xml" }),
      });
      const body = (await response.json()) as { chain: unknown[] };
      expect(response.status).toBe(200);
      expect(body.chain).toHaveLength(1);
    });
  });

  it("rejects requests that omit both tagUrl and rawXml", async () => {
    await withServer(undefined, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/inspect`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      expect(response.status).toBe(400);
    });
  });
});
