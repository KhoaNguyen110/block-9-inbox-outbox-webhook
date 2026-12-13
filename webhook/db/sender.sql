CREATE TABLE IF NOT EXISTS jobs (
  job_id text PRIMARY KEY,
  video_id text NOT NULL,
  version bigint NOT NULL CHECK (version > 0),
  summary text NOT NULL,
  status text NOT NULL DEFAULT 'READY' CHECK (status IN ('READY','DONE')),
  completed_at timestamptz,
  UNIQUE(video_id, version)
);
CREATE TABLE IF NOT EXISTS outbox (
  event_id text PRIMARY KEY,
  job_id text NOT NULL UNIQUE REFERENCES jobs(job_id),
  raw_body bytea NOT NULL,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','DELIVERED','DEAD')),
  replay_round integer NOT NULL DEFAULT 1 CHECK (replay_round > 0),
  next_attempt_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  delivered_at timestamptz
);
CREATE TABLE IF NOT EXISTS delivery_attempts (
  attempt_id text PRIMARY KEY,
  event_id text NOT NULL REFERENCES outbox(event_id),
  replay_round integer NOT NULL,
  attempt_no integer NOT NULL CHECK (attempt_no BETWEEN 1 AND 4),
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  finished_at timestamptz,
  http_status integer,
  request_timestamp text NOT NULL,
  body_sha256 text NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('STARTED','ACKNOWLEDGED','RETRYABLE','REJECTED','UNKNOWN')),
  detail text,
  UNIQUE(event_id, replay_round, attempt_no)
);
CREATE TABLE IF NOT EXISTS event_replays (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id text NOT NULL REFERENCES outbox(event_id),
  replay_round integer NOT NULL,
  replayed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  reason text NOT NULL,
  UNIQUE(event_id, replay_round)
);
CREATE INDEX IF NOT EXISTS outbox_due ON outbox(next_attempt_at) WHERE status = 'PENDING';
ALTER TABLE jobs ALTER COLUMN version TYPE bigint;
CREATE OR REPLACE FUNCTION immutable_event() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.raw_body IS DISTINCT FROM OLD.raw_body OR NEW.event_id IS DISTINCT FROM OLD.event_id OR NEW.job_id IS DISTINCT FROM OLD.job_id THEN
    RAISE EXCEPTION 'outbox identity and raw body are immutable';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS immutable_event_body ON outbox;
CREATE TRIGGER immutable_event_body BEFORE UPDATE ON outbox FOR EACH ROW EXECUTE FUNCTION immutable_event();
