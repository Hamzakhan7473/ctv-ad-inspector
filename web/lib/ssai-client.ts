import { apiUrl } from "@/lib/api";

export type SsaiFinding = {
  id: string;
  severity: "error" | "warning";
  message: string;
  howToFix: string;
};

export type StitchResult = {
  playlist: string;
  breakAtSeconds: number;
  snappedBreakAtSeconds: number;
  contentDurationSeconds: number;
  adDurationSeconds: number;
  adSegmentUris: string[];
};

export type ValidateResult = {
  findings: SsaiFinding[];
  summary: { errors: number; warnings: number };
};

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(apiUrl(path), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = (await response.json()) as T & { error?: string; details?: string[] };
  if (!response.ok) {
    throw new Error(
      payload.details?.join(" ") || payload.error || "SSAI request failed.",
    );
  }
  return payload;
}

export async function loadSsaiSamples(): Promise<{
  contentPlaylist: string;
  adPlaylist: string;
}> {
  const response = await fetch(apiUrl("/ssai/samples"));
  if (!response.ok) {
    throw new Error("Could not load sample playlists.");
  }
  return (await response.json()) as { contentPlaylist: string; adPlaylist: string };
}

export function stitchSsai(input: {
  contentPlaylist: string;
  adPlaylist: string;
  breakAtSeconds: number;
}): Promise<StitchResult> {
  return postJson<StitchResult>("/ssai/stitch", input);
}

export function validateSsai(input: {
  playlist: string;
  contentPlaylist: string;
  adPlaylist: string;
  breakAtSeconds: number;
}): Promise<ValidateResult> {
  return postJson<ValidateResult>("/ssai/validate", input);
}
