-- Playback sessions group IMA events from one player run.
-- device_type is simulated (ctv / mobile / desktop) so later analytics can
-- compare delivery by device class.

CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY,
  device_type text NOT NULL CHECK (device_type IN ('ctv', 'mobile', 'desktop')),
  tag_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Each row is one IMA lifecycle event: loaded, impression, quartiles, complete,
-- skip, or error. Quartiles mark 25% / 50% / 75% of the ad.
CREATE TABLE IF NOT EXISTS ad_events (
  id bigserial PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES sessions(id),
  tag_id text NOT NULL,
  device_type text NOT NULL CHECK (device_type IN ('ctv', 'mobile', 'desktop')),
  event_type text NOT NULL,
  error_code integer,
  error_message text,
  ts timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS sessions_tag_id_idx ON sessions (tag_id);
CREATE INDEX IF NOT EXISTS sessions_device_type_idx ON sessions (device_type);
CREATE INDEX IF NOT EXISTS ad_events_session_id_idx ON ad_events (session_id);
CREATE INDEX IF NOT EXISTS ad_events_tag_id_idx ON ad_events (tag_id);
CREATE INDEX IF NOT EXISTS ad_events_device_type_idx ON ad_events (device_type);
CREATE INDEX IF NOT EXISTS ad_events_event_type_idx ON ad_events (event_type);
CREATE INDEX IF NOT EXISTS ad_events_ts_idx ON ad_events (ts);
