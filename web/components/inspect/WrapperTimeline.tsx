"use client";

import { useState } from "react";
import type { Hop } from "@/lib/inspect-types";

function statusTone(status: number | null): string {
  if (status == null) {
    return "bg-zinc-200 text-zinc-700";
  }
  if (status >= 200 && status < 300) {
    return "bg-emerald-100 text-emerald-800";
  }
  if (status >= 400) {
    return "bg-red-100 text-red-800";
  }
  return "bg-amber-100 text-amber-800";
}

function truncateUrl(url: string, max = 64): string {
  if (url.length <= max) {
    return url;
  }
  return `${url.slice(0, max - 1)}…`;
}

export function WrapperTimeline({ hops }: { hops: Hop[] }) {
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  async function copyUrl(url: string) {
    await navigator.clipboard.writeText(url);
    setCopiedUrl(url);
  }

  if (hops.length === 0) {
    return (
      <p className="text-sm text-zinc-600">
        No network hops. Raw XML was inspected without fetching a tag URL.
      </p>
    );
  }

  return (
    <ol className="flex flex-col gap-3">
      {hops.map((hop, index) => (
        <li
          key={`${hop.url}-${index}`}
          className="rounded-xl border border-zinc-200 bg-white px-4 py-3"
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-zinc-500">Hop {index + 1}</span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusTone(hop.status)}`}
            >
              {hop.status ?? "No response"}
            </span>
            <span className="text-sm text-zinc-600">{hop.latencyMs} ms</span>
            {hop.vastVersion ? (
              <span className="text-sm text-zinc-600">VAST {hop.vastVersion}</span>
            ) : null}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <code className="truncate font-mono text-sm text-zinc-800" title={hop.url}>
              {truncateUrl(hop.url)}
            </code>
            <button
              type="button"
              className="shrink-0 text-xs font-medium text-zinc-600 underline"
              onClick={() => void copyUrl(hop.url)}
            >
              {copiedUrl === hop.url ? "Copied" : "Copy URL"}
            </button>
          </div>
        </li>
      ))}
    </ol>
  );
}
