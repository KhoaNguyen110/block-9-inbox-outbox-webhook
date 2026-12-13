# F3: Video V9 không có âm thanh

- Loại: Test tự động
- Bắt đầu: 2026-11-19T10:44:29.455Z
- Kết thúc: 2026-11-19T10:44:34.146Z
- Kết quả: **ĐẠT** (12/12 phép kiểm)
- Kết quả mong đợi (theo đề): Một lần PERMANENT_ERROR, không thử lại, LLM không được gọi. Job DEAD_LETTERED. Message trong DLQ có message_id, loại lỗi, số lần xử lý, correlation_id.

## Các bước

- `10:44:29.456` Reset
- `10:44:32.585` POST /summaries {video_id: "V9"} kèm header X-Correlation-Id

## Số đo

| chỉ số | giá trị |
| --- | --- |
| dlq_headers | {"x-attempts":1,"x-attempts-since-replay":1,"x-correlation-id":"demo-f3-1795085072585","x-dead-lettered-at":"2026-11-19T10:44:32.606Z","x-error-code":"NO_AUDIO","x-error-detail":"Video V9 không có âm thanh, không tách được audio","x-error-type":"PERMANENT","x-reason":"PERMANENT_ERROR","x-worker-id":"W2"} |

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
| ✅ | Message trong DLQ giữ đúng message_id | "12f09d75-6e39-407f-b21b-69eea85c8e6b" | "12f09d75-6e39-407f-b21b-69eea85c8e6b" |
| ✅ | Header DLQ: loại lỗi | ["PERMANENT","NO_AUDIO"] | ["PERMANENT","NO_AUDIO"] |
| ✅ | Header DLQ: số lần xử lý | 1 | 1 |
| ✅ | Header DLQ: correlation_id | "demo-f3-1795085072585" | "demo-f3-1795085072585" |

## Snapshot: cuối cùng (10:44:34.092)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V9 | 1 | DEAD_LETTERED | NO_AUDIO | 12f09d75… | 10:44:32.593 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W2 |  | 10:44:32.599 | 10:44:32.604 | PERMANENT_ERROR | NO_AUDIO |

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
