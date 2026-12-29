export type Severity = "error" | "warning" | "info";

export type Hop = {
  url: string;
  status: number | null;
  latencyMs: number;
  bytes: number;
  contentType: string | null;
  vastVersion: string | null;
};

export type MediaFile = {
  url: string;
  type: string | null;
  bitrate: number | null;
  width: number | null;
  height: number | null;
  delivery: string | null;
  apiFramework: string | null;
};

export type LinearCreative = {
  id: string | null;
  durationSeconds: number | null;
  durationRaw: string | null;
  mediaFiles: MediaFile[];
  trackingEvents: Record<string, string[]>;
  clickThrough: string | null;
};

export type Ad = {
  id: string | null;
  sequence: number | null;
  source: "inline" | "wrapper";
  adSystem: string | null;
  impressions: string[];
  errorUrls: string[];
  creatives: LinearCreative[];
  wrapperUri: string | null;
  adBreak: {
    timeOffset: string;
    breakId: string | null;
    breakType: string | null;
  } | null;
};

export type Finding = {
  id: string;
  severity: Severity;
  message: string;
  howToFix: string;
  vastErrorCode?: number;
};

export type InspectResult = {
  chain: Hop[];
  ads: Ad[];
  findings: Finding[];
  summary: {
    errors: number;
    warnings: number;
    info: number;
  };
};
