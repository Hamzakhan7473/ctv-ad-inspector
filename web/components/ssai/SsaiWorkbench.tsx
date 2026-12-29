"use client";

import { useState } from "react";
import {
  loadSsaiSamples,
  stitchSsai,
  validateSsai,
  type StitchResult,
  type ValidateResult,
} from "@/lib/ssai-client";
import { highlightPlaylist } from "@/lib/ssai-highlight";

function PlaylistPane({
  title,
  playlist,
  adSegmentUris,
}: {
  title: string;
  playlist: string;
  adSegmentUris?: string[];
}) {
  const lines = highlightPlaylist(playlist, adSegmentUris);

  return (
    <section className="flex min-h-[24rem] flex-col rounded-2xl border border-zinc-200 bg-white p-4">
      <h2 className="text-sm font-semibold text-zinc-700">{title}</h2>
      <pre className="mt-3 flex-1 overflow-auto rounded-xl bg-zinc-950 p-3 font-mono text-xs leading-6 text-zinc-100">
        {lines.map((line, index) => (
          <div
            key={`${line.text}-${index}`}
            className={
              line.kind === "ad"
                ? "bg-amber-400/20 text-amber-100"
                : line.kind === "discontinuity"
                  ? "bg-sky-400/20 text-sky-100"
                  : undefined
            }
          >
            {line.text || " "}
          </div>
        ))}
      </pre>
    </section>
  );
}

export function SsaiWorkbench() {
  const [contentPlaylist, setContentPlaylist] = useState("");
  const [adPlaylist, setAdPlaylist] = useState("");
  const [breakAtSeconds, setBreakAtSeconds] = useState("12");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stitched, setStitched] = useState<StitchResult | null>(null);
  const [validation, setValidation] = useState<ValidateResult | null>(null);

  async function loadSamples() {
    setError(null);
    try {
      const samples = await loadSsaiSamples();
      setContentPlaylist(samples.contentPlaylist);
      setAdPlaylist(samples.adPlaylist);
      setStitched(null);
      setValidation(null);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Could not load sample playlists.",
      );
    }
  }

  async function runStitch() {
    const breakAt = Number(breakAtSeconds);
    if (!contentPlaylist.trim() || !adPlaylist.trim()) {
      setError("Paste a content playlist and an ad playlist.");
      return;
    }
    if (!Number.isFinite(breakAt) || breakAt < 0) {
      setError("Enter a break time in seconds.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const result = await stitchSsai({
        contentPlaylist,
        adPlaylist,
        breakAtSeconds: breakAt,
      });
      const checked = await validateSsai({
        playlist: result.playlist,
        contentPlaylist,
        adPlaylist,
        breakAtSeconds: breakAt,
      });
      setStitched(result);
      setValidation(checked);
    } catch (caught) {
      setStitched(null);
      setValidation(null);
      setError(
        caught instanceof Error ? caught.message : "Could not stitch playlists.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-zinc-200 bg-white p-5">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void loadSamples()}
            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          >
            Load sample playlists
          </button>
          <label className="flex items-center gap-2 text-sm">
            Break at seconds
            <input
              value={breakAtSeconds}
              onChange={(event) => setBreakAtSeconds(event.target.value)}
              className="w-24 rounded-lg border border-zinc-300 px-3 py-2"
            />
          </label>
          <button
            type="button"
            onClick={() => void runStitch()}
            disabled={loading}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {loading ? "Stitching…" : "Stitch and validate"}
          </button>
        </div>
        <p className="mt-3 text-sm leading-6 text-zinc-600">
          SSAI inserts ad segments into the content playlist on the server. The player
          sees one stream. Client-side insertion leaves the content playlist unchanged
          and asks the player to pause for a separate ad call.
        </p>
        {error ? (
          <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        ) : null}
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <label className="flex flex-col gap-2 text-sm">
            Content playlist
            <textarea
              value={contentPlaylist}
              onChange={(event) => setContentPlaylist(event.target.value)}
              rows={12}
              className="rounded-lg border border-zinc-300 px-3 py-2 font-mono text-xs"
            />
          </label>
          <label className="flex flex-col gap-2 text-sm">
            Ad playlist
            <textarea
              value={adPlaylist}
              onChange={(event) => setAdPlaylist(event.target.value)}
              rows={12}
              className="rounded-lg border border-zinc-300 px-3 py-2 font-mono text-xs"
            />
          </label>
        </div>
      </section>

      {stitched ? (
        <>
          <p className="text-sm text-zinc-600">
            Requested break {stitched.breakAtSeconds}s snapped to{" "}
            {stitched.snappedBreakAtSeconds}s. Ad segments are highlighted in amber;
            discontinuity tags are highlighted in blue.
          </p>
          <div className="grid gap-4 lg:grid-cols-2">
            <PlaylistPane title="Before: content playlist" playlist={contentPlaylist} />
            <PlaylistPane
              title="After: stitched playlist"
              playlist={stitched.playlist}
              adSegmentUris={stitched.adSegmentUris}
            />
          </div>
          <section className="rounded-2xl border border-zinc-200 bg-white p-5">
            <h2 className="text-lg font-semibold">Validation</h2>
            {validation && validation.findings.length === 0 ? (
              <p className="mt-2 text-sm text-zinc-600">
                No findings. The stitched playlist keeps discontinuities, target
                duration, and ad length in sync.
              </p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2">
                {validation?.findings.map((finding) => (
                  <li
                    key={`${finding.id}-${finding.message}`}
                    className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm"
                  >
                    <p className="font-medium">{finding.message}</p>
                    <p className="mt-1 text-zinc-600">{finding.howToFix}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
