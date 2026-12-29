import { apiUrl } from "@/lib/api";
import type { AdEventPayload } from "@/lib/ad-events";

export async function postAdEvents(events: AdEventPayload[]): Promise<number> {
  const response = await fetch(apiUrl("/events"), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ events }),
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Event upload failed (${response.status})`);
  }

  const body = (await response.json()) as { inserted: number };
  return body.inserted;
}
