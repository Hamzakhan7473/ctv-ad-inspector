import { describe, expect, it } from "vitest";
import { mapSdkEventType } from "@/lib/ad-events";
import { SAMPLE_TAGS, withCorrelator } from "@/lib/sample-tags";

describe("mapSdkEventType", () => {
  it("maps SDK lifecycle names to stored event types", () => {
    expect(mapSdkEventType("loaded")).toBe("AD_LOADED");
    expect(mapSdkEventType("start")).toBe("STARTED");
    expect(mapSdkEventType("firstQuartile")).toBe("FIRST_QUARTILE");
    expect(mapSdkEventType("adError")).toBe("AD_ERROR");
    expect(mapSdkEventType("pause")).toBeNull();
  });
});

describe("sample tags", () => {
  it("includes pre-roll, skippable, mid-roll, post-roll, and error tags", () => {
    expect(SAMPLE_TAGS.map((tag) => tag.id)).toEqual([
      "single-preroll",
      "skippable",
      "vmap-midroll",
      "vmap-postroll",
      "redirect-error",
    ]);
  });

  it("adds a correlator when the sample URL leaves it empty", () => {
    expect(withCorrelator("https://ads.example.com/tag?correlator=", 42)).toBe(
      "https://ads.example.com/tag?correlator=42",
    );
  });
});
