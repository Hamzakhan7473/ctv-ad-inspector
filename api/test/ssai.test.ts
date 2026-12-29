import { createServer } from "node:http";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { loadSsaiSamples } from "../src/ssai/samples.js";
import { stitchPlaylists } from "../src/ssai/stitch.js";
import { validateStitchedPlaylist } from "../src/ssai/validate.js";
import { loadFixture } from "./helpers.js";

const contentPlaylist = loadFixture("hls-content.m3u8");
const adPlaylist = loadFixture("hls-ad-pod.m3u8");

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

function findingIds(findings: { id: string }[]): string[] {
  return findings.map((finding) => finding.id);
}

describe("SSAI samples", () => {
  it("keeps API samples aligned with fixture playlists", () => {
    expect(loadSsaiSamples()).toEqual({
      contentPlaylist,
      adPlaylist,
    });
  });
});

describe("stitchPlaylists", () => {
  it("inserts the ad pod at the nearest segment boundary with discontinuities", () => {
    const result = stitchPlaylists({
      contentPlaylist,
      adPlaylist,
      breakAtSeconds: 10,
    });

    expect(result.snappedBreakAtSeconds).toBe(12);
    expect(result.playlist).toContain(
      "content1.ts\n#EXT-X-DISCONTINUITY\n#EXTINF:5.000,\nad0.ts",
    );
    expect(result.playlist).toContain(
      "ad1.ts\n#EXT-X-DISCONTINUITY\n#EXTINF:6.000,\ncontent2.ts",
    );
    expect(result.playlist).toContain("#EXT-X-TARGETDURATION:6");
  });

  it("places a pre-roll at the start and a post-roll at the end", () => {
    const preRoll = stitchPlaylists({
      contentPlaylist,
      adPlaylist,
      breakAtSeconds: 0,
    });
    const postRoll = stitchPlaylists({
      contentPlaylist,
      adPlaylist,
      breakAtSeconds: 24,
    });

    expect(preRoll.playlist.indexOf("ad0.ts")).toBeLessThan(
      preRoll.playlist.indexOf("content0.ts"),
    );
    expect(postRoll.playlist.indexOf("content3.ts")).toBeLessThan(
      postRoll.playlist.indexOf("ad0.ts"),
    );
    expect(postRoll.playlist).toContain("ad1.ts\n#EXT-X-DISCONTINUITY\n#EXT-X-ENDLIST");
  });
});

describe("validateStitchedPlaylist", () => {
  it("accepts a correctly stitched playlist", () => {
    const stitched = stitchPlaylists({
      contentPlaylist,
      adPlaylist,
      breakAtSeconds: 12,
    });
    const result = validateStitchedPlaylist({
      playlist: stitched.playlist,
      contentPlaylist,
      adPlaylist,
      breakAtSeconds: 12,
    });

    expect(result.findings).toEqual([]);
  });

  it("flags missing discontinuity tags around ads", () => {
    const result = validateStitchedPlaylist({
      playlist: `#EXTM3U
#EXT-X-TARGETDURATION:6
#EXTINF:6.000,
content0.ts
#EXTINF:5.000,
ad0.ts
#EXTINF:5.000,
ad1.ts
#EXTINF:6.000,
content1.ts
#EXT-X-ENDLIST
`,
      adPlaylist,
    });

    expect(findingIds(result.findings)).toContain("missing-discontinuity");
  });

  it("flags a segment longer than TARGETDURATION", () => {
    const result = validateStitchedPlaylist({
      playlist: `#EXTM3U
#EXT-X-TARGETDURATION:4
#EXTINF:6.000,
content0.ts
#EXT-X-ENDLIST
`,
    });

    expect(findingIds(result.findings)).toContain("segment-exceeds-target-duration");
  });

  it("flags a break that is not on a segment boundary", () => {
    const stitched = stitchPlaylists({
      contentPlaylist,
      adPlaylist,
      breakAtSeconds: 12,
    });
    const result = validateStitchedPlaylist({
      playlist: stitched.playlist,
      contentPlaylist,
      adPlaylist,
      breakAtSeconds: 10,
    });

    expect(findingIds(result.findings)).toContain("break-not-on-boundary");
  });

  it("flags an ad duration mismatch", () => {
    const result = validateStitchedPlaylist({
      playlist: `#EXTM3U
#EXT-X-TARGETDURATION:6
#EXTINF:6.000,
content0.ts
#EXT-X-DISCONTINUITY
#EXTINF:5.000,
ad0.ts
#EXT-X-DISCONTINUITY
#EXTINF:6.000,
content1.ts
#EXT-X-ENDLIST
`,
      adPlaylist,
    });

    expect(findingIds(result.findings)).toContain("ad-duration-mismatch");
  });
});

describe("SSAI routes", () => {
  it("rejects an invalid stitch payload", async () => {
    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/ssai/stitch`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ contentPlaylist }),
      });
      expect(response.status).toBe(400);
    });
  });

  it("stitches and validates through the API", async () => {
    await withServer(async (baseUrl) => {
      const stitchResponse = await fetch(`${baseUrl}/ssai/stitch`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          contentPlaylist,
          adPlaylist,
          breakAtSeconds: 12,
        }),
      });
      const stitched = (await stitchResponse.json()) as { playlist: string };
      expect(stitchResponse.status).toBe(200);

      const validateResponse = await fetch(`${baseUrl}/ssai/validate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          playlist: stitched.playlist,
          contentPlaylist,
          adPlaylist,
          breakAtSeconds: 12,
        }),
      });
      const validation = (await validateResponse.json()) as {
        findings: unknown[];
      };
      expect(validateResponse.status).toBe(200);
      expect(validation.findings).toEqual([]);
    });
  });
});
