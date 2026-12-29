export type HlsSegment = {
  duration: number;
  uri: string;
  discontinuityBefore: boolean;
};

export type HlsPlaylist = {
  targetDuration: number | null;
  mediaSequence: number | null;
  version: number | null;
  segments: HlsSegment[];
  ended: boolean;
};

function parseNumber(value: string | undefined): number | null {
  if (value == null || value.trim() === "") {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function parseMediaPlaylist(playlist: string): HlsPlaylist {
  const lines = playlist
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines[0] !== "#EXTM3U") {
    throw new Error("Playlist must start with #EXTM3U.");
  }

  const parsed: HlsPlaylist = {
    targetDuration: null,
    mediaSequence: null,
    version: null,
    segments: [],
    ended: false,
  };

  let pendingDuration: number | null = null;
  let discontinuityBefore = false;

  for (const line of lines.slice(1)) {
    if (line === "#EXT-X-DISCONTINUITY") {
      discontinuityBefore = true;
      continue;
    }
    if (line === "#EXT-X-ENDLIST") {
      parsed.ended = true;
      continue;
    }
    if (line.startsWith("#EXT-X-TARGETDURATION:")) {
      parsed.targetDuration = parseNumber(line.split(":")[1]);
      continue;
    }
    if (line.startsWith("#EXT-X-MEDIA-SEQUENCE:")) {
      parsed.mediaSequence = parseNumber(line.split(":")[1]);
      continue;
    }
    if (line.startsWith("#EXT-X-VERSION:")) {
      parsed.version = parseNumber(line.split(":")[1]);
      continue;
    }
    if (line.startsWith("#EXTINF:")) {
      const durationPart = line.slice("#EXTINF:".length).split(",")[0];
      pendingDuration = parseNumber(durationPart);
      continue;
    }
    if (line.startsWith("#")) {
      continue;
    }
    if (pendingDuration == null) {
      throw new Error(`Segment ${line} is missing an #EXTINF duration.`);
    }
    parsed.segments.push({
      duration: pendingDuration,
      uri: line,
      discontinuityBefore,
    });
    pendingDuration = null;
    discontinuityBefore = false;
  }

  if (parsed.segments.length === 0) {
    throw new Error("Playlist has no media segments.");
  }

  return parsed;
}

export function playlistDuration(playlist: HlsPlaylist): number {
  return playlist.segments.reduce((total, segment) => total + segment.duration, 0);
}

export function segmentBoundaries(playlist: HlsPlaylist): number[] {
  const boundaries = [0];
  let elapsed = 0;
  for (const segment of playlist.segments) {
    elapsed += segment.duration;
    boundaries.push(elapsed);
  }
  return boundaries;
}

export function nearestBoundary(boundaries: number[], breakAtSeconds: number): number {
  return boundaries.reduce((best, boundary) => {
    const bestDistance = Math.abs(best - breakAtSeconds);
    const distance = Math.abs(boundary - breakAtSeconds);
    if (distance < bestDistance) {
      return boundary;
    }
    if (distance === bestDistance) {
      return Math.max(best, boundary);
    }
    return best;
  });
}

export function isOnBoundary(boundaries: number[], breakAtSeconds: number): boolean {
  return boundaries.some((boundary) => Math.abs(boundary - breakAtSeconds) < 0.001);
}
