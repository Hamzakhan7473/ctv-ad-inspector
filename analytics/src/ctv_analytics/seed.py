"""Insert SYNTHETIC delivery events into Postgres.

Safe to re-run: previous SYNTHETIC rows are deleted first. Live player events
are left in place.
"""

from __future__ import annotations

from ctv_analytics.generate import generate_synthetic_delivery
from ctv_analytics.load import make_engine


def seed_synthetic_delivery(url: str | None = None) -> dict[str, int]:
    sessions, events = generate_synthetic_delivery()
    engine = make_engine(url)

    with engine.begin() as connection:
        connection.exec_driver_sql("DELETE FROM ad_events WHERE source = 'SYNTHETIC'")
        connection.exec_driver_sql("DELETE FROM sessions WHERE source = 'SYNTHETIC'")

        session_rows = [
            {
                "id": row.id,
                "device_type": row.device_type,
                "tag_id": row.tag_id,
                "created_at": row.created_at,
                "latency_ms": row.latency_ms,
                "source": row.source,
            }
            for row in sessions
        ]
        event_rows = [
            {
                "session_id": row.session_id,
                "tag_id": row.tag_id,
                "device_type": row.device_type,
                "event_type": row.event_type,
                "error_code": row.error_code,
                "error_message": row.error_message,
                "ts": row.ts,
                "source": row.source,
            }
            for row in events
        ]
        connection.exec_driver_sql(
            """
            INSERT INTO sessions (
              id, device_type, tag_id, created_at, latency_ms, source
            )
            VALUES (%(id)s, %(device_type)s, %(tag_id)s, %(created_at)s,
                    %(latency_ms)s, %(source)s)
            """,
            session_rows,
        )
        connection.exec_driver_sql(
            """
            INSERT INTO ad_events (
              session_id, tag_id, device_type, event_type, error_code,
              error_message, ts, source
            ) VALUES (
              %(session_id)s, %(tag_id)s, %(device_type)s, %(event_type)s,
              %(error_code)s, %(error_message)s, %(ts)s, %(source)s
            )
            """,
            event_rows,
        )

    return {"sessions": len(sessions), "events": len(events)}


def main() -> None:
    counts = seed_synthetic_delivery()
    print(
        "Seeded SYNTHETIC delivery data: "
        f"{counts['sessions']} sessions, {counts['events']} events."
    )


if __name__ == "__main__":
    main()
