from datetime import UTC, datetime

from ctv_analytics.generate import DAYS, DEVICES, TAGS, generate_synthetic_delivery
from ctv_analytics.load import events_from_records, sessions_from_records
from ctv_analytics.metrics import completion_rate_by_device, error_code_distribution


def _frames():
    sessions, events = generate_synthetic_delivery(
        now=datetime(2026, 12, 29, tzinfo=UTC)
    )
    session_frame = sessions_from_records([row.__dict__ for row in sessions])
    event_frame = events_from_records([row.__dict__ for row in events])
    return sessions, events, session_frame, event_frame


def test_generator_hits_target_volume_and_labels_synthetic() -> None:
    sessions, events, session_frame, event_frame = _frames()

    assert len(events) >= 50_000
    assert set(session_frame["tag_id"]) == set(TAGS)
    assert set(session_frame["device_type"]) == set(DEVICES)
    assert session_frame["created_at"].dt.date.nunique() == DAYS
    assert set(session_frame["source"]) == {"SYNTHETIC"}
    assert set(event_frame["source"]) == {"SYNTHETIC"}
    assert len(sessions) > 0


def test_ctv_completes_more_often_than_mobile() -> None:
    _, _, sessions, events = _frames()
    rates = completion_rate_by_device(sessions, events).set_index("device_type")

    assert rates.loc["ctv", "completion_rate"] > rates.loc["mobile", "completion_rate"]


def test_redirect_error_tag_has_high_303_and_402_rates() -> None:
    _, _, sessions, events = _frames()
    errors = error_code_distribution(events)
    redirect = errors[errors["tag_id"] == "redirect-error"]
    requests = int((sessions["tag_id"] == "redirect-error").sum())
    codes = redirect.groupby("error_code")["errors"].sum()

    assert codes.get(303, 0) / requests > 0.2
    assert codes.get(402, 0) / requests > 0.1


def test_mobile_records_more_skips_than_ctv() -> None:
    _, _, _, events = _frames()
    skips = events[events["event_type"] == "SKIPPED"].groupby("device_type").size()

    assert skips["mobile"] > skips["ctv"]
