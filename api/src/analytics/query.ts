import type { Queryable } from "../db.js";

export type AnalyticsFilters = {
  tagId?: string;
  deviceType?: string;
  from?: string;
  to?: string;
};

type CountRow = {
  tag_id: string;
  device_type: string;
  day: string | Date;
  requests?: number | string;
  fills?: number | string;
  impressions?: number | string;
  impression?: number | string;
  started?: number | string;
  first_quartile?: number | string;
  midpoint?: number | string;
  third_quartile?: number | string;
  complete?: number | string;
  completes?: number | string;
  errors?: number | string;
  error_code?: number | string | null;
  latency_p50_ms?: number | string | null;
  latency_p95_ms?: number | string | null;
  samples?: number | string;
};

function asNumber(value: number | string | null | undefined): number {
  if (value == null) {
    return 0;
  }
  return typeof value === "number" ? value : Number(value);
}

function asDay(value: string | Date): string {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return String(value).slice(0, 10);
}

function rate(numerator: number, denominator: number): number {
  return denominator === 0 ? 0 : numerator / denominator;
}

function whereClause(filters: AnalyticsFilters): {
  sql: string;
  params: unknown[];
} {
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (filters.tagId) {
    params.push(filters.tagId);
    clauses.push(`tag_id = $${params.length}`);
  }
  if (filters.deviceType) {
    params.push(filters.deviceType);
    clauses.push(`device_type = $${params.length}`);
  }
  if (filters.from) {
    params.push(filters.from);
    clauses.push(`day >= $${params.length}`);
  }
  if (filters.to) {
    params.push(filters.to);
    clauses.push(`day <= $${params.length}`);
  }

  return {
    sql: clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "",
    params,
  };
}

async function readView(
  db: Queryable,
  view: string,
  filters: AnalyticsFilters,
): Promise<CountRow[]> {
  const where = whereClause(filters);
  const result = await db.query<CountRow>(
    `SELECT * FROM ${view} ${where.sql}`,
    where.params,
  );
  return result.rows;
}

export async function queryFillRate(db: Queryable, filters: AnalyticsFilters) {
  const rows = await readView(db, "fill_rate", filters);
  const grouped = new Map<
    string,
    { tagId: string; deviceType: string; requests: number; fills: number }
  >();

  for (const row of rows) {
    const key = `${row.tag_id}|${row.device_type}`;
    const current = grouped.get(key) ?? {
      tagId: row.tag_id,
      deviceType: row.device_type,
      requests: 0,
      fills: 0,
    };
    current.requests += asNumber(row.requests);
    current.fills += asNumber(row.fills);
    grouped.set(key, current);
  }

  return [...grouped.values()].map((row) => ({
    ...row,
    fillRate: rate(row.fills, row.requests),
  }));
}

export async function queryImpressionRate(db: Queryable, filters: AnalyticsFilters) {
  const rows = await readView(db, "impression_rate", filters);
  const grouped = new Map<
    string,
    { tagId: string; deviceType: string; requests: number; impressions: number }
  >();

  for (const row of rows) {
    const key = `${row.tag_id}|${row.device_type}`;
    const current = grouped.get(key) ?? {
      tagId: row.tag_id,
      deviceType: row.device_type,
      requests: 0,
      impressions: 0,
    };
    current.requests += asNumber(row.requests);
    current.impressions += asNumber(row.impressions);
    grouped.set(key, current);
  }

  return [...grouped.values()].map((row) => ({
    ...row,
    impressionRate: rate(row.impressions, row.requests),
  }));
}

export async function queryQuartileFunnel(db: Queryable, filters: AnalyticsFilters) {
  const rows = await readView(db, "quartile_funnel", filters);
  const totals = {
    impression: 0,
    started: 0,
    firstQuartile: 0,
    midpoint: 0,
    thirdQuartile: 0,
    complete: 0,
  };

  for (const row of rows) {
    totals.impression += asNumber(row.impression);
    totals.started += asNumber(row.started);
    totals.firstQuartile += asNumber(row.first_quartile);
    totals.midpoint += asNumber(row.midpoint);
    totals.thirdQuartile += asNumber(row.third_quartile);
    totals.complete += asNumber(row.complete);
  }

  return [
    { step: "IMPRESSION", sessions: totals.impression },
    { step: "STARTED", sessions: totals.started },
    { step: "FIRST_QUARTILE", sessions: totals.firstQuartile },
    { step: "MIDPOINT", sessions: totals.midpoint },
    { step: "THIRD_QUARTILE", sessions: totals.thirdQuartile },
    { step: "COMPLETE", sessions: totals.complete },
  ];
}

export async function queryErrorCodes(db: Queryable, filters: AnalyticsFilters) {
  const rows = await readView(db, "error_code_distribution", filters);
  const grouped = new Map<number, number>();

  for (const row of rows) {
    const code = asNumber(row.error_code);
    grouped.set(code, (grouped.get(code) ?? 0) + asNumber(row.errors));
  }

  return [...grouped.entries()]
    .map(([errorCode, errors]) => ({ errorCode, errors }))
    .sort((left, right) => right.errors - left.errors);
}

export async function queryLatency(db: Queryable, filters: AnalyticsFilters) {
  const rows = await readView(db, "latency_p50_p95", filters);
  const grouped = new Map<
    string,
    {
      tagId: string;
      deviceType: string;
      weightedP50: number;
      weightedP95: number;
      samples: number;
    }
  >();

  for (const row of rows) {
    const key = `${row.tag_id}|${row.device_type}`;
    const samples = asNumber(row.samples);
    const current = grouped.get(key) ?? {
      tagId: row.tag_id,
      deviceType: row.device_type,
      weightedP50: 0,
      weightedP95: 0,
      samples: 0,
    };
    current.weightedP50 += asNumber(row.latency_p50_ms) * samples;
    current.weightedP95 += asNumber(row.latency_p95_ms) * samples;
    current.samples += samples;
    grouped.set(key, current);
  }

  return [...grouped.values()].map((row) => ({
    tagId: row.tagId,
    deviceType: row.deviceType,
    latencyP50Ms: rate(row.weightedP50, row.samples),
    latencyP95Ms: rate(row.weightedP95, row.samples),
    samples: row.samples,
  }));
}

export async function queryDailyTrends(db: Queryable, filters: AnalyticsFilters) {
  const rows = await readView(db, "daily_trends", filters);
  const grouped = new Map<
    string,
    {
      day: string;
      requests: number;
      fills: number;
      impressions: number;
      completes: number;
      errors: number;
    }
  >();

  for (const row of rows) {
    const day = asDay(row.day);
    const current = grouped.get(day) ?? {
      day,
      requests: 0,
      fills: 0,
      impressions: 0,
      completes: 0,
      errors: 0,
    };
    current.requests += asNumber(row.requests);
    current.fills += asNumber(row.fills);
    current.impressions += asNumber(row.impressions);
    current.completes += asNumber(row.completes);
    current.errors += asNumber(row.errors);
    grouped.set(day, current);
  }

  return [...grouped.values()]
    .sort((left, right) => left.day.localeCompare(right.day))
    .map((row) => ({
      ...row,
      fillRate: rate(row.fills, row.requests),
      impressionRate: rate(row.impressions, row.requests),
      completionRate: rate(row.completes, row.requests),
      errorRate: rate(row.errors, row.requests),
    }));
}

export async function queryFilterOptions(db: Queryable) {
  const tags = await db.query<{ tag_id: string }>(
    "SELECT DISTINCT tag_id FROM sessions ORDER BY tag_id",
  );
  const devices = await db.query<{ device_type: string }>(
    "SELECT DISTINCT device_type FROM sessions ORDER BY device_type",
  );
  const range = await db.query<{ min_day: string | Date; max_day: string | Date }>(
    "SELECT MIN(CAST(created_at AS date)) AS min_day, MAX(CAST(created_at AS date)) AS max_day FROM sessions",
  );
  const synthetic = await db.query<{ count: string | number }>(
    "SELECT COUNT(*) AS count FROM ad_events WHERE source = 'SYNTHETIC'",
  );

  return {
    tags: tags.rows.map((row) => row.tag_id),
    deviceTypes: devices.rows.map((row) => row.device_type),
    from: range.rows[0]?.min_day ? asDay(range.rows[0].min_day) : null,
    to: range.rows[0]?.max_day ? asDay(range.rows[0].max_day) : null,
    syntheticEvents: asNumber(synthetic.rows[0]?.count),
    sourceLabel: "SYNTHETIC",
  };
}
