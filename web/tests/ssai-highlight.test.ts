import { describe, expect, it } from "vitest";
import { highlightPlaylist } from "@/lib/ssai-highlight";

describe("highlightPlaylist", () => {
  it("marks ad segments and discontinuity tags", () => {
    const lines = highlightPlaylist(
      `#EXTM3U
#EXTINF:6.000,
content0.ts
#EXT-X-DISCONTINUITY
#EXTINF:5.000,
ad0.ts
#EXT-X-DISCONTINUITY
#EXTINF:6.000,
content1.ts
`,
      ["ad0.ts"],
    );

    expect(lines.find((line) => line.text === "ad0.ts")?.kind).toBe("ad");
    expect(lines.find((line) => line.text === "content0.ts")?.kind).toBe("content");
    expect(lines.filter((line) => line.kind === "discontinuity")).toHaveLength(2);
  });
});
