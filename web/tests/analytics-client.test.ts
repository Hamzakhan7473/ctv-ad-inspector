import { describe, expect, it } from "vitest";
import { formatPercent } from "@/lib/analytics-client";

describe("formatPercent", () => {
  it("renders a ratio as a one-decimal percentage", () => {
    expect(formatPercent(0.540237)).toBe("54.0%");
  });
});
