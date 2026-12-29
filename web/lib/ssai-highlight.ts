export type PlaylistLine = {
  text: string;
  kind: "tag" | "ad" | "content" | "discontinuity";
};

export function highlightPlaylist(
  playlist: string,
  adSegmentUris: string[] = [],
): PlaylistLine[] {
  const adUris = new Set(adSegmentUris);
  let inAdBreak = false;

  return playlist
    .split(/\r?\n/)
    .filter((line, index, lines) => !(line === "" && index === lines.length - 1))
    .map((text) => {
      if (text === "#EXT-X-DISCONTINUITY") {
        inAdBreak = !inAdBreak;
        return { text, kind: "discontinuity" as const };
      }
      if (text.startsWith("#")) {
        return { text, kind: "tag" as const };
      }
      if (adUris.has(text) || inAdBreak) {
        return { text, kind: "ad" as const };
      }
      return { text, kind: "content" as const };
    });
}
