export const TRACKED_AD_EVENTS = [
  "AD_LOADED",
  "IMPRESSION",
  "STARTED",
  "FIRST_QUARTILE",
  "MIDPOINT",
  "THIRD_QUARTILE",
  "COMPLETE",
  "SKIPPED",
  "AD_ERROR",
] as const;

export type TrackedAdEvent = (typeof TRACKED_AD_EVENTS)[number];

export type AdEventPayload = {
  sessionId: string;
  tagId: string;
  deviceType: "ctv" | "mobile" | "desktop";
  eventType: TrackedAdEvent;
  errorCode?: number | null;
  errorMessage?: string | null;
  ts: string;
};

export type LiveAdEvent = AdEventPayload & {
  id: string;
};

const IMA_EVENT_MAP: Record<string, TrackedAdEvent> = {
  loaded: "AD_LOADED",
  impression: "IMPRESSION",
  start: "STARTED",
  firstQuartile: "FIRST_QUARTILE",
  midpoint: "MIDPOINT",
  thirdQuartile: "THIRD_QUARTILE",
  complete: "COMPLETE",
  skip: "SKIPPED",
  adError: "AD_ERROR",
};

export function mapSdkEventType(sdkType: string): TrackedAdEvent | null {
  return IMA_EVENT_MAP[sdkType] ?? null;
}

export function isTrackedAdEvent(value: string): value is TrackedAdEvent {
  return (TRACKED_AD_EVENTS as readonly string[]).includes(value);
}
