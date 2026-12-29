-- Schema migrations land in later milestones (player events, analytics views).
-- This file only confirms the database is reachable after first boot.

CREATE TABLE IF NOT EXISTS schema_boot (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  booted_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO schema_boot (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;
