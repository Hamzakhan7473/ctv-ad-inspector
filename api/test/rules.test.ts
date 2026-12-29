import { describe, expect, it } from "vitest";
import { inspectAdTag } from "../src/inspect/inspect.js";
import { evaluateRules, summarizeFindings } from "../src/inspect/rules.js";
import { createMockFetch, findingIds, loadFixture } from "./helpers.js";

describe("validation rules", () => {
  it("EMPTY_VAST_NO_FILL fails on empty VAST and passes when an ad is present", async () => {
    const empty = await inspectAdTag({ rawXml: loadFixture("vast-empty.xml") });
    const valid = await inspectAdTag({ rawXml: loadFixture("vast3-valid.xml") });
    expect(findingIds(empty.findings)).toContain("EMPTY_VAST_NO_FILL");
    expect(
      empty.findings.find((item) => item.id === "EMPTY_VAST_NO_FILL")?.vastErrorCode,
    ).toBe(303);
    expect(findingIds(valid.findings)).not.toContain("EMPTY_VAST_NO_FILL");
  });

  it("MISSING_MEDIAFILE fails when the file URL is empty and passes for a valid MP4", async () => {
    const missing = await inspectAdTag({
      rawXml: loadFixture("vast-missing-mediafile.xml"),
    });
    const valid = await inspectAdTag({ rawXml: loadFixture("vast2-valid.xml") });
    expect(findingIds(missing.findings)).toContain("MISSING_MEDIAFILE");
    expect(findingIds(valid.findings)).not.toContain("MISSING_MEDIAFILE");
  });

  it("NON_HTTPS_URL fails for http links and passes when every URL is https", async () => {
    const insecure = await inspectAdTag({ rawXml: loadFixture("vast-non-https.xml") });
    const valid = await inspectAdTag({ rawXml: loadFixture("vast4-valid.xml") });
    expect(findingIds(insecure.findings)).toContain("NON_HTTPS_URL");
    expect(findingIds(valid.findings)).not.toContain("NON_HTTPS_URL");
  });

  it("NO_CTV_COMPATIBLE_MEDIA fails for VPAID-only ads and passes for MP4", async () => {
    const vpaid = await inspectAdTag({ rawXml: loadFixture("vast-vpaid-only.xml") });
    const valid = await inspectAdTag({ rawXml: loadFixture("vast3-valid.xml") });
    expect(findingIds(vpaid.findings)).toContain("NO_CTV_COMPATIBLE_MEDIA");
    expect(findingIds(valid.findings)).not.toContain("NO_CTV_COMPATIBLE_MEDIA");
  });

  it("BAD_DURATION fails for malformed duration and passes for HH:MM:SS", async () => {
    const bad = await inspectAdTag({ rawXml: loadFixture("vast-bad-duration.xml") });
    const valid = await inspectAdTag({ rawXml: loadFixture("vast2-valid.xml") });
    expect(findingIds(bad.findings)).toContain("BAD_DURATION");
    expect(bad.findings.find((item) => item.id === "BAD_DURATION")?.vastErrorCode).toBe(
      101,
    );
    expect(findingIds(valid.findings)).not.toContain("BAD_DURATION");
  });

  it("MISSING_IMPRESSION fails without Impression and passes when one is present", async () => {
    const missing = await inspectAdTag({
      rawXml: loadFixture("vast-missing-impression.xml"),
    });
    const valid = await inspectAdTag({ rawXml: loadFixture("vast3-valid.xml") });
    expect(findingIds(missing.findings)).toContain("MISSING_IMPRESSION");
    expect(findingIds(valid.findings)).not.toContain("MISSING_IMPRESSION");
  });

  it("XML_PARSE_ERROR fails on malformed XML and passes on valid VAST", async () => {
    const bad = await inspectAdTag({ rawXml: loadFixture("vast-malformed.xml") });
    const valid = await inspectAdTag({ rawXml: loadFixture("vast2-valid.xml") });
    expect(findingIds(bad.findings)).toContain("XML_PARSE_ERROR");
    expect(
      bad.findings.find((item) => item.id === "XML_PARSE_ERROR")?.vastErrorCode,
    ).toBe(100);
    expect(findingIds(valid.findings)).not.toContain("XML_PARSE_ERROR");
  });

  it("HTTP_ERROR fails on a 500 response and passes on HTTP 200", async () => {
    const fetchImpl = createMockFetch({
      "https://ads.example.com/broken.xml": { status: 500, body: "nope" },
      "https://ads.example.com/ok.xml": { body: loadFixture("vast3-valid.xml") },
    });

    const bad = await inspectAdTag(
      { tagUrl: "https://ads.example.com/broken.xml" },
      { fetchImpl },
    );
    const valid = await inspectAdTag(
      { tagUrl: "https://ads.example.com/ok.xml" },
      { fetchImpl },
    );
    expect(findingIds(bad.findings)).toContain("HTTP_ERROR");
    expect(findingIds(valid.findings)).not.toContain("HTTP_ERROR");
  });

  it("WRAPPER_TIMEOUT fails when a hop hangs and passes when the tag returns quickly", async () => {
    const fetchImpl = createMockFetch({
      "https://ads.example.com/slow.xml": { hang: true },
      "https://ads.example.com/ok.xml": { body: loadFixture("vast3-valid.xml") },
    });

    const bad = await inspectAdTag(
      { tagUrl: "https://ads.example.com/slow.xml" },
      { fetchImpl, timeoutMs: 40 },
    );
    const valid = await inspectAdTag(
      { tagUrl: "https://ads.example.com/ok.xml" },
      { fetchImpl, timeoutMs: 40 },
    );
    expect(findingIds(bad.findings)).toContain("WRAPPER_TIMEOUT");
    expect(
      bad.findings.find((item) => item.id === "WRAPPER_TIMEOUT")?.vastErrorCode,
    ).toBe(301);
    expect(findingIds(valid.findings)).not.toContain("WRAPPER_TIMEOUT");
  });

  it("WRAPPER_LOOP fails when a URL repeats and passes for a linear chain", async () => {
    const loopWrapper = `<?xml version="1.0"?><VAST version="3.0"><Ad id="loop"><Wrapper><VASTAdTagURI><![CDATA[https://ads.example.com/a.xml]]></VASTAdTagURI><Impression><![CDATA[https://track.example.com/imp]]></Impression></Wrapper></Ad></VAST>`;
    const fetchImpl = createMockFetch({
      "https://ads.example.com/a.xml": { body: loopWrapper },
      "https://ads.example.com/wrapper.xml": {
        body: loadFixture("vast-wrapper.xml"),
      },
      "https://ads.example.com/inline.xml": {
        body: loadFixture("vast3-valid.xml"),
      },
    });

    const bad = await inspectAdTag(
      { tagUrl: "https://ads.example.com/a.xml" },
      { fetchImpl },
    );
    const valid = await inspectAdTag(
      { tagUrl: "https://ads.example.com/wrapper.xml" },
      { fetchImpl },
    );
    expect(findingIds(bad.findings)).toContain("WRAPPER_LOOP");
    expect(findingIds(valid.findings)).not.toContain("WRAPPER_LOOP");
    expect(valid.ads[0]?.id).toBe("vast3-ad");
    expect(valid.ads[0]?.impressions).toContain(
      "https://track.example.com/wrapper-imp",
    );
  });

  it("WRAPPER_DEPTH_EXCEEDED fails after 5 wrapper hops and passes for a short chain", async () => {
    const wrapperXml = (next: string) =>
      `<?xml version="1.0"?><VAST version="3.0"><Ad><Wrapper><VASTAdTagURI><![CDATA[${next}]]></VASTAdTagURI><Impression><![CDATA[https://track.example.com/imp]]></Impression></Wrapper></Ad></VAST>`;

    const routes: Record<string, { body: string }> = {
      "https://ads.example.com/inline.xml": { body: loadFixture("vast3-valid.xml") },
      "https://ads.example.com/short.xml": {
        body: loadFixture("vast-wrapper.xml"),
      },
    };

    for (let depth = 0; depth <= 6; depth += 1) {
      routes[`https://ads.example.com/d${depth}.xml`] = {
        body: wrapperXml(`https://ads.example.com/d${depth + 1}.xml`),
      };
    }

    const fetchImpl = createMockFetch(routes);
    const bad = await inspectAdTag(
      { tagUrl: "https://ads.example.com/d0.xml" },
      { fetchImpl },
    );
    const valid = await inspectAdTag(
      { tagUrl: "https://ads.example.com/short.xml" },
      { fetchImpl },
    );

    expect(findingIds(bad.findings)).toContain("WRAPPER_DEPTH_EXCEEDED");
    expect(
      bad.findings.find((item) => item.id === "WRAPPER_DEPTH_EXCEEDED")?.vastErrorCode,
    ).toBe(302);
    expect(findingIds(valid.findings)).not.toContain("WRAPPER_DEPTH_EXCEEDED");
  });
});

describe("rule helpers", () => {
  it("summarizes findings by severity", () => {
    const findings = evaluateRules({
      ads: [],
      chain: [],
      documentKind: "vast",
      parseError: null,
      httpError: null,
      timeout: false,
      wrapperLoopUrl: null,
      wrapperDepthExceeded: false,
      inspected: true,
    });
    expect(summarizeFindings(findings)).toEqual({
      errors: 0,
      warnings: 1,
      info: 0,
    });
  });
});
