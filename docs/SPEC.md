# SPEC · Contract và quy tắc

## Message `SummarizeVideo`

Publish vào queue `summaries` qua exchange mặc định, `persistent: true`, trên ConfirmChannel.

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `message_id` | UUID | API sinh một lần, không đổi qua retry và replay. Có cả trong thuộc tính `messageId` |
| `job_id` | số | |
| `video_id` | chuỗi | |
| `version` | số | Tăng dần theo video, cấp trong transaction tạo job |
| `correlation_id` | chuỗi | Từ header `X-Correlation-Id` hoặc sinh mới. Có cả trong thuộc tính `correlationId` |
| `created_at` | ISO 8601 | |
| `options` | object | Tùy chọn tóm tắt |

Không chứa nội dung video.

## Contract HTTP

| Route | Yêu cầu |
|---|---|
| `POST /summaries` | Ghi job `QUEUED` kèm `version`, publish, chờ confirm (tối đa 5 s) → `202 {job_id, message_id, status_url}`. Không confirm → `503`, job vẫn ở `QUEUED` (khoảng hở 1) |
| `GET /summaries/:job_id` | `QUEUED` / `DONE` / `DEAD_LETTERED`, kèm bản tóm tắt nếu có |
| `GET /summaries/:job_id/attempts` | `message_id`, `attempt_no`, `worker_id`, `redelivered`, `started_at`, `finished_at`, `outcome`, `error_type`, `error_code` |
| `GET /videos/:video_id/summary` | Bản có version lớn nhất đã DONE |
| `POST /admin/dlq/:message_id/replay` | Lấy khỏi DLQ, giữ `message_id`, về queue chính, job → `QUEUED`, ghi `replays` |
| `GET /health` | API, DB, broker, mock-llm, từng worker |

`outcome` ∈ `SUCCEEDED`, `TRANSIENT_ERROR`, `PERMANENT_ERROR`, `DUPLICATE`, `CRASHED`.

## Worker: 7 bước

1. Mở lần xử lý (transaction riêng, commit ngay). Message có cờ redelivered → các lần còn dở của cùng `message_id` thành `CRASHED`.
2. Đã đủ 4 lần kể từ lần replay gần nhất → thẳng vào DLQ.
3. Job không còn `QUEUED` → `DUPLICATE`, ack.
4. Kiểm tra dữ liệu; video không có âm thanh → lỗi vĩnh viễn `NO_AUDIO`.
5. ⟨`before_llm_call`⟩ gọi mock-llm (timeout 10 s) ⟨`after_llm_before_commit`⟩
6. Một transaction: bản tóm tắt + job `DONE` (`WHERE status='QUEUED'`) + bản hiện tại nếu version mới hơn + lần xử lý `SUCCEEDED`. ⟨`after_commit_before_ack`⟩
7. Ack.

## Lỗi

| Loại | Mã | Xử lý |
|---|---|---|
| Tạm thời | `LLM_429`, `LLM_502/503/504`, `LLM_TIMEOUT`, `NETWORK_*`, `DB_DEADLOCK`, `DB_SERIALIZATION`, `UNKNOWN` | Ghi `TRANSIENT_ERROR` → publish sang `summaries.retry.{1s,3s,9s}` (lần 1, 2, 3) có confirm → ack. Lần thứ 4 lỗi → DLQ |
| Vĩnh viễn | `NO_AUDIO`, `INVALID_MESSAGE`, `JOB_NOT_FOUND`, `LLM_400`, `LLM_422` | Transaction (`PERMANENT_ERROR` + job `DEAD_LETTERED`) → publish DLQ có confirm → ack |

Header DLQ: `x-error-type`, `x-error-code`, `x-error-detail`, `x-attempts`, `x-attempts-since-replay`, `x-reason`, `x-correlation-id`, `x-worker-id`, `x-dead-lettered-at`.

## Tám quy tắc

| # | Quy tắc | Ở đâu | Ca |
|---|---|---|---|
| 1 | 202 sau publisher confirm; queue durable, message persistent; không confirm → 503 | `services/api/index.js` (`POST /summaries`), `shared/amqp.js`, `shared/topology.js` | F6 |
| 2 | Tắt auto-ack; ack sau commit | `services/worker/index.js` (`noAck: false`, `handle`) | F1 |
| 3 | Chỉ xử lý khi job còn QUEUED; `UNIQUE(job_id)`; nhận lại → DUPLICATE, ack | `processMessage`, `db/001_schema.sql` | F5, H1 |
| 4 | Lỗi tạm thời: chờ 1, 3, 9 s; không nack requeue | `onFailure`, `shared/topology.js` | F2 |
| 5 | Đếm lượt trong `processing_attempts`, tối đa 4 | `openAttempt` | F4 |
| 6 | Lỗi vĩnh viễn / hết lượt → DEAD_LETTERED + DLQ kèm header | `deadLetter` | F3, F4 |
| 7 | Replay giữ nguyên `message_id` | `services/api/replay.js` | F4 |
| 8 | Chỉ cập nhật bản hiện tại khi version mới hơn | bước 6 của `processMessage` | F7 |
