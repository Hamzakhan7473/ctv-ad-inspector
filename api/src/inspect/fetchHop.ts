import type { FetchLike, Hop } from "./types.js";

export const DEFAULT_TIMEOUT_MS = 5000;
export const MAX_WRAPPER_DEPTH = 5;

export class FetchHopError extends Error {
  readonly hop: Hop;
  readonly kind: "timeout" | "http" | "network";

  constructor(kind: "timeout" | "http" | "network", message: string, hop: Hop) {
    super(message);
    this.name = "FetchHopError";
    this.kind = kind;
    this.hop = hop;
  }
}

export type FetchedHop = {
  hop: Hop;
  body: string;
};

export async function fetchHop(
  url: string,
  fetchImpl: FetchLike,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<FetchedHop> {
  const started = Date.now();

  try {
    // Native fetch follows HTTP redirects. Each VAST wrapper is a separate hop.
    const response = await fetchImpl(url, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        Accept: "application/xml, text/xml, application/vast+xml, */*",
      },
    });

    const buffer = Buffer.from(await response.arrayBuffer());
    const hop: Hop = {
      url,
      status: response.status,
      latencyMs: Date.now() - started,
      bytes: buffer.byteLength,
      contentType: response.headers.get("content-type"),
      vastVersion: null,
    };

    if (!response.ok) {
      throw new FetchHopError(
        "http",
        `The ad tag returned HTTP ${response.status}.`,
        hop,
      );
    }

    return { hop, body: buffer.toString("utf8") };
  } catch (error) {
    if (error instanceof FetchHopError) {
      throw error;
    }

    const latencyMs = Date.now() - started;
    const hop: Hop = {
      url,
      status: null,
      latencyMs,
      bytes: 0,
      contentType: null,
      vastVersion: null,
    };

    if (isTimeoutError(error)) {
      throw new FetchHopError(
        "timeout",
        `The ad tag did not respond within ${timeoutMs} ms.`,
        hop,
      );
    }

    const message = error instanceof Error ? error.message : "Network request failed.";
    throw new FetchHopError("network", message, hop);
  }
}

function isTimeoutError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  const name = "name" in error ? String(error.name) : "";
  return name === "TimeoutError" || name === "AbortError";
}
