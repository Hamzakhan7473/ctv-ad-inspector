import { apiUrl } from "@/lib/api";

export type AnalyticsFilters = {
  tagId?: string;
  deviceType?: string;
  from?: string;
  to?: string;
};

export type FilterOptions = {
  tags: string[];
  deviceTypes: string[];
  from: string | null;
  to: string | null;
  syntheticEvents: number;
  sourceLabel: string;
};

export type FillRateRow = {
  tagId: string;
  deviceType: string;
  requests: number;
  fills: number;
  fillRate: number;
};

export type ImpressionRateRow = {
  tagId: string;
  deviceType: string;
  requests: number;
  impressions: number;
  impressionRate: number;
};

export type FunnelRow = {
  step: string;
  sessions: number;
};

export type ErrorCodeRow = {
  errorCode: number;
  errors: number;
};

export type LatencyRow = {
  tagId: string;
  deviceType: string;
  latencyP50Ms: number;
  latencyP95Ms: number;
  samples: number;
};

export type DailyTrendRow = {
  day: string;
  requests: number;
  fills: number;
  impressions: number;
  completes: number;
  errors: number;
  fillRate: number;
  impressionRate: number;
  completionRate: number;
  errorRate: number;
};

function queryString(filters: AnalyticsFilters): string {
  const params = new URLSearchParams();
  if (filters.tagId) {
    params.set("tagId", filters.tagId);
  }
  if (filters.deviceType) {
    params.set("deviceType", filters.deviceType);
  }
  if (filters.from) {
    params.set("from", filters.from);
  }
  if (filters.to) {
    params.set("to", filters.to);
  }
  const encoded = params.toString();
  return encoded ? `?${encoded}` : "";
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(apiUrl(path));
  const payload = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(payload.error || "Analytics request failed.");
  }
  return payload;
}

export function loadFilterOptions(): Promise<FilterOptions> {
  return getJson<FilterOptions>("/analytics/filters");
}

export async function loadFillRate(filters: AnalyticsFilters): Promise<FillRateRow[]> {
  const payload = await getJson<{ rows: FillRateRow[] }>(
    `/analytics/fill-rate${queryString(filters)}`,
  );
  return payload.rows;
}

export async function loadImpressionRate(
  filters: AnalyticsFilters,
): Promise<ImpressionRateRow[]> {
  const payload = await getJson<{ rows: ImpressionRateRow[] }>(
    `/analytics/impression-rate${queryString(filters)}`,
  );
  return payload.rows;
}

export async function loadQuartileFunnel(
  filters: AnalyticsFilters,
): Promise<FunnelRow[]> {
  const payload = await getJson<{ rows: FunnelRow[] }>(
    `/analytics/quartile-funnel${queryString(filters)}`,
  );
  return payload.rows;
}

export async function loadErrorCodes(
  filters: AnalyticsFilters,
): Promise<ErrorCodeRow[]> {
  const payload = await getJson<{ rows: ErrorCodeRow[] }>(
    `/analytics/error-codes${queryString(filters)}`,
  );
  return payload.rows;
}

export async function loadLatency(filters: AnalyticsFilters): Promise<LatencyRow[]> {
  const payload = await getJson<{ rows: LatencyRow[] }>(
    `/analytics/latency${queryString(filters)}`,
  );
  return payload.rows;
}

export async function loadDailyTrends(
  filters: AnalyticsFilters,
): Promise<DailyTrendRow[]> {
  const payload = await getJson<{ rows: DailyTrendRow[] }>(
    `/analytics/daily-trends${queryString(filters)}`,
  );
  return payload.rows;
}

export function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}
