import { afterEach, describe, expect, it, vi } from "vitest";
import { postAdEvents } from "@/lib/events-client";

describe("postAdEvents", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts a batch to /events", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ inserted: 1 }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const inserted = await postAdEvents([
      {
        sessionId: "11111111-1111-4111-8111-111111111111",
        tagId: "single-preroll",
        deviceType: "desktop",
        eventType: "IMPRESSION",
        ts: "2026-12-29T07:00:00.000Z",
      },
    ]);

    expect(inserted).toBe(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:4000/events",
      expect.objectContaining({ method: "POST" }),
    );
  });
});
