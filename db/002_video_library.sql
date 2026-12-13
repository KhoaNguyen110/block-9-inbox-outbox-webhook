-- Additive upgrade: existing fixture rows and all completed versions are preserved.
ALTER TABLE videos ADD COLUMN IF NOT EXISTS source_url text;
ALTER TABLE videos ADD COLUMN IF NOT EXISTS source_kind text NOT NULL DEFAULT 'fixture';
ALTER TABLE videos ADD COLUMN IF NOT EXISTS registered_at timestamptz NOT NULL DEFAULT clock_timestamp();
CREATE UNIQUE INDEX IF NOT EXISTS videos_source_url_unique ON videos(source_url);

-- Freeze each new job's input in DB; transcript bytes never enter the AMQP message.
-- NULL marks a legacy job, whose worker still reads the original fixture transcript.
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS input_transcript text;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS input_source_url text;
