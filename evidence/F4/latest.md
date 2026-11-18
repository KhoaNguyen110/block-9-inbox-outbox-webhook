# F4: LLM trả 503 kéo dài, rồi replay

- Loại: Test tự động
- Bắt đầu: 2026-11-17T17:19:34.169Z
- Kết thúc: 2026-11-17T17:20:02.354Z
- Kết quả: **ĐẠT** (14/14 phép kiểm)
- Kết quả mong đợi (theo đề): Bốn lần TRANSIENT_ERROR, job DEAD_LETTERED, message nằm trong DLQ. Gỡ fault rồi replay cùng message_id: job DONE, một bản tóm tắt, DLQ trống.

## Các bước

- `17:19:34.171` Reset
- `17:19:42.895` Cài lỗi ở mock-llm: video V1 luôn trả 503
- `17:19:43.042` POST /summaries {video_id: "V1"}
- `17:19:43.138` Chờ 4 lần thử (chờ 1 s, 3 s, 9 s ở giữa) rồi job DEAD_LETTERED
- `17:19:59.139` Gỡ lỗi ở mock-llm (nhà cung cấp hoạt động lại)
- `17:19:59.145` Replay: POST /admin/dlq/b3f7e685-f279-4226-91e2-f3aafa0b2399/replay

## Số đo

| chỉ số | giá trị |
| --- | --- |
| retry_gaps_s | [1.02,3.05,9.02] |

## Phép kiểm

|  | phép kiểm | thực tế | mong đợi |
| --- | --- | --- | --- |
| ✅ | POST /summaries trả 202 | 202 | 202 |
| ✅ | Bốn lần TRANSIENT_ERROR | ["TRANSIENT_ERROR","TRANSIENT_ERROR","TRANSIENT_ERROR","TRANSIENT_ERROR"] | ["TRANSIENT_ERROR","TRANSIENT_ERROR","TRANSIENT_ERROR","TRANSIENT_ERROR"] |
| ✅ | Khoảng chờ xấp xỉ 1 s, 3 s, 9 s | [true,true,true] | [true,true,true] |
| ✅ | Job DEAD_LETTERED | "DEAD_LETTERED" | "DEAD_LETTERED" |
| ✅ | DLQ có 1 message | 1 | 1 |
| ✅ | mock-llm được gọi 4 lần | 4 | 4 |
| ✅ | Header DLQ: x-attempts = 4, lý do MAX_ATTEMPTS | [4,"MAX_ATTEMPTS"] | [4,"MAX_ATTEMPTS"] |
| ✅ | Replay trả 200 | 200 | 200 |
| ✅ | Lần thứ 5 (sau replay) SUCCEEDED | ["TRANSIENT_ERROR","TRANSIENT_ERROR","TRANSIENT_ERROR","TRANSIENT_ERROR","SUCCEEDED"] | ["TRANSIENT_ERROR","TRANSIENT_ERROR","TRANSIENT_ERROR","TRANSIENT_ERROR","SUCCEEDED"] |
| ✅ | Cả 5 lần cùng một message_id (replay giữ nguyên message_id) | ["b3f7e685-f279-4226-91e2-f3aafa0b2399"] | ["b3f7e685-f279-4226-91e2-f3aafa0b2399"] |
| ✅ | Bảng replays có 1 dòng | 1 | 1 |
| ✅ | Job DONE, 1 bản tóm tắt | ["DONE",1] | ["DONE",1] |
| ✅ | DLQ trống | 0 | 0 |
| ✅ | mock-llm được gọi tổng 5 lần | 5 | 5 |

## Snapshot: trước khi replay (17:19:59.072)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DEAD_LETTERED | LLM_503 | b3f7e685… | 17:19:43.097 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W2 |  | 17:19:43.141 | 17:19:43.180 | TRANSIENT_ERROR | LLM_503 |
| 1 | 2 | W1 |  | 17:19:44.195 | 17:19:44.276 | TRANSIENT_ERROR | LLM_503 |
| 1 | 3 | W2 |  | 17:19:47.330 | 17:19:47.353 | TRANSIENT_ERROR | LLM_503 |
| 1 | 4 | W1 |  | 17:19:56.368 | 17:19:56.382 | TRANSIENT_ERROR | LLM_503 |

**videos (bản hiện tại)**

| video | last_version | current_version | current_job_id |
| --- | --- | --- | --- |
| V1 | 1 | 0 |  |

**queue (RabbitMQ)**

| queue | ready | unacked | consumers |
| --- | --- | --- | --- |
| summaries | 0 | 0 | 2 |
| summaries.retry.1s | 0 | 0 | 0 |
| summaries.retry.3s | 0 | 0 | 0 |
| summaries.retry.9s | 0 | 0 | 0 |
| summaries.dlq | 1 | 0 | 0 |

**mock-llm**: tổng 4 lời gọi; theo job: {"1":4}

## Snapshot: cuối cùng (sau replay) (17:20:02.353)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | b3f7e685… | 17:19:43.097 | 17:19:59.537 |

**summaries**: 1 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V1 | 1 | [mock-llm] Tóm tắt V1 (version 1): Bài giảng giới thiệu message broker |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W2 |  | 17:19:43.141 | 17:19:43.180 | TRANSIENT_ERROR | LLM_503 |
| 1 | 2 | W1 |  | 17:19:44.195 | 17:19:44.276 | TRANSIENT_ERROR | LLM_503 |
| 1 | 3 | W2 |  | 17:19:47.330 | 17:19:47.353 | TRANSIENT_ERROR | LLM_503 |
| 1 | 4 | W1 |  | 17:19:56.368 | 17:19:56.382 | TRANSIENT_ERROR | LLM_503 |
| 1 | 5 | W2 |  | 17:19:59.211 | 17:19:59.542 | SUCCEEDED |  |

**replays**

| message_id | job | lúc |
| --- | --- | --- |
| b3f7e685… | 1 | 17:19:59.189 |

**videos (bản hiện tại)**

| video | last_version | current_version | current_job_id |
| --- | --- | --- | --- |
| V1 | 1 | 1 | 1 |

**queue (RabbitMQ)**

| queue | ready | unacked | consumers |
| --- | --- | --- | --- |
| summaries | 0 | 0 | 2 |
| summaries.retry.1s | 0 | 0 | 0 |
| summaries.retry.3s | 0 | 0 | 0 |
| summaries.retry.9s | 0 | 0 | 0 |
| summaries.dlq | 0 | 0 | 0 |

**mock-llm**: tổng 5 lời gọi; theo job: {"1":5}
