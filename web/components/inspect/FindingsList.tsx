"use client";

import { useState } from "react";
import type { Finding, Severity } from "@/lib/inspect-types";

const GROUPS: Array<{ severity: Severity; label: string }> = [
  { severity: "error", label: "Errors" },
  { severity: "warning", label: "Warnings" },
  { severity: "info", label: "Info" },
];

function severityClass(severity: Severity): string {
  if (severity === "error") {
    return "border-red-200 bg-red-50";
  }
  if (severity === "warning") {
    return "border-amber-200 bg-amber-50";
  }
  return "border-sky-200 bg-sky-50";
}

export function FindingsList({ findings }: { findings: Finding[] }) {
  const [openId, setOpenId] = useState<string | null>(null);

  if (findings.length === 0) {
    return (
      <p className="text-sm text-zinc-600">
        No findings. The tag looks playable on a typical CTV device.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {GROUPS.map((group) => {
        const items = findings.filter((finding) => finding.severity === group.severity);
        if (items.length === 0) {
          return null;
        }

        return (
          <section key={group.severity} className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-zinc-700">
              {group.label} ({items.length})
            </h3>
            {items.map((finding, index) => {
              const key = `${finding.id}-${index}`;
              const open = openId === key;
              return (
                <article
                  key={key}
                  className={`rounded-xl border px-4 py-3 ${severityClass(finding.severity)}`}
                >
                  <button
                    type="button"
                    className="flex w-full items-start justify-between gap-4 text-left"
                    onClick={() => setOpenId(open ? null : key)}
                    aria-expanded={open}
                  >
                    <span>
                      <span className="block text-xs font-medium tracking-wide text-zinc-500 uppercase">
                        {finding.id}
                      </span>
                      <span className="mt-1 block text-sm text-zinc-900">
                        {finding.message}
                      </span>
                    </span>
                    <span className="text-xs text-zinc-500">
                      {open ? "Hide" : "Details"}
                    </span>
                  </button>
                  {open ? (
                    <div className="mt-3 border-t border-black/5 pt-3 text-sm text-zinc-700">
                      <p>{finding.howToFix}</p>
                      {finding.vastErrorCode != null ? (
                        <p className="mt-2 font-medium">
                          VAST error code {finding.vastErrorCode}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </article>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
