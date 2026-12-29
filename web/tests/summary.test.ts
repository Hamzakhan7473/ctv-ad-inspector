import { describe, expect, it } from "vitest";
import { buildTroubleshootingSummary } from "@/lib/summary";
import type { InspectResult } from "@/lib/inspect-types";

const emptyResult: InspectResult = {
  chain: [],
  ads: [],
  findings: [],
  summary: { errors: 0, warnings: 0, info: 0 },
};

describe("buildTroubleshootingSummary", () => {
  it("writes a polite all-clear email when there are no findings", () => {
    const summary = buildTroubleshootingSummary(emptyResult);
    expect(summary).toContain("Hello,");
    expect(summary).toContain("did not find blocking issues");
    expect(summary).toContain("Thank you.");
  });

  it("includes the problem, impact, and fix for publisher findings", () => {
    const summary = buildTroubleshootingSummary({
      ...emptyResult,
      findings: [
        {
          id: "NO_CTV_COMPATIBLE_MEDIA",
          severity: "error",
          message: "The ad has no CTV-friendly media file.",
          howToFix: "Provide a progressive MP4 or HLS MediaFile.",
        },
      ],
      summary: { errors: 1, warnings: 0, info: 0 },
    });

    expect(summary).toContain("What we found:");
    expect(summary).toContain("The ad has no CTV-friendly media file.");
    expect(summary).toContain("Impact:");
    expect(summary).toContain("unable to start the ad");
    expect(summary).toContain("Suggested fix:");
    expect(summary).toContain("Provide a progressive MP4 or HLS MediaFile.");
  });
});
