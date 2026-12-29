import type { Queryable } from "../db.js";
import type { AdEventInput } from "./schema.js";

export async function insertAdEvents(
  db: Queryable,
  events: AdEventInput[],
): Promise<number> {
  for (const event of events) {
    await db.query(
      `INSERT INTO sessions (id, device_type, tag_id)
       VALUES ($1, $2, $3)
       ON CONFLICT (id) DO NOTHING`,
      [event.sessionId, event.deviceType, event.tagId],
    );

    await db.query(
      `INSERT INTO ad_events (
         session_id, tag_id, device_type, event_type, error_code, error_message, ts
       ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        event.sessionId,
        event.tagId,
        event.deviceType,
        event.eventType,
        event.errorCode ?? null,
        event.errorMessage ?? null,
        event.ts,
      ],
    );
  }

  return events.length;
}
