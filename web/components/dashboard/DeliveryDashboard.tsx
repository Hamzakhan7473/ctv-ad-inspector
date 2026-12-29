"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  formatPercent,
  loadDailyTrends,
  loadErrorCodes,
  loadFillRate,
  loadFilterOptions,
  loadImpressionRate,
  loadLatency,
  loadQuartileFunnel,
  type DailyTrendRow,
  type ErrorCodeRow,
  type FillRateRow,
  type FilterOptions,
  type FunnelRow,
  type ImpressionRateRow,
  type LatencyRow,
} from "@/lib/analytics-client";

function average(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function DeliveryDashboard() {
  const [options, setOptions] = useState<FilterOptions | null>(null);
  const [tagId, setTagId] = useState("");
  const [deviceType, setDeviceType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [fillRows, setFillRows] = useState<FillRateRow[]>([]);
  const [impressionRows, setImpressionRows] = useState<ImpressionRateRow[]>([]);
  const [funnelRows, setFunnelRows] = useState<FunnelRow[]>([]);
  const [errorRows, setErrorRows] = useState<ErrorCodeRow[]>([]);
  const [latencyRows, setLatencyRows] = useState<LatencyRow[]>([]);
  const [trendRows, setTrendRows] = useState<DailyTrendRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const filters = useMemo(
    () => ({
      tagId: tagId || undefined,
      deviceType: deviceType || undefined,
      from: from || undefined,
      to: to || undefined,
    }),
    [deviceType, from, tagId, to],
  );

  function updateFilter(setter: (value: string) => void, value: string) {
    setLoading(true);
    setError(null);
    setter(value);
  }

  useEffect(() => {
    let cancelled = false;
    loadFilterOptions()
      .then((next) => {
        if (cancelled) {
          return;
        }
        setOptions(next);
        setFrom(next.from ?? "");
        setTo(next.to ?? "");
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(
            caught instanceof Error
              ? caught.message
              : "Could not load analytics filters.",
          );
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!options) {
      return;
    }
    let cancelled = false;
    Promise.all([
      loadFillRate(filters),
      loadImpressionRate(filters),
      loadQuartileFunnel(filters),
      loadErrorCodes(filters),
      loadLatency(filters),
      loadDailyTrends(filters),
    ])
      .then(([fill, impressions, funnel, errors, latency, trends]) => {
        if (cancelled) {
          return;
        }
        setFillRows(fill);
        setImpressionRows(impressions);
        setFunnelRows(funnel);
        setErrorRows(errors);
        setLatencyRows(latency);
        setTrendRows(trends);
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(
            caught instanceof Error ? caught.message : "Could not load analytics.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [filters, options]);

  const fillChart = fillRows.map((row) => ({
    name: `${row.tagId} / ${row.deviceType}`,
    fillRate: Number((row.fillRate * 100).toFixed(1)),
  }));
  const latencyChart = latencyRows.map((row) => ({
    name: `${row.tagId} / ${row.deviceType}`,
    p50: Math.round(row.latencyP50Ms),
    p95: Math.round(row.latencyP95Ms),
  }));

  return (
    <div className="flex flex-col gap-6">
      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        SYNTHETIC data. These charts use generated playback events, not live advertiser
        traffic.
        {options
          ? ` ${options.syntheticEvents.toLocaleString()} synthetic events loaded.`
          : ""}
      </p>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5">
        <div className="grid gap-3 md:grid-cols-4">
          <label className="flex flex-col gap-1 text-sm">
            Tag
            <select
              value={tagId}
              onChange={(event) => updateFilter(setTagId, event.target.value)}
              className="rounded-lg border border-zinc-300 px-3 py-2"
            >
              <option value="">All tags</option>
              {options?.tags.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Device
            <select
              value={deviceType}
              onChange={(event) => updateFilter(setDeviceType, event.target.value)}
              className="rounded-lg border border-zinc-300 px-3 py-2"
            >
              <option value="">All devices</option>
              {options?.deviceTypes.map((device) => (
                <option key={device} value={device}>
                  {device}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            From
            <input
              type="date"
              value={from}
              onChange={(event) => updateFilter(setFrom, event.target.value)}
              className="rounded-lg border border-zinc-300 px-3 py-2"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            To
            <input
              type="date"
              value={to}
              onChange={(event) => updateFilter(setTo, event.target.value)}
              className="rounded-lg border border-zinc-300 px-3 py-2"
            />
          </label>
        </div>
      </section>

      {error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error} Start Postgres, apply migrations, and run the SYNTHETIC seed script.
        </p>
      ) : null}

      <section className="grid gap-4 md:grid-cols-4">
        <Kpi
          label="Fill rate"
          value={formatPercent(average(fillRows.map((row) => row.fillRate)))}
        />
        <Kpi
          label="Impression rate"
          value={formatPercent(
            average(impressionRows.map((row) => row.impressionRate)),
          )}
        />
        <Kpi
          label="Completion rate"
          value={formatPercent(average(trendRows.map((row) => row.completionRate)))}
        />
        <Kpi
          label="Error rate"
          value={formatPercent(average(trendRows.map((row) => row.errorRate)))}
        />
      </section>

      <ChartCard title="Daily fill and impression rate">
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={trendRows}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="day" />
            <YAxis tickFormatter={(value: number) => `${Math.round(value * 100)}%`} />
            <Tooltip />
            <Legend />
            <Line
              type="monotone"
              dataKey="fillRate"
              name="Fill rate"
              stroke="#18181b"
            />
            <Line
              type="monotone"
              dataKey="impressionRate"
              name="Impression rate"
              stroke="#d97706"
            />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Fill rate by tag and device">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={fillChart}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" hide />
              <YAxis />
              <Tooltip />
              <Bar dataKey="fillRate" name="Fill rate %" fill="#18181b" />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Quartile funnel">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={funnelRows}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="step" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="sessions" name="Sessions" fill="#0369a1" />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Error code distribution">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={errorRows}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="errorCode" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="errors" name="Errors" fill="#b45309" />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Latency p50 / p95 by tag and device">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={latencyChart}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" hide />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="p50" name="p50 ms" fill="#18181b" />
              <Bar dataKey="p95" name="p95 ms" fill="#d97706" />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {loading ? (
        <p className="text-sm text-zinc-500">Loading delivery metrics…</p>
      ) : null}
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4">
      <p className="text-sm text-zinc-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4">
      <h2 className="mb-3 text-sm font-semibold text-zinc-700">{title}</h2>
      {children}
    </section>
  );
}
