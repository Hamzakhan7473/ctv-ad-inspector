import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { WrapperTimeline } from "@/components/inspect/WrapperTimeline";

describe("WrapperTimeline", () => {
  it("renders a hop with status, latency, and a truncated URL", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    const longUrl =
      "https://ads.example.com/very/long/path/to/a/wrapper/tag.xml?placement=ctv-homepage";

    render(
      <WrapperTimeline
        hops={[
          {
            url: longUrl,
            status: 200,
            latencyMs: 142,
            bytes: 2048,
            contentType: "application/xml",
            vastVersion: "3.0",
          },
        ]}
      />,
    );

    expect(screen.getByText("200")).toBeInTheDocument();
    expect(screen.getByText("142 ms")).toBeInTheDocument();
    expect(screen.getByText("VAST 3.0")).toBeInTheDocument();
    expect(screen.getByTitle(longUrl).textContent).toMatch(/…$/);

    await user.click(screen.getByRole("button", { name: "Copy URL" }));
    expect(writeText).toHaveBeenCalledWith(longUrl);
  });

  it("explains when raw XML produced no network hops", () => {
    render(<WrapperTimeline hops={[]} />);
    expect(
      screen.getByText(/Raw XML was inspected without fetching a tag URL/),
    ).toBeInTheDocument();
  });
});
