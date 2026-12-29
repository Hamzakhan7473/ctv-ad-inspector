import { describe, expect, it } from "vitest";
import { bestCtvMediaFile, documentVersion } from "@/lib/media";
import type { Ad } from "@/lib/inspect-types";

const ad: Ad = {
  id: "ad-1",
  sequence: null,
  source: "inline",
  adSystem: "Sample",
  impressions: [],
  errorUrls: [],
  wrapperUri: null,
  adBreak: null,
  creatives: [
    {
      id: "c1",
      durationSeconds: 30,
      durationRaw: "00:00:30",
      clickThrough: null,
      trackingEvents: {},
      mediaFiles: [
        {
          url: "https://cdn.example.com/vpaid.js",
          type: "application/javascript",
          bitrate: null,
          width: 1280,
          height: 720,
          delivery: "progressive",
          apiFramework: "VPAID",
        },
        {
          url: "https://cdn.example.com/spot.mp4",
          type: "video/mp4",
          bitrate: 2500,
          width: 1920,
          height: 1080,
          delivery: "progressive",
          apiFramework: null,
        },
      ],
    },
  ],
};

describe("media helpers", () => {
  it("selects the highest resolution CTV-friendly file", () => {
    expect(bestCtvMediaFile(ad)).toBe("video/mp4 1920x1080");
  });

  it("reads VAST version from hops or raw XML", () => {
    expect(documentVersion(["3.0"], "")).toBe("3.0");
    expect(documentVersion([], '<VAST version="4.2"></VAST>')).toBe("4.2");
  });
});
