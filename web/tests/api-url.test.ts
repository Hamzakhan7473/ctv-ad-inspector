import { describe, expect, it } from "vitest";
import { apiUrl } from "../lib/api";

describe("apiUrl", () => {
  it("joins a base URL and path without duplicate slashes", () => {
    expect(apiUrl("/health", "http://localhost:4000/")).toBe(
      "http://localhost:4000/health",
    );
  });

  it("adds a leading slash when the path omits one", () => {
    expect(apiUrl("health", "http://localhost:4000")).toBe(
      "http://localhost:4000/health",
    );
  });
});
