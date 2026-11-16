-- Lược đồ của bài lab Block 8.
-- Thời gian dùng clock_timestamp() (giờ thật lúc chạy lệnh), không dùng now() (giờ bắt đầu transaction),
-- để khoảng cách giữa các lần thử ở F2, F4 đo được chính xác.

CREATE TABLE videos (
  id              TEXT PRIMARY KEY,                 -- 'V1' … 'V9'
  title           TEXT NOT NULL,
  has_audio       BOOLEAN NOT NULL DEFAULT true,    -- V9 = false: lỗi vĩnh viễn ở bước tách âm thanh
  transcript      TEXT NOT NULL DEFAULT '',         -- giả lập kết quả chuyển giọng nói thành văn bản
  last_version    INT NOT NULL DEFAULT 0,           -- version lớn nhất đã cấp cho một job của video này
  current_version INT NOT NULL DEFAULT 0,           -- version của bản tóm tắt hiện tại
  current_job_id  BIGINT                            -- job sở hữu bản tóm tắt hiện tại
);

CREATE TABLE jobs (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  video_id        TEXT NOT NULL REFERENCES videos(id),
  version         INT NOT NULL,
  message_id      UUID NOT NULL UNIQUE,             -- do API sinh, không đổi qua retry và replay
  correlation_id  TEXT NOT NULL,
  options         JSONB NOT NULL DEFAULT '{}',
  mode            TEXT NOT NULL DEFAULT 'queue' CHECK (mode IN ('queue', 'sync')),
  status          TEXT NOT NULL CHECK (status IN ('QUEUED', 'DONE', 'DEAD_LETTERED')),
  last_error_type TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  done_at         TIMESTAMPTZ,
  UNIQUE (video_id, version)
);

CREATE TABLE summaries (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  job_id     BIGINT NOT NULL UNIQUE REFERENCES jobs(id),   -- quy tắc 3: mỗi job tối đa một bản tóm tắt
  content    TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE processing_attempts (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  message_id   UUID NOT NULL,                     -- quy tắc 5: đếm số lần theo cột này, không đếm trong RAM
  job_id       BIGINT,                            -- NULL nếu message hỏng, không đọc được job_id
  attempt_no   INT NOT NULL,                      -- đánh số liên tục, kể cả qua replay
  worker_id    TEXT NOT NULL,
  redelivered  BOOLEAN NOT NULL,                  -- cờ của broker, chỉ để làm bằng chứng
  started_at   TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  finished_at  TIMESTAMPTZ,
  outcome      TEXT CHECK (outcome IN ('SUCCEEDED', 'TRANSIENT_ERROR', 'PERMANENT_ERROR', 'DUPLICATE', 'CRASHED')),
  error_type   TEXT,                              -- TRANSIENT / PERMANENT
  error_code   TEXT,                              -- LLM_429, LLM_503, NO_AUDIO, …
  error_detail TEXT,
  UNIQUE (message_id, attempt_no)
);
CREATE INDEX processing_attempts_message_idx ON processing_attempts (message_id, started_at);

CREATE TABLE replays (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  message_id  UUID NOT NULL,
  job_id      BIGINT NOT NULL REFERENCES jobs(id),
  replayed_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  note        TEXT
);

CREATE TABLE worker_heartbeats (
  worker_id TEXT PRIMARY KEY,
  last_seen TIMESTAMPTZ NOT NULL
);
