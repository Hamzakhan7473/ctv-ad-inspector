import { describe, expect, it } from "vitest";
import { inspectAdTag } from "../src/inspect/inspect.js";
import { parseVastXml } from "../src/inspect/parseVast.js";
import { parseVmapXml } from "../src/inspect/parseVmap.js";
import { evaluateRules } from "../src/inspect/rules.js";
import { inspectRequestSchema } from "../src/inspect/schema.js";
import { attr, collectUrls, numberAttr, textOf } from "../src/inspect/xml.js";
import { findingIds, loadFixture } from "./helpers.js";

describe("parser edge cases", () => {
  it("returns unknown when the root is not VAST or VMAP", () => {
    expect(parseVastXml("<root></root>").kind).toBe("unknown");
    expect(parseVmapXml("<root></root>").kind).toBe("unknown");
  });

  it("skips nonlinear creatives, empty tracking nodes, and ads without InLine or Wrapper", () => {
    const xml = `<?xml version="1.0"?>
      <VAST version="4.0">
        <Ad id="skip-me"></Ad>
        <Ad id="companion-only">
          <InLine>
            <AdSystem>Sample</AdSystem>
            <Impression>https://track.example.com/imp</Impression>
            <Creatives>
              <Creative>
                <CompanionAds></CompanionAds>
              </Creative>
              <Creative>
                <Linear>
                  <Duration>00:00:15</Duration>
                  <TrackingEvents>
                    <Tracking>https://track.example.com/missing-event</Tracking>
                    <Tracking event="start"></Tracking>
                  </TrackingEvents>
                  <MediaFiles>
                    <MediaFile type="video/mp4">https://cdn.example.com/a.mp4</MediaFile>
                    <InteractiveCreativeFile type="video/mp4">https://cdn.example.com/b.mp4</InteractiveCreativeFile>
                  </MediaFiles>
                </Linear>
              </Creative>
            </Creatives>
          </InLine>
        </Ad>
      </VAST>`;

    const parsed = parseVastXml(xml);
    expect(parsed.ads).toHaveLength(1);
    expect(parsed.ads[0]?.creatives).toHaveLength(1);
    expect(parsed.ads[0]?.creatives[0]?.mediaFiles).toHaveLength(2);
    expect(parsed.ads[0]?.creatives[0]?.trackingEvents).toEqual({});
  });

  it("skips VMAP breaks that are missing an AdSource", () => {
    const xml = `<?xml version="1.0"?>
      <VMAP version="1.0">
        <AdBreak timeOffset="start"></AdBreak>
        <AdBreak timeOffset="end">
          <AdSource></AdSource>
        </AdBreak>
      </VMAP>`;
    expect(parseVmapXml(xml).ads).toEqual([]);
  });
});

describe("xml helpers", () => {
  it("reads text, attributes, and URL lists from mixed node shapes", () => {
    expect(textOf(null)).toBeNull();
    expect(textOf(["", { "#text": " https://a.example " }])).toBe("https://a.example");
    expect(textOf({ other: true })).toBeNull();
    expect(attr(null, "id")).toBeNull();
    expect(numberAttr({ "@_bitrate": "nope" }, "bitrate")).toBeNull();
    expect(collectUrls(null)).toEqual([]);
    expect(
      collectUrls(["https://a.example", { "#text": "https://b.example" }]),
    ).toEqual(["https://a.example", "https://b.example"]);
  });
});

describe("inspect edge cases", () => {
  it("flags unresolved wrapper URLs in raw XML", async () => {
    const xml = `<?xml version="1.0"?>
      <VAST version="3.0">
        <Ad id="relative-wrapper">
          <Wrapper>
            <VASTAdTagURI>://bad-url</VASTAdTagURI>
            <Impression>https://track.example.com/imp</Impression>
          </Wrapper>
        </Ad>
      </VAST>`;
    const result = await inspectAdTag({ rawXml: xml });
    expect(findingIds(result.findings)).toContain("HTTP_ERROR");
  });

  it("records network failures as HTTP_ERROR", async () => {
    const fetchImpl = async () => {
      throw new Error("socket hang up");
    };
    const result = await inspectAdTag(
      { tagUrl: "https://ads.example.com/down.xml" },
      { fetchImpl },
    );
    expect(findingIds(result.findings)).toContain("HTTP_ERROR");
  });

  it("flags insecure hop URLs", async () => {
    const findings = evaluateRules({
      ads: [],
      chain: [
        {
          url: "http://ads.example.com/tag.xml",
          status: 200,
          latencyMs: 12,
          bytes: 10,
          contentType: "application/xml",
          vastVersion: "3.0",
        },
      ],
      documentKind: "vast",
      parseError: null,
      httpError: null,
      timeout: false,
      wrapperLoopUrl: null,
      wrapperDepthExceeded: false,
      inspected: true,
    });
    expect(findingIds(findings)).toContain("NON_HTTPS_URL");
  });

  it("flags a nonlinear-only VAST document as missing a media file", async () => {
    const result = await inspectAdTag({
      rawXml: loadFixture("vast-nonlinear.xml"),
    });
    expect(findingIds(result.findings)).toContain("MISSING_MEDIAFILE");
  });

  it("flags inline ads that have no linear creative", () => {
    const findings = evaluateRules({
      ads: [
        {
          id: "no-linear",
          sequence: null,
          source: "inline",
          adSystem: "Sample",
          impressions: ["https://track.example.com/imp"],
          errorUrls: [],
          creatives: [],
          wrapperUri: null,
          adBreak: null,
        },
      ],
      chain: [],
      documentKind: "vast",
      parseError: null,
      httpError: null,
      timeout: false,
      wrapperLoopUrl: null,
      wrapperDepthExceeded: false,
      inspected: true,
    });
    expect(findingIds(findings)).toContain("MISSING_MEDIAFILE");
  });
});

describe("request schema", () => {
  it("rejects non-HTTP tag URLs and requests that send both fields", () => {
    expect(
      inspectRequestSchema.safeParse({ tagUrl: "ftp://ads.example.com/tag.xml" })
        .success,
    ).toBe(false);
    expect(
      inspectRequestSchema.safeParse({
        tagUrl: "https://ads.example.com/tag.xml",
        rawXml: "<VAST></VAST>",
      }).success,
    ).toBe(false);
  });
});
