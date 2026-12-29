import {
  nearestBoundary,
  parseMediaPlaylist,
  playlistDuration,
  segmentBoundaries,
  type HlsSegment,
} from "./parse.js";

export type StitchRequest = {
  contentPlaylist: string;
  adPlaylist: string;
  breakAtSeconds: number;
};

export type StitchResult = {
  playlist: string;
  breakAtSeconds: number;
  snappedBreakAtSeconds: number;
  contentDurationSeconds: number;
  adDurationSeconds: number;
  adSegmentUris: string[];
};

type RenderSegment = HlsSegment & { discontinuityBefore: boolean };

function formatDuration(duration: number): string {
  return duration.toFixed(3);
}

function findInsertIndex(
  segments: HlsSegment[],
  snappedBreakAtSeconds: number,
): number {
  let elapsed = 0;
  if (snappedBreakAtSeconds <= 0) {
    return 0;
  }

  for (let index = 0; index < segments.length; index += 1) {
    elapsed += segments[index]?.duration ?? 0;
    if (Math.abs(elapsed - snappedBreakAtSeconds) < 0.001) {
      return index + 1;
    }
  }

  return segments.length;
}

function renderPlaylist(
  targetDuration: number,
  mediaSequence: number,
  version: number,
  segments: RenderSegment[],
  trailingDiscontinuity: boolean,
): string {
  const lines = [
    "#EXTM3U",
    `#EXT-X-VERSION:${version}`,
    `#EXT-X-TARGETDURATION:${targetDuration}`,
    `#EXT-X-MEDIA-SEQUENCE:${mediaSequence}`,
  ];

  for (const segment of segments) {
    if (segment.discontinuityBefore) {
      lines.push("#EXT-X-DISCONTINUITY");
    }
    lines.push(`#EXTINF:${formatDuration(segment.duration)},`);
    lines.push(segment.uri);
  }

  if (trailingDiscontinuity) {
    lines.push("#EXT-X-DISCONTINUITY");
  }
  lines.push("#EXT-X-ENDLIST");
  return `${lines.join("\n")}\n`;
}

export function stitchPlaylists(input: StitchRequest): StitchResult {
  const content = parseMediaPlaylist(input.contentPlaylist);
  const ads = parseMediaPlaylist(input.adPlaylist);
  const snappedBreakAtSeconds = nearestBoundary(
    segmentBoundaries(content),
    input.breakAtSeconds,
  );
  const insertIndex = findInsertIndex(content.segments, snappedBreakAtSeconds);
  const stitchedSegments: RenderSegment[] = [];

  content.segments.forEach((segment, index) => {
    if (index === insertIndex) {
      ads.segments.forEach((adSegment, adIndex) => {
        stitchedSegments.push({
          ...adSegment,
          discontinuityBefore: adIndex === 0,
        });
      });
    }

    stitchedSegments.push({
      ...segment,
      discontinuityBefore: index === insertIndex,
    });
  });

  const postRoll = insertIndex === content.segments.length;
  if (postRoll) {
    ads.segments.forEach((adSegment, adIndex) => {
      stitchedSegments.push({
        ...adSegment,
        discontinuityBefore: adIndex === 0,
      });
    });
  }

  const longestSegment = Math.max(
    ...content.segments.map((segment) => segment.duration),
    ...ads.segments.map((segment) => segment.duration),
  );

  return {
    playlist: renderPlaylist(
      Math.max(
        content.targetDuration ?? 0,
        ads.targetDuration ?? 0,
        Math.ceil(longestSegment),
      ),
      content.mediaSequence ?? 0,
      Math.max(content.version ?? 3, ads.version ?? 3),
      stitchedSegments,
      postRoll,
    ),
    breakAtSeconds: input.breakAtSeconds,
    snappedBreakAtSeconds,
    contentDurationSeconds: playlistDuration(content),
    adDurationSeconds: playlistDuration(ads),
    adSegmentUris: ads.segments.map((segment) => segment.uri),
  };
}
