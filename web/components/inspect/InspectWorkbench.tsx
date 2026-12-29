"use client";

import { useMemo, useState } from "react";
import { AdsTable } from "@/components/inspect/AdsTable";
import { FindingsList } from "@/components/inspect/FindingsList";
import { WrapperTimeline } from "@/components/inspect/WrapperTimeline";
import { INSPECT_EXAMPLES, type ExampleId } from "@/lib/examples";
import { inspectTag } from "@/lib/inspect-client";
import type { InspectResult } from "@/lib/inspect-types";
import { documentVersion } from "@/lib/media";
import { buildTroubleshootingSummary } from "@/lib/summary";

type Tab = "url" | "xml";

export function InspectWorkbench() {
  const [tab, setTab] = useState<Tab>("url");
  const [tagUrl, setTagUrl] = useState("");
  const [rawXml, setRawXml] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<InspectResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  const vastVersion = useMemo(() => {
    if (!result) {
      return "—";
    }
    return documentVersion(
      result.chain.map((hop) => hop.vastVersion),
      rawXml,
    );
  }, [rawXml, result]);

  async function runInspection(next?: { tagUrl?: string; rawXml?: string }) {
    const payload = next ?? (tab === "url" ? { tagUrl: tagUrl.trim() } : { rawXml });
    if (!payload.tagUrl && !payload.rawXml?.trim()) {
      setError(tab === "url" ? "Enter a tag URL." : "Paste VAST or VMAP XML.");
      return;
    }

    setLoading(true);
    setError(null);
    setCopied(false);
    setCopyError(null);

    try {
      const inspection = await inspectTag(payload);
      setResult(inspection);
    } catch (caught) {
      setResult(null);
      setError(
        caught instanceof Error ? caught.message : "Could not reach the inspector API.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadExample(id: ExampleId) {
    const example = INSPECT_EXAMPLES.find((item) => item.id === id);
    if (!example) {
      return;
    }

    setTab("xml");
    setRawXml(example.rawXml);
    await runInspection({ rawXml: example.rawXml });
  }

  async function copySummary() {
    if (!result) {
      return;
    }

    try {
      await navigator.clipboard.writeText(buildTroubleshootingSummary(result));
      setCopied(true);
      setCopyError(null);
    } catch {
      setCopied(false);
      setCopyError(
        "Could not copy to the clipboard. Select the summary and copy it manually.",
      );
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <section className="rounded-2xl border border-zinc-200 bg-white p-6">
        <div className="flex flex-wrap gap-2">
          {INSPECT_EXAMPLES.map((example) => (
            <button
              key={example.id}
              type="button"
              className="rounded-full border border-zinc-200 px-3 py-1.5 text-sm hover:bg-zinc-50"
              onClick={() => void loadExample(example.id)}
            >
              {example.label}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-zinc-600">
          Examples use saved fixture XML, so the demo does not depend on a live ad
          server.
        </p>

        <div className="mt-6 flex gap-2 border-b border-zinc-200">
          <button
            type="button"
            className={`px-3 py-2 text-sm font-medium ${tab === "url" ? "border-b-2 border-zinc-900" : "text-zinc-500"}`}
            onClick={() => setTab("url")}
          >
            Tag URL
          </button>
          <button
            type="button"
            className={`px-3 py-2 text-sm font-medium ${tab === "xml" ? "border-b-2 border-zinc-900" : "text-zinc-500"}`}
            onClick={() => setTab("xml")}
          >
            Raw XML
          </button>
        </div>

        {tab === "url" ? (
          <label className="mt-4 flex flex-col gap-2 text-sm">
            Tag URL
            <input
              value={tagUrl}
              onChange={(event) => setTagUrl(event.target.value)}
              placeholder="https://example.com/vast.xml"
              className="rounded-lg border border-zinc-300 px-3 py-2"
            />
          </label>
        ) : (
          <label className="mt-4 flex flex-col gap-2 text-sm">
            Raw XML
            <textarea
              value={rawXml}
              onChange={(event) => setRawXml(event.target.value)}
              rows={12}
              className="rounded-lg border border-zinc-300 px-3 py-2 font-mono text-xs"
            />
          </label>
        )}

        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={() => void runInspection()}
            disabled={loading}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {loading ? "Inspecting…" : "Run"}
          </button>
          {loading ? (
            <p className="text-sm text-zinc-600">Fetching and validating the tag.</p>
          ) : null}
        </div>

        {error ? (
          <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        ) : null}
      </section>

      {result ? (
        <>
          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Wrapper chain</h2>
              <button
                type="button"
                onClick={() => void copySummary()}
                className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm"
              >
                {copied ? "Summary copied" : "Copy troubleshooting summary"}
              </button>
            </div>
            {copyError ? <p className="text-sm text-red-700">{copyError}</p> : null}
            <WrapperTimeline hops={result.chain} />
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">Ads</h2>
            <AdsTable ads={result.ads} vastVersion={vastVersion} />
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">Findings</h2>
            <FindingsList findings={result.findings} />
          </section>
        </>
      ) : null}
    </div>
  );
}
