/**
 * VAST durations use HH:MM:SS or HH:MM:SS.mmm.
 * Players need a real length to know when quartiles fire and when the ad ends.
 */
export function parseDurationSeconds(raw: string | null | undefined): number | null {
  if (!raw) {
    return null;
  }

  const match = raw.trim().match(/^(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?$/);
  if (!match) {
    return null;
  }

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  if (minutes > 59 || seconds > 59) {
    return null;
  }

  const millis = match[4] ? Number(match[4].padEnd(3, "0")) : 0;
  return hours * 3600 + minutes * 60 + seconds + millis / 1000;
}
