# F4: LLM trả 503 kéo dài, rồi replay

- Loại: Test tự động
- Bắt đầu: 2026-11-19T03:59:09.064Z
- Kết thúc: 2026-11-19T03:59:28.593Z
- Kết quả: **ĐẠT** (14/14 phép kiểm)
- Kết quả mong đợi (theo đề): Bốn lần TRANSIENT_ERROR, job DEAD_LETTERED, message nằm trong DLQ. Gỡ fault rồi replay cùng message_id: job DONE, một bản tóm tắt, DLQ trống.

## Các bước

- `03:59:09.065` Reset
- `03:59:12.079` Cài lỗi ở mock-llm: video V1 luôn trả 503
- `03:59:12.086` POST /summaries {video_id: "V1"}
- `03:59:12.096` Chờ 4 lần thử (chờ 1 s, 3 s, 9 s ở giữa) rồi job DEAD_LETTERED
- `03:59:26.480` Gỡ lỗi ở mock-llm (nhà cung cấp hoạt động lại)
- `03:59:26.483` Replay: POST /admin/dlq/b3587b98-fe73-43de-a42f-e58e10af0881/replay

## Số đo

| chỉ số | giá trị |
| --- | --- |
| retry_gaps_s | [1.01,3.01,9.01] |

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
| ✅ | Cả 5 lần cùng một message_id (replay giữ nguyên message_id) | ["b3587b98-fe73-43de-a42f-e58e10af0881"] | ["b3587b98-fe73-43de-a42f-e58e10af0881"] |
| ✅ | Bảng replays có 1 dòng | 1 | 1 |
| ✅ | Job DONE, 1 bản tóm tắt | ["DONE",1] | ["DONE",1] |
| ✅ | DLQ trống | 0 | 0 |
| ✅ | mock-llm được gọi tổng 5 lần | 5 | 5 |

## Snapshot: trước khi replay (03:59:26.430)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DEAD_LETTERED | LLM_503 | b3587b98… | 03:59:12.091 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W2 |  | 03:59:12.096 | 03:59:12.102 | TRANSIENT_ERROR | LLM_503 |
| 1 | 2 | W1 |  | 03:59:13.115 | 03:59:13.138 | TRANSIENT_ERROR | LLM_503 |
| 1 | 3 | W2 |  | 03:59:16.145 | 03:59:16.154 | TRANSIENT_ERROR | LLM_503 |
| 1 | 4 | W1 |  | 03:59:25.161 | 03:59:25.170 | TRANSIENT_ERROR | LLM_503 |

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

## Snapshot: cuối cùng (sau replay) (03:59:28.592)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | b3587b98… | 03:59:12.091 | 03:59:26.815 |

**summaries**: 1 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V1 | 1 | [mock-llm] Tóm tắt V1 (version 1): Bài giảng giới thiệu message broker |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W2 |  | 03:59:12.096 | 03:59:12.102 | TRANSIENT_ERROR | LLM_503 |
| 1 | 2 | W1 |  | 03:59:13.115 | 03:59:13.138 | TRANSIENT_ERROR | LLM_503 |
| 1 | 3 | W2 |  | 03:59:16.145 | 03:59:16.154 | TRANSIENT_ERROR | LLM_503 |
| 1 | 4 | W1 |  | 03:59:25.161 | 03:59:25.170 | TRANSIENT_ERROR | LLM_503 |
| 1 | 5 | W2 |  | 03:59:26.503 | 03:59:26.817 | SUCCEEDED |  |

**replays**

| message_id | job | lúc |
| --- | --- | --- |
| b3587b98… | 1 | 03:59:26.498 |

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
