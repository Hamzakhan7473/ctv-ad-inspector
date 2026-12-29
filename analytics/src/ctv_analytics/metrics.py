"""Delivery metrics computed from session and event tables.

Fill rate: share of requests that returned a playable ad (AD_LOADED).
Impression rate: share of requests that recorded an IMPRESSION pixel.
Quartiles mark 25%, 50%, and 75% of the linear creative.
"""

from __future__ import annotations

import pandas as pd

FUNNEL_STEPS = (
    "IMPRESSION",
    "STARTED",
    "FIRST_QUARTILE",
    "MIDPOINT",
    "THIRD_QUARTILE",
    "COMPLETE",
)


def _session_flags(sessions: pd.DataFrame, events: pd.DataFrame) -> pd.DataFrame:
    flags = sessions.copy()
    if events.empty:
        for column in ("loaded", "impressed", "completed", "skipped", "errored"):
            flags[column] = False
        return flags

    pivot = (
        events.assign(present=True)
        .pivot_table(
            index="session_id",
            columns="event_type",
            values="present",
            aggfunc="any",
            fill_value=False,
        )
        .reset_index()
    )
    merged = flags.merge(pivot, left_on="id", right_on="session_id", how="left")
    merged["loaded"] = _event_flag(merged, "AD_LOADED")
    merged["impressed"] = _event_flag(merged, "IMPRESSION")
    merged["completed"] = _event_flag(merged, "COMPLETE")
    merged["skipped"] = _event_flag(merged, "SKIPPED")
    merged["errored"] = _event_flag(merged, "AD_ERROR")
    return merged


def _event_flag(frame: pd.DataFrame, column: str) -> pd.Series:
    if column not in frame.columns:
        return pd.Series(False, index=frame.index)
    return frame[column].fillna(False).astype(bool)


def fill_rate(sessions: pd.DataFrame, events: pd.DataFrame) -> pd.DataFrame:
    flags = _session_flags(sessions, events)
    grouped = flags.groupby(["tag_id", "device_type"], as_index=False).agg(
        requests=("id", "count"),
        fills=("loaded", "sum"),
    )
    grouped["fill_rate"] = grouped["fills"] / grouped["requests"]
    return grouped


def impression_rate(sessions: pd.DataFrame, events: pd.DataFrame) -> pd.DataFrame:
    flags = _session_flags(sessions, events)
    grouped = flags.groupby(["tag_id", "device_type"], as_index=False).agg(
        requests=("id", "count"),
        impressions=("impressed", "sum"),
    )
    grouped["impression_rate"] = grouped["impressions"] / grouped["requests"]
    return grouped


def quartile_funnel(events: pd.DataFrame) -> pd.DataFrame:
    rows: list[dict[str, object]] = []
    if events.empty:
        return pd.DataFrame(columns=["tag_id", "device_type", "step", "sessions"])

    for (tag_id, device_type), group in events.groupby(["tag_id", "device_type"]):
        for step in FUNNEL_STEPS:
            rows.append(
                {
                    "tag_id": tag_id,
                    "device_type": device_type,
                    "step": step,
                    "sessions": int(
                        group.loc[group["event_type"] == step, "session_id"].nunique()
                    ),
                }
            )
    return pd.DataFrame(rows)


def error_code_distribution(events: pd.DataFrame) -> pd.DataFrame:
    errors = events[events["event_type"] == "AD_ERROR"].copy()
    if errors.empty:
        return pd.DataFrame(columns=["tag_id", "device_type", "error_code", "errors"])
    grouped = (
        errors.groupby(["tag_id", "device_type", "error_code"], as_index=False)
        .size()
        .rename(columns={"size": "errors"})
    )
    return grouped


def latency_percentiles(sessions: pd.DataFrame) -> pd.DataFrame:
    usable = sessions.dropna(subset=["latency_ms"])
    if usable.empty:
        return pd.DataFrame(
            columns=["tag_id", "device_type", "latency_p50_ms", "latency_p95_ms"]
        )
    grouped = usable.groupby(["tag_id", "device_type"])["latency_ms"]
    result = grouped.quantile([0.5, 0.95]).unstack()
    result = result.rename(columns={0.5: "latency_p50_ms", 0.95: "latency_p95_ms"})
    return result.reset_index()


def daily_trends(sessions: pd.DataFrame, events: pd.DataFrame) -> pd.DataFrame:
    flags = _session_flags(sessions, events)
    flags["day"] = pd.to_datetime(flags["created_at"], utc=True).dt.date
    grouped = flags.groupby("day", as_index=False).agg(
        requests=("id", "count"),
        fills=("loaded", "sum"),
        impressions=("impressed", "sum"),
        completes=("completed", "sum"),
        errors=("errored", "sum"),
    )
    grouped["fill_rate"] = grouped["fills"] / grouped["requests"]
    grouped["impression_rate"] = grouped["impressions"] / grouped["requests"]
    grouped["completion_rate"] = grouped["completes"] / grouped["requests"]
    grouped["error_rate"] = grouped["errors"] / grouped["requests"]
    return grouped


def completion_rate_by_device(
    sessions: pd.DataFrame, events: pd.DataFrame
) -> pd.DataFrame:
    flags = _session_flags(sessions, events)
    impressed = flags[flags["impressed"]]
    grouped = impressed.groupby("device_type", as_index=False).agg(
        impressions=("id", "count"),
        completes=("completed", "sum"),
    )
    grouped["completion_rate"] = grouped["completes"] / grouped["impressions"]
    return grouped
