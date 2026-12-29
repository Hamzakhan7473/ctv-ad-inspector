import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { FindingsList } from "@/components/inspect/FindingsList";

describe("FindingsList", () => {
  it("groups findings by severity and expands howToFix plus the VAST error code", async () => {
    const user = userEvent.setup();

    render(
      <FindingsList
        findings={[
          {
            id: "EMPTY_VAST_NO_FILL",
            severity: "warning",
            message: "The VAST response contains no ads.",
            howToFix: "Confirm the ad request includes the right placement.",
            vastErrorCode: 303,
          },
          {
            id: "XML_PARSE_ERROR",
            severity: "error",
            message: "The ad response is not valid XML.",
            howToFix: "Return a well-formed VAST document.",
            vastErrorCode: 100,
          },
        ]}
      />,
    );

    expect(screen.getByText("Errors (1)")).toBeInTheDocument();
    expect(screen.getByText("Warnings (1)")).toBeInTheDocument();
    expect(
      screen.queryByText("Return a well-formed VAST document."),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /XML_PARSE_ERROR/i }));
    expect(screen.getByText("Return a well-formed VAST document.")).toBeInTheDocument();
    expect(screen.getByText("VAST error code 100")).toBeInTheDocument();
  });
});
