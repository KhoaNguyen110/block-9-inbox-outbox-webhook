CREATE TABLE IF NOT EXISTS inbox (
  source text NOT NULL,
  event_id text NOT NULL,
  raw_body bytea NOT NULL,
  body_sha256 text NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'RECEIVED' CHECK (status IN ('RECEIVED','PROCESSED')),
  received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  processed_at timestamptz,
  PRIMARY KEY (source, event_id)
);
CREATE TABLE IF NOT EXISTS video_summaries (
  video_id text PRIMARY KEY,
  version bigint NOT NULL CHECK (version > 0),
  summary text NOT NULL,
  applied_count integer NOT NULL DEFAULT 1 CHECK (applied_count > 0),
  source text NOT NULL,
  event_id text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (source, event_id) REFERENCES inbox(source, event_id)
);
CREATE INDEX IF NOT EXISTS inbox_pending ON inbox(received_at) WHERE status = 'RECEIVED';
ALTER TABLE video_summaries ALTER COLUMN version TYPE bigint;
