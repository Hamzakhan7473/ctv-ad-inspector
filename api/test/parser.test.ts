import { describe, expect, it } from "vitest";
import { parseDurationSeconds } from "../src/inspect/duration.js";
import { parseAdDocument, XmlParseError } from "../src/inspect/parse.js";
import { parseVastXml } from "../src/inspect/parseVast.js";
import { detectDocumentKind, parseVmapXml } from "../src/inspect/parseVmap.js";
import { loadFixture } from "./helpers.js";

describe("duration parsing", () => {
  it("converts HH:MM:SS and millisecond durations to seconds", () => {
    expect(parseDurationSeconds("00:00:15")).toBe(15);
    expect(parseDurationSeconds("00:00:30.500")).toBe(30.5);
    expect(parseDurationSeconds("01:02:03")).toBe(3723);
  });

  it("rejects missing or malformed durations", () => {
    expect(parseDurationSeconds(null)).toBeNull();
    expect(parseDurationSeconds("30 seconds")).toBeNull();
    expect(parseDurationSeconds("00:99:00")).toBeNull();
  });
});

describe("VAST parser", () => {
  it("parses a valid VAST 2.0 inline ad", () => {
    const parsed = parseVastXml(loadFixture("vast2-valid.xml"));
    expect(parsed.kind).toBe("vast");
    expect(parsed.vastVersion).toBe("2.0");
    expect(parsed.ads).toHaveLength(1);
    expect(parsed.ads[0]?.id).toBe("vast2-ad");
    expect(parsed.ads[0]?.creatives[0]?.durationSeconds).toBe(15);
    expect(parsed.ads[0]?.creatives[0]?.mediaFiles[0]?.type).toBe("video/mp4");
    expect(parsed.ads[0]?.creatives[0]?.trackingEvents.start).toHaveLength(1);
    expect(parsed.ads[0]?.impressions[0]).toContain("https://");
    expect(parsed.ads[0]?.errorUrls).toHaveLength(1);
    expect(parsed.ads[0]?.creatives[0]?.clickThrough).toContain("landing");
  });

  it("parses VAST 3.0 and VAST 4.2 documents", () => {
    const vast3 = parseAdDocument(loadFixture("vast3-valid.xml"));
    const vast4 = parseAdDocument(loadFixture("vast4-valid.xml"));
    expect(vast3.vastVersion).toBe("3.0");
    expect(vast4.vastVersion).toBe("4.2");
    expect(vast4.ads[0]?.creatives[0]?.mediaFiles).toHaveLength(2);
  });

  it("extracts wrapper URIs", () => {
    const parsed = parseVastXml(loadFixture("vast-wrapper.xml"));
    expect(parsed.wrapperUris).toEqual(["https://ads.example.com/inline.xml"]);
    expect(parsed.ads[0]?.source).toBe("wrapper");
  });
});

describe("VMAP parser", () => {
  it("parses VMAP 1.0 ad breaks with start, clock time, and end offsets", () => {
    const xml = loadFixture("vmap-valid.xml");
    expect(detectDocumentKind(xml)).toBe("vmap");
    const parsed = parseVmapXml(xml);
    expect(parsed.kind).toBe("vmap");
    expect(parsed.vastVersion).toBe("1.0");
    expect(parsed.ads.map((ad) => ad.adBreak?.timeOffset)).toEqual(["start", "end"]);
    expect(parsed.vmapAdTagUris).toEqual(["https://ads.example.com/midroll.xml"]);
  });
});

describe("document parsing errors", () => {
  it("throws on malformed XML", () => {
    expect(() => parseAdDocument(loadFixture("vast-malformed.xml"))).toThrow(
      XmlParseError,
    );
  });

  it("throws on empty or unknown documents", () => {
    expect(() => parseAdDocument("   ")).toThrow(XmlParseError);
    expect(() => parseAdDocument("<html><body>nope</body></html>")).toThrow(
      XmlParseError,
    );
  });
});
