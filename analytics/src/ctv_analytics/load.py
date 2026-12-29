"""Load sessions and ad events from Postgres or in-memory records."""

from __future__ import annotations

import os
from typing import Any

import pandas as pd
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine

SESSION_COLUMNS = (
    "id",
    "device_type",
    "tag_id",
    "created_at",
    "latency_ms",
    "source",
)
EVENT_COLUMNS = (
    "session_id",
    "tag_id",
    "device_type",
    "event_type",
    "error_code",
    "error_message",
    "ts",
    "source",
)


def database_url(url: str | None = None) -> str:
    value = url or os.environ.get("DATABASE_URL")
    if not value:
        raise RuntimeError("DATABASE_URL is required to load delivery events.")
    return value


def make_engine(url: str | None = None) -> Engine:
    dsn = database_url(url)
    if dsn.startswith("postgres://"):
        dsn = "postgresql+psycopg://" + dsn.removeprefix("postgres://")
    elif dsn.startswith("postgresql://"):
        dsn = "postgresql+psycopg://" + dsn.removeprefix("postgresql://")
    return create_engine(dsn)


def sessions_from_records(records: list[dict[str, Any]]) -> pd.DataFrame:
    frame = pd.DataFrame.from_records(records, columns=list(SESSION_COLUMNS))
    if not frame.empty:
        frame["created_at"] = pd.to_datetime(frame["created_at"], utc=True)
    return frame


def events_from_records(records: list[dict[str, Any]]) -> pd.DataFrame:
    frame = pd.DataFrame.from_records(records, columns=list(EVENT_COLUMNS))
    if not frame.empty:
        frame["ts"] = pd.to_datetime(frame["ts"], utc=True)
    return frame


def load_sessions(engine: Engine | None = None) -> pd.DataFrame:
    query = text(
        """
        SELECT id::text AS id, device_type, tag_id, created_at, latency_ms, source
        FROM sessions
        """
    )
    with (engine or make_engine()).connect() as connection:
        frame = pd.read_sql(query, connection)
    if not frame.empty:
        frame["created_at"] = pd.to_datetime(frame["created_at"], utc=True)
    return frame


def load_events(engine: Engine | None = None) -> pd.DataFrame:
    query = text(
        """
        SELECT session_id::text AS session_id, tag_id, device_type, event_type,
               error_code, error_message, ts, source
        FROM ad_events
        """
    )
    with (engine or make_engine()).connect() as connection:
        frame = pd.read_sql(query, connection)
    if not frame.empty:
        frame["ts"] = pd.to_datetime(frame["ts"], utc=True)
    return frame
