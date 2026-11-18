# F3: Video V9 không có âm thanh

- Loại: Test tự động
- Bắt đầu: 2026-11-17T17:19:25.003Z
- Kết thúc: 2026-11-17T17:19:33.858Z
- Kết quả: **ĐẠT** (12/12 phép kiểm)
- Kết quả mong đợi (theo đề): Một lần PERMANENT_ERROR, không thử lại, LLM không được gọi. Job DEAD_LETTERED. Message trong DLQ có message_id, loại lỗi, số lần xử lý, correlation_id.

## Các bước

- `17:19:25.005` Reset
- `17:19:31.217` POST /summaries {video_id: "V9"} kèm header X-Correlation-Id

## Số đo

| chỉ số | giá trị |
| --- | --- |
| dlq_headers | {"x-attempts":1,"x-attempts-since-replay":1,"x-correlation-id":"demo-f3-1794935971217","x-dead-lettered-at":"2026-11-17T17:19:31.267Z","x-error-code":"NO_AUDIO","x-error-detail":"Video V9 không có âm thanh, không tách được audio","x-error-type":"PERMANENT","x-reason":"PERMANENT_ERROR","x-worker-id":"W1"} |

## Phép kiểm

|  | phép kiểm | thực tế | mong đợi |
| --- | --- | --- | --- |
| ✅ | API vẫn trả 202 (API không kiểm tra âm thanh, đó là việc của worker) | 202 | 202 |
| ✅ | Job DEAD_LETTERED | "DEAD_LETTERED" | "DEAD_LETTERED" |
| ✅ | Đúng một lần xử lý, PERMANENT_ERROR, không thử lại | ["PERMANENT_ERROR"] | ["PERMANENT_ERROR"] |
| ✅ | Mã lỗi NO_AUDIO | "NO_AUDIO" | "NO_AUDIO" |
| ✅ | mock-llm không được gọi | 0 | 0 |
| ✅ | Không có bản tóm tắt | 0 | 0 |
| ✅ | DLQ có 1 message | 1 | 1 |
| ✅ | Không có message nào ở queue retry | [0,0,0] | [0,0,0] |
| ✅ | Message trong DLQ giữ đúng message_id | "8c37a4c1-4e11-41bd-9b71-5f2e5a1f2b55" | "8c37a4c1-4e11-41bd-9b71-5f2e5a1f2b55" |
| ✅ | Header DLQ: loại lỗi | ["PERMANENT","NO_AUDIO"] | ["PERMANENT","NO_AUDIO"] |
| ✅ | Header DLQ: số lần xử lý | 1 | 1 |
| ✅ | Header DLQ: correlation_id | "demo-f3-1794935971217" | "demo-f3-1794935971217" |

## Snapshot: cuối cùng (17:19:33.793)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V9 | 1 | DEAD_LETTERED | NO_AUDIO | 8c37a4c1… | 17:19:31.242 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 17:19:31.254 | 17:19:31.262 | PERMANENT_ERROR | NO_AUDIO |

**videos (bản hiện tại)**

| video | last_version | current_version | current_job_id |
| --- | --- | --- | --- |
| V9 | 1 | 0 |  |

**queue (RabbitMQ)**

| queue | ready | unacked | consumers |
| --- | --- | --- | --- |
| summaries | 0 | 0 | 2 |
| summaries.retry.1s | 0 | 0 | 0 |
| summaries.retry.3s | 0 | 0 | 0 |
| summaries.retry.9s | 0 | 0 | 0 |
| summaries.dlq | 1 | 0 | 0 |

**mock-llm**: tổng 0 lời gọi; theo job: {}
