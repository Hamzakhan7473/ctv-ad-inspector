import { apiUrl } from "./api";
import type { InspectResult } from "./inspect-types";

export async function inspectTag(input: {
  tagUrl?: string;
  rawXml?: string;
}): Promise<InspectResult> {
  const response = await fetch(apiUrl("/inspect"), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });

  const body = (await response.json()) as InspectResult & {
    error?: string;
    details?: string[];
  };

  if (!response.ok) {
    throw new Error(body.details?.join(" ") || body.error || "Inspection failed.");
  }

  return body;
}
