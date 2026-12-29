import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { FetchLike } from "../src/inspect/types.js";

const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), "fixtures");

export function loadFixture(name: string): string {
  return readFileSync(join(fixturesDir, name), "utf8");
}

export function findingIds(findings: { id: string }[]): string[] {
  return findings.map((finding) => finding.id);
}

type MockResponse = {
  status?: number;
  body?: string;
  contentType?: string;
  hang?: boolean;
};

export function createMockFetch(routes: Record<string, MockResponse>): FetchLike {
  return async (input, init) => {
    const url = String(input);
    const route = routes[url];
    if (!route) {
      return new Response("not found", { status: 404 });
    }

    if (route.hang) {
      await new Promise((_, reject) => {
        const signal = init?.signal;
        if (!signal) {
          return;
        }
        if (signal.aborted) {
          reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
          return;
        }
        signal.addEventListener("abort", () => {
          reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
        });
      });
    }

    return new Response(route.body ?? "", {
      status: route.status ?? 200,
      headers: {
        "content-type": route.contentType ?? "application/xml",
      },
    });
  };
}
