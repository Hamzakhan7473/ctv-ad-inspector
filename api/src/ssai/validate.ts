import {
  isOnBoundary,
  parseMediaPlaylist,
  playlistDuration,
  segmentBoundaries,
} from "./parse.js";

export type SsaiFinding = {
  id: string;
  severity: "error" | "warning";
  message: string;
  howToFix: string;
};

export type ValidateRequest = {
  playlist: string;
  contentPlaylist?: string;
  adPlaylist?: string;
  breakAtSeconds?: number;
};

export type ValidateResult = {
  findings: SsaiFinding[];
  summary: {
    errors: number;
    warnings: number;
  };
};

function finding(
  id: string,
  message: string,
  howToFix: string,
  severity: SsaiFinding["severity"] = "error",
): SsaiFinding {
  return { id, severity, message, howToFix };
}

function adRuns(
  segments: { uri: string; discontinuityBefore: boolean }[],
  adUris: Set<string>,
) {
  const runs: Array<{ start: number; end: number }> = [];
  let start: number | null = null;

  segments.forEach((segment, index) => {
    const isAd = adUris.has(segment.uri);
    if (isAd && start == null) {
      start = index;
    }
    if (!isAd && start != null) {
      runs.push({ start, end: index - 1 });
      start = null;
    }
  });

  if (start != null) {
    runs.push({ start, end: segments.length - 1 });
  }

  return runs;
}

export function validateStitchedPlaylist(input: ValidateRequest): ValidateResult {
  const findings: SsaiFinding[] = [];
  const playlist = parseMediaPlaylist(input.playlist);
  const adPlaylist = input.adPlaylist ? parseMediaPlaylist(input.adPlaylist) : null;
  const contentPlaylist = input.contentPlaylist
    ? parseMediaPlaylist(input.contentPlaylist)
    : null;

  if (playlist.targetDuration == null) {
    findings.push(
      finding(
        "missing-target-duration",
        "The stitched playlist is missing #EXT-X-TARGETDURATION.",
        "Add #EXT-X-TARGETDURATION with a value at least as large as the longest segment.",
      ),
    );
  } else {
    for (const segment of playlist.segments) {
      if (segment.duration > playlist.targetDuration) {
        findings.push(
          finding(
            "segment-exceeds-target-duration",
            `Segment ${segment.uri} is ${segment.duration}s, which exceeds TARGETDURATION ${playlist.targetDuration}.`,
            "Raise #EXT-X-TARGETDURATION or split the long segment.",
          ),
        );
      }
    }
  }

  const adUris = new Set(
    adPlaylist
      ? adPlaylist.segments.map((segment) => segment.uri)
      : playlist.segments
          .filter((segment) => /(^|\/)ad[^/]*\.ts$/i.test(segment.uri))
          .map((segment) => segment.uri),
  );

  if (adUris.size > 0) {
    const runs = adRuns(playlist.segments, adUris);
    if (runs.length === 0) {
      findings.push(
        finding(
          "missing-ad-segments",
          "No ad segments from the ad playlist appear in the stitched playlist.",
          "Insert the ad pod segments into the content playlist.",
        ),
      );
    }

    for (const run of runs) {
      const first = playlist.segments[run.start];
      const last = playlist.segments[run.end];
      const next = playlist.segments[run.end + 1];
      const missingBefore = !first?.discontinuityBefore;
      const missingAfter =
        run.end === playlist.segments.length - 1
          ? !/#EXT-X-DISCONTINUITY\s*\n#EXT-X-ENDLIST/.test(input.playlist)
          : !next?.discontinuityBefore;

      if (missingBefore || missingAfter) {
        findings.push(
          finding(
            "missing-discontinuity",
            `Ad segments ${first?.uri} through ${last?.uri} are missing a surrounding #EXT-X-DISCONTINUITY tag.`,
            "Wrap the ad pod with #EXT-X-DISCONTINUITY before the first ad segment and after the last ad segment.",
          ),
        );
      }
    }
  }

  if (contentPlaylist && input.breakAtSeconds != null) {
    const boundaries = segmentBoundaries(contentPlaylist);
    if (!isOnBoundary(boundaries, input.breakAtSeconds)) {
      findings.push(
        finding(
          "break-not-on-boundary",
          `Break at ${input.breakAtSeconds}s is not on a content segment boundary.`,
          "Move the break to the nearest segment start or end before stitching.",
          "warning",
        ),
      );
    }
  }

  if (adPlaylist) {
    const expected = playlistDuration(adPlaylist);
    const actual = playlist.segments
      .filter((segment) => adUris.has(segment.uri))
      .reduce((total, segment) => total + segment.duration, 0);
    if (Math.abs(expected - actual) > 0.001) {
      findings.push(
        finding(
          "ad-duration-mismatch",
          `Stitched ad duration is ${actual}s, but the ad playlist totals ${expected}s.`,
          "Insert every ad segment once and keep the original #EXTINF durations.",
        ),
      );
    }
  }

  return {
    findings,
    summary: {
      errors: findings.filter((item) => item.severity === "error").length,
      warnings: findings.filter((item) => item.severity === "warning").length,
    },
  };
}
