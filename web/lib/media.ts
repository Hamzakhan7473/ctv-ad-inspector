import type { Ad, MediaFile } from "./inspect-types";

const CTV_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "application/x-mpegurl",
  "application/vnd.apple.mpegurl",
]);

function isCtvFile(file: MediaFile): boolean {
  const type = file.type?.toLowerCase() ?? "";
  const framework = file.apiFramework?.toLowerCase() ?? "";
  return Boolean(file.url) && framework !== "vpaid" && CTV_TYPES.has(type);
}

function score(file: MediaFile): number {
  const pixels = (file.width ?? 0) * (file.height ?? 0);
  return pixels * 10000 + (file.bitrate ?? 0);
}

export function mediaFileCount(ad: Ad): number {
  return ad.creatives.reduce(
    (total, creative) => total + creative.mediaFiles.length,
    0,
  );
}

export function adDurationLabel(ad: Ad): string {
  const seconds = ad.creatives.find(
    (creative) => creative.durationSeconds != null,
  )?.durationSeconds;
  if (seconds == null) {
    return ad.creatives[0]?.durationRaw ?? "—";
  }

  return `${seconds}s`;
}

export function bestCtvMediaFile(ad: Ad): string {
  const files = ad.creatives
    .flatMap((creative) => creative.mediaFiles)
    .filter(isCtvFile);
  if (files.length === 0) {
    return "None";
  }

  const best = [...files].sort((left, right) => score(right) - score(left))[0];
  const size = best.width && best.height ? ` ${best.width}x${best.height}` : "";
  return `${best.type ?? "unknown"}${size}`;
}

export function documentVersion(
  chainVersions: Array<string | null>,
  rawXml: string,
): string {
  const hopVersion = [...chainVersions].reverse().find((version) => version);
  if (hopVersion) {
    return hopVersion;
  }

  const match = rawXml.match(
    /<(?:[\w]+:)?(?:VAST|VMAP)\b[^>]*\bversion=["']([^"']+)["']/i,
  );
  return match?.[1] ?? "—";
}
