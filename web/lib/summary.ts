import type { Finding, InspectResult } from "./inspect-types";

function impactFor(finding: Finding): string {
  switch (finding.id) {
    case "EMPTY_VAST_NO_FILL":
      return "The ad break may play as a blank slate because no commercial was returned.";
    case "MISSING_MEDIAFILE":
    case "NO_CTV_COMPATIBLE_MEDIA":
      return "A TV player may be unable to start the ad, so viewers see an empty break.";
    case "MISSING_IMPRESSION":
      return "The ad might play, but reporting and billing can under-count impressions.";
    case "NON_HTTPS_URL":
      return "Some connected TV apps block insecure calls, so the ad or its trackers may fail silently.";
    case "WRAPPER_TIMEOUT":
    case "WRAPPER_DEPTH_EXCEEDED":
    case "WRAPPER_LOOP":
    case "HTTP_ERROR":
      return "The player may give up before it ever receives a playable ad.";
    case "BAD_DURATION":
    case "XML_PARSE_ERROR":
      return "The player may reject the response before playback starts.";
    default:
      return "This can interrupt ad playback or reporting on streaming devices.";
  }
}

export function buildTroubleshootingSummary(result: InspectResult): string {
  const errors = result.findings.filter((finding) => finding.severity === "error");
  const warnings = result.findings.filter((finding) => finding.severity === "warning");
  const actionable = [...errors, ...warnings];

  if (actionable.length === 0) {
    return [
      "Hello,",
      "",
      "We inspected the ad tag and did not find blocking issues. The response includes a playable ad and the tracking needed to confirm delivery.",
      "",
      "Please let us know if viewers are still seeing a blank ad break on a specific device.",
      "",
      "Thank you.",
    ].join("\n");
  }

  const lines = [
    "Hello,",
    "",
    "We inspected the ad tag and found issues that can affect playback or reporting on TV and streaming apps.",
    "",
    "What we found:",
    ...actionable.map((finding) => `- ${finding.message}`),
    "",
    "Impact:",
    ...[...new Set(actionable.map(impactFor))].map((impact) => `- ${impact}`),
    "",
    "Suggested fix:",
    ...actionable.map((finding) => `- ${finding.howToFix}`),
    "",
    "Thank you.",
  ];

  return lines.join("\n");
}
