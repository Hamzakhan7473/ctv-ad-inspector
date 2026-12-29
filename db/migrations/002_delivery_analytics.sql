-- SYNTHETIC seed rows are labeled source = 'SYNTHETIC'. Live player events
-- keep source = 'live'. latency_ms is the time from the ad request to the
-- first playable response or error.

ALTER TABLE sessions ADD COLUMN IF NOT EXISTS source text;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS latency_ms integer;
ALTER TABLE ad_events ADD COLUMN IF NOT EXISTS source text;

UPDATE sessions SET source = 'live' WHERE source IS NULL;
UPDATE ad_events SET source = 'live' WHERE source IS NULL;

-- One row per request, with flags for the IMA funnel.
CREATE VIEW session_facts AS
SELECT
  s.id AS session_id,
  s.tag_id,
  s.device_type,
  s.source,
  s.latency_ms,
  CAST(s.created_at AS date) AS day,
  MAX(CASE WHEN e.event_type = 'AD_LOADED' THEN 1 ELSE 0 END) AS loaded,
  MAX(CASE WHEN e.event_type = 'IMPRESSION' THEN 1 ELSE 0 END) AS impressed,
  MAX(CASE WHEN e.event_type = 'STARTED' THEN 1 ELSE 0 END) AS started,
  MAX(CASE WHEN e.event_type = 'FIRST_QUARTILE' THEN 1 ELSE 0 END) AS first_quartile,
  MAX(CASE WHEN e.event_type = 'MIDPOINT' THEN 1 ELSE 0 END) AS midpoint,
  MAX(CASE WHEN e.event_type = 'THIRD_QUARTILE' THEN 1 ELSE 0 END) AS third_quartile,
  MAX(CASE WHEN e.event_type = 'COMPLETE' THEN 1 ELSE 0 END) AS completed,
  MAX(CASE WHEN e.event_type = 'SKIPPED' THEN 1 ELSE 0 END) AS skipped,
  MAX(CASE WHEN e.event_type = 'AD_ERROR' THEN 1 ELSE 0 END) AS errored
FROM sessions s
LEFT JOIN ad_events e ON e.session_id = s.id
GROUP BY
  s.id,
  s.tag_id,
  s.device_type,
  s.source,
  s.latency_ms,
  CAST(s.created_at AS date);

-- Fill rate uses fills / requests. Impression rate uses impressions / requests.
CREATE VIEW fill_rate AS
SELECT
  tag_id,
  device_type,
  day,
  COUNT(*) AS requests,
  SUM(loaded) AS fills
FROM session_facts
GROUP BY tag_id, device_type, day;

CREATE VIEW impression_rate AS
SELECT
  tag_id,
  device_type,
  day,
  COUNT(*) AS requests,
  SUM(impressed) AS impressions
FROM session_facts
GROUP BY tag_id, device_type, day;

CREATE VIEW quartile_funnel AS
SELECT
  tag_id,
  device_type,
  day,
  SUM(impressed) AS impression,
  SUM(started) AS started,
  SUM(first_quartile) AS first_quartile,
  SUM(midpoint) AS midpoint,
  SUM(third_quartile) AS third_quartile,
  SUM(completed) AS complete
FROM session_facts
GROUP BY tag_id, device_type, day;

CREATE VIEW error_code_distribution AS
SELECT
  tag_id,
  device_type,
  CAST(ts AS date) AS day,
  error_code,
  COUNT(*) AS errors
FROM ad_events
WHERE event_type = 'AD_ERROR'
GROUP BY tag_id, device_type, CAST(ts AS date), error_code;

CREATE VIEW latency_p50_p95 AS
SELECT
  tag_id,
  device_type,
  CAST(created_at AS date) AS day,
  percentile_cont(0.5) WITHIN GROUP (ORDER BY latency_ms) AS latency_p50_ms,
  percentile_cont(0.95) WITHIN GROUP (ORDER BY latency_ms) AS latency_p95_ms,
  COUNT(*) AS samples
FROM sessions
WHERE latency_ms IS NOT NULL
GROUP BY tag_id, device_type, CAST(created_at AS date);

CREATE VIEW daily_trends AS
SELECT
  day,
  tag_id,
  device_type,
  COUNT(*) AS requests,
  SUM(loaded) AS fills,
  SUM(impressed) AS impressions,
  SUM(completed) AS completes,
  SUM(errored) AS errors
FROM session_facts
GROUP BY day, tag_id, device_type;
