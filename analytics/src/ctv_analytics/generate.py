"""Build SYNTHETIC ad-event data with interview-friendly delivery patterns.

The generator is deterministic so tests and the EDA notebook can talk about
the same fill, skip, and error rates. Rows are labeled source='SYNTHETIC'.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from random import Random
from uuid import UUID

TAGS = (
    "single-preroll",
    "skippable",
    "vmap-midroll",
    "vmap-postroll",
    "redirect-error",
    "sample-bumper",
)
DEVICES = ("ctv", "mobile", "desktop")
SOURCE = "SYNTHETIC"
TARGET_EVENTS = 50_000
DAYS = 14

# CTV players usually finish linear ads. Mobile skippable inventory drops off.
COMPLETION = {"ctv": 0.88, "desktop": 0.76, "mobile": 0.58}
SKIP = {"ctv": 0.04, "desktop": 0.10, "mobile": 0.24}
BASE_ERROR = {
    "single-preroll": 0.04,
    "skippable": 0.05,
    "vmap-midroll": 0.07,
    "vmap-postroll": 0.08,
    "redirect-error": 0.46,
    "sample-bumper": 0.03,
}
LATENCY_MS = {"ctv": 420, "desktop": 260, "mobile": 340}


@dataclass(frozen=True)
class SessionRow:
    id: str
    device_type: str
    tag_id: str
    created_at: datetime
    latency_ms: int
    source: str = SOURCE


@dataclass(frozen=True)
class EventRow:
    session_id: str
    tag_id: str
    device_type: str
    event_type: str
    error_code: int | None
    error_message: str | None
    ts: datetime
    source: str = SOURCE


def _window_end(now: datetime | None = None) -> datetime:
    current = now or datetime.now(UTC)
    return current.astimezone(UTC).replace(hour=0, minute=0, second=0, microsecond=0)


def _choice(rng: Random, weights: dict[str, float]) -> str:
    labels = list(weights)
    total = sum(weights.values())
    pick = rng.random() * total
    running = 0.0
    for label in labels:
        running += weights[label]
        if pick <= running:
            return label
    return labels[-1]


def _session_events(
    rng: Random,
    session: SessionRow,
) -> list[EventRow]:
    events: list[EventRow] = []
    ts = session.created_at

    def add(
        event_type: str,
        error_code: int | None = None,
        error_message: str | None = None,
        delay_ms: int = 0,
    ) -> None:
        nonlocal ts
        ts = ts + timedelta(milliseconds=delay_ms)
        events.append(
            EventRow(
                session_id=session.id,
                tag_id=session.tag_id,
                device_type=session.device_type,
                event_type=event_type,
                error_code=error_code,
                error_message=error_message,
                ts=ts,
            )
        )

    error_rate = BASE_ERROR[session.tag_id]
    if session.device_type == "mobile":
        error_rate += 0.03
    if rng.random() < error_rate:
        if session.tag_id == "redirect-error":
            code = 303 if rng.random() < 0.62 else 402
            message = "Empty VAST / no fill" if code == 303 else "Media timeout"
        else:
            code = _choice(
                rng,
                {"303": 0.35, "301": 0.2, "402": 0.15, "403": 0.2, "900": 0.1},
            )
            code = int(code)
            message = f"Synthetic VAST error {code}"
        if rng.random() < 0.35:
            add("AD_LOADED", delay_ms=session.latency_ms)
        add("AD_ERROR", error_code=code, error_message=message, delay_ms=40)
        return events

    add("AD_LOADED", delay_ms=session.latency_ms)
    add("IMPRESSION", delay_ms=30)
    add("STARTED", delay_ms=20)

    skip_rate = SKIP[session.device_type]
    if session.tag_id == "skippable":
        skip_rate += 0.12
    complete_rate = COMPLETION[session.device_type]
    if session.tag_id == "vmap-postroll":
        complete_rate -= 0.08

    roll = rng.random()
    if roll < skip_rate:
        add("FIRST_QUARTILE", delay_ms=1200)
        add("SKIPPED", delay_ms=800)
        return events

    add("FIRST_QUARTILE", delay_ms=1500)
    if roll < skip_rate + (1 - complete_rate) * 0.35:
        return events
    add("MIDPOINT", delay_ms=1500)
    if roll < skip_rate + (1 - complete_rate) * 0.7:
        return events
    add("THIRD_QUARTILE", delay_ms=1500)
    if rng.random() < complete_rate:
        add("COMPLETE", delay_ms=1500)
    return events


def generate_synthetic_delivery(
    *,
    target_events: int = TARGET_EVENTS,
    days: int = DAYS,
    seed: int = 42,
    now: datetime | None = None,
) -> tuple[list[SessionRow], list[EventRow]]:
    rng = Random(seed)
    end = _window_end(now)
    start = end - timedelta(days=days - 1)
    sessions: list[SessionRow] = []
    events: list[EventRow] = []
    index = 0

    while len(events) < target_events:
        day_offset = rng.randrange(days)
        tag_id = TAGS[index % len(TAGS)]
        device_type = DEVICES[(index // len(TAGS)) % len(DEVICES)]
        created = start + timedelta(
            days=day_offset,
            hours=rng.randint(8, 22),
            minutes=rng.randint(0, 59),
            seconds=rng.randint(0, 59),
        )
        latency = max(80, int(rng.gauss(LATENCY_MS[device_type], 70)))
        if tag_id == "redirect-error":
            latency += 180
        session = SessionRow(
            id=str(UUID(int=rng.getrandbits(128))),
            device_type=device_type,
            tag_id=tag_id,
            created_at=created,
            latency_ms=latency,
        )
        sessions.append(session)
        events.extend(_session_events(rng, session))
        index += 1

    return sessions, events
