# F5: Tắt worker tại after_commit_before_ack

- Loại: Demo, tắt process thật
- Bắt đầu: 2026-11-16T15:08:25.313Z
- Kết thúc: 2026-11-16T15:08:45.806Z
- Kết quả: **ĐẠT** (11/11 phép kiểm)
- Kết quả mong đợi (theo đề): Trước khi tắt, DB đã có bản tóm tắt. Sau khi bật lại: message được giao lại, lần xử lý mới ghi DUPLICATE, vẫn một bản tóm tắt, LLM vẫn chỉ được gọi 1 lần, message đã được ack.

## Các bước

- `15:08:25.317` Bước 1: Chuẩn bị: dữ liệu mới, mọi queue trống; dừng W2 để message chắc chắn đến W1
- `15:08:30.562` Bước 2: Chạy lại W1 với marker PAUSE_AT=after_commit_before_ack
- `15:08:33.835` Bước 3: Gửi yêu cầu: POST /summaries {video_id: "V1"}
- `15:08:33.875` Bước 4: Chờ W1 chạy tới marker after_commit_before_ack
- `15:08:37.150` Bước 5: Tắt W1 THẬT: docker compose kill worker1 (SIGKILL, không chạy catch/finally nào)
- `15:08:37.844` Bước 6: Snapshot khi W1 đang tắt: broker đưa message về ready
- `15:08:41.324` Bước 7: Bật lại W1: docker compose start worker1 (marker chỉ dừng ở lần xử lý đầu, nên lần giao lại chạy thẳng)
- `15:08:42.572` Bước 8: Snapshot cuối cùng
- `15:08:44.206` Bước 9: Đưa hệ thống về cấu hình chuẩn (bỏ marker, bật lại W2)

## Lệnh đã chạy

- `15:08:30.561` `docker compose stop worker2`
- `15:08:31.977` `W1_PAUSE_AT=after_commit_before_ack docker compose up -d --no-deps worker1`
- `15:08:37.844` `docker compose kill worker1`
- `15:08:42.563` `docker compose start worker1`
- `15:08:45.806` `W1_PAUSE_AT= docker compose up -d --no-deps worker1 worker2`

## Số đo

| chỉ số | giá trị |
| --- | --- |
| marker_line | 2026-11-16T15:08:34.298Z worker-W1 MARKER_REACHED marker=after_commit_before_ack job_id=1 message_id=7d833b9c-94fb-4344-acb8-645e794999db attempt_no=1 |

## Phép kiểm

|  | phép kiểm | thực tế | mong đợi |
| --- | --- | --- | --- |
| ✅ | POST /summaries trả 202 | 202 | 202 |
| ✅ | Lúc W1 đứng tại marker: message ở trạng thái unacked (W1 đang giữ) | [0,1] | [0,1] |
| ✅ | Job đã DONE (commit xong trước khi bị tắt) | "DONE" | "DONE" |
| ✅ | Đã có 1 bản tóm tắt | 1 | 1 |
| ✅ | Nhưng message vẫn quay về ready vì chưa ack | 1 | 1 |
| ✅ | LLM được gọi 1 lần | 1 | 1 |
| ✅ | Lần 1 SUCCEEDED, lần 2 DUPLICATE | ["SUCCEEDED","DUPLICATE"] | ["SUCCEEDED","DUPLICATE"] |
| ✅ | Lần 2 có cờ redelivered | true | true |
| ✅ | Vẫn đúng 1 bản tóm tắt (UNIQUE(job_id) + kiểm tra trạng thái) | 1 | 1 |
| ✅ | LLM vẫn chỉ được gọi 1 lần | 1 | 1 |
| ✅ | Message đã được ack: mọi queue trống | true | true |

## Snapshot: W1 đang dừng tại marker after_commit_before_ack (15:08:37.147)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | 7d833b9c… | 15:08:33.862 | 15:08:34.286 |

**summaries**: 1 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V1 | 1 | [mock-llm] Tóm tắt V1 (version 1): Bài giảng giới thiệu message broker |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 15:08:33.881 | 15:08:34.291 | SUCCEEDED |  |

**videos (bản hiện tại)**

| video | last_version | current_version | current_job_id |
| --- | --- | --- | --- |
| V1 | 1 | 1 | 1 |

**queue (RabbitMQ)**

| queue | ready | unacked | consumers |
| --- | --- | --- | --- |
| summaries | 0 | 1 | 1 |
| summaries.retry.1s | 0 | 0 | 0 |
| summaries.retry.3s | 0 | 0 | 0 |
| summaries.retry.9s | 0 | 0 | 0 |
| summaries.dlq | 0 | 0 | 0 |

**mock-llm**: tổng 1 lời gọi; theo job: {"1":1}

## Snapshot: khi W1 đang tắt (15:08:41.324)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | 7d833b9c… | 15:08:33.862 | 15:08:34.286 |

**summaries**: 1 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V1 | 1 | [mock-llm] Tóm tắt V1 (version 1): Bài giảng giới thiệu message broker |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 15:08:33.881 | 15:08:34.291 | SUCCEEDED |  |

**videos (bản hiện tại)**

| video | last_version | current_version | current_job_id |
| --- | --- | --- | --- |
| V1 | 1 | 1 | 1 |

**queue (RabbitMQ)**

| queue | ready | unacked | consumers |
| --- | --- | --- | --- |
| summaries | 1 | 0 | 0 |
| summaries.retry.1s | 0 | 0 | 0 |
| summaries.retry.3s | 0 | 0 | 0 |
| summaries.retry.9s | 0 | 0 | 0 |
| summaries.dlq | 0 | 0 | 0 |

**mock-llm**: tổng 1 lời gọi; theo job: {"1":1}

## Snapshot: cuối cùng (15:08:44.205)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | 7d833b9c… | 15:08:33.862 | 15:08:34.286 |

**summaries**: 1 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V1 | 1 | [mock-llm] Tóm tắt V1 (version 1): Bài giảng giới thiệu message broker |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 15:08:33.881 | 15:08:34.291 | SUCCEEDED |  |
| 1 | 2 | W1 | có | 15:08:42.503 | 15:08:42.510 | DUPLICATE |  |

**videos (bản hiện tại)**

| video | last_version | current_version | current_job_id |
| --- | --- | --- | --- |
| V1 | 1 | 1 | 1 |

**queue (RabbitMQ)**

| queue | ready | unacked | consumers |
| --- | --- | --- | --- |
| summaries | 0 | 0 | 1 |
| summaries.retry.1s | 0 | 0 | 0 |
| summaries.retry.3s | 0 | 0 | 0 |
| summaries.retry.9s | 0 | 0 | 0 |
| summaries.dlq | 0 | 0 | 0 |

**mock-llm**: tổng 1 lời gọi; theo job: {"1":1}
