# F4: LLM trả 503 kéo dài, rồi replay

- Loại: Test tự động
- Bắt đầu: 2026-11-19T10:44:34.339Z
- Kết thúc: 2026-11-19T10:44:53.885Z
- Kết quả: **ĐẠT** (14/14 phép kiểm)
- Kết quả mong đợi (theo đề): Bốn lần TRANSIENT_ERROR, job DEAD_LETTERED, message nằm trong DLQ. Gỡ fault rồi replay cùng message_id: job DONE, một bản tóm tắt, DLQ trống.

## Các bước

- `10:44:34.341` Reset
- `10:44:37.218` Cài lỗi ở mock-llm: video V1 luôn trả 503
- `10:44:37.224` POST /summaries {video_id: "V1"}
- `10:44:37.234` Chờ 4 lần thử (chờ 1 s, 3 s, 9 s ở giữa) rồi job DEAD_LETTERED
- `10:44:51.753` Gỡ lỗi ở mock-llm (nhà cung cấp hoạt động lại)
- `10:44:51.756` Replay: POST /admin/dlq/b613bbc1-340b-4a5d-b6aa-8e5b7fd7d588/replay

## Số đo

| chỉ số | giá trị |
| --- | --- |
| retry_gaps_s | [1.01,3.01,9.02] |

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
| ✅ | Cả 5 lần cùng một message_id (replay giữ nguyên message_id) | ["b613bbc1-340b-4a5d-b6aa-8e5b7fd7d588"] | ["b613bbc1-340b-4a5d-b6aa-8e5b7fd7d588"] |
| ✅ | Bảng replays có 1 dòng | 1 | 1 |
| ✅ | Job DONE, 1 bản tóm tắt | ["DONE",1] | ["DONE",1] |
| ✅ | DLQ trống | 0 | 0 |
| ✅ | mock-llm được gọi tổng 5 lần | 5 | 5 |

## Snapshot: trước khi replay (10:44:51.704)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DEAD_LETTERED | LLM_503 | b613bbc1… | 10:44:37.230 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 10:44:37.235 | 10:44:37.242 | TRANSIENT_ERROR | LLM_503 |
| 1 | 2 | W2 |  | 10:44:38.248 | 10:44:38.258 | TRANSIENT_ERROR | LLM_503 |
| 1 | 3 | W1 |  | 10:44:41.263 | 10:44:41.270 | TRANSIENT_ERROR | LLM_503 |
| 1 | 4 | W2 |  | 10:44:50.285 | 10:44:50.303 | TRANSIENT_ERROR | LLM_503 |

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

## Snapshot: cuối cùng (sau replay) (10:44:53.884)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | b613bbc1… | 10:44:37.230 | 10:44:52.083 |

**summaries**: 1 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V1 | 1 | [mock-llm] Tóm tắt V1 (version 1): Bài giảng giới thiệu message broker |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 10:44:37.235 | 10:44:37.242 | TRANSIENT_ERROR | LLM_503 |
| 1 | 2 | W2 |  | 10:44:38.248 | 10:44:38.258 | TRANSIENT_ERROR | LLM_503 |
| 1 | 3 | W1 |  | 10:44:41.263 | 10:44:41.270 | TRANSIENT_ERROR | LLM_503 |
| 1 | 4 | W2 |  | 10:44:50.285 | 10:44:50.303 | TRANSIENT_ERROR | LLM_503 |
| 1 | 5 | W1 |  | 10:44:51.776 | 10:44:52.085 | SUCCEEDED |  |

**replays**

| message_id | job | lúc |
| --- | --- | --- |
| b613bbc1… | 1 | 10:44:51.771 |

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
