import pandas as pd

from ctv_analytics.load import events_from_records, sessions_from_records
from ctv_analytics.metrics import (
    daily_trends,
    error_code_distribution,
    fill_rate,
    impression_rate,
    latency_percentiles,
    quartile_funnel,
)


def _sample_frames() -> tuple[pd.DataFrame, pd.DataFrame]:
    sessions = sessions_from_records(
        [
            {
                "id": "s1",
                "device_type": "ctv",
                "tag_id": "single-preroll",
                "created_at": "2026-12-20T12:00:00Z",
                "latency_ms": 100,
                "source": "SYNTHETIC",
            },
            {
                "id": "s2",
                "device_type": "mobile",
                "tag_id": "redirect-error",
                "created_at": "2026-12-21T12:00:00Z",
                "latency_ms": 400,
                "source": "SYNTHETIC",
            },
        ]
    )
    events = events_from_records(
        [
            {
                "session_id": "s1",
                "tag_id": "single-preroll",
                "device_type": "ctv",
                "event_type": "AD_LOADED",
                "error_code": None,
                "error_message": None,
                "ts": "2026-12-20T12:00:01Z",
                "source": "SYNTHETIC",
            },
            {
                "session_id": "s1",
                "tag_id": "single-preroll",
                "device_type": "ctv",
                "event_type": "IMPRESSION",
                "error_code": None,
                "error_message": None,
                "ts": "2026-12-20T12:00:02Z",
                "source": "SYNTHETIC",
            },
            {
                "session_id": "s1",
                "tag_id": "single-preroll",
                "device_type": "ctv",
                "event_type": "COMPLETE",
                "error_code": None,
                "error_message": None,
                "ts": "2026-12-20T12:00:10Z",
                "source": "SYNTHETIC",
            },
            {
                "session_id": "s2",
                "tag_id": "redirect-error",
                "device_type": "mobile",
                "event_type": "AD_ERROR",
                "error_code": 303,
                "error_message": "Empty VAST / no fill",
                "ts": "2026-12-21T12:00:01Z",
                "source": "SYNTHETIC",
            },
        ]
    )
    return sessions, events


def test_load_helpers_parse_timestamps() -> None:
    sessions, events = _sample_frames()

    assert str(sessions.loc[0, "created_at"].tz) == "UTC"
    assert str(events.loc[0, "ts"].tz) == "UTC"
    assert list(sessions["source"]) == ["SYNTHETIC", "SYNTHETIC"]


def test_fill_and_impression_rates() -> None:
    sessions, events = _sample_frames()
    fills = fill_rate(sessions, events).set_index("tag_id")
    impressions = impression_rate(sessions, events).set_index("tag_id")

    assert fills.loc["single-preroll", "fill_rate"] == 1
    assert fills.loc["redirect-error", "fill_rate"] == 0
    assert impressions.loc["single-preroll", "impression_rate"] == 1
    assert impressions.loc["redirect-error", "impression_rate"] == 0


def test_quartile_funnel_and_error_distribution() -> None:
    _, events = _sample_frames()
    funnel = quartile_funnel(events)
    errors = error_code_distribution(events)

    complete = funnel[
        (funnel["tag_id"] == "single-preroll") & (funnel["step"] == "COMPLETE")
    ]
    assert int(complete["sessions"].iloc[0]) == 1
    assert int(errors.loc[0, "error_code"]) == 303
    assert int(errors.loc[0, "errors"]) == 1


def test_latency_percentiles_and_daily_trends() -> None:
    sessions, events = _sample_frames()
    latency = latency_percentiles(sessions)
    trends = daily_trends(sessions, events)

    assert set(latency["device_type"]) == {"ctv", "mobile"}
    assert len(trends) == 2
    assert trends["requests"].sum() == 2
