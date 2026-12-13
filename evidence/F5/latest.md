# F5: Tắt worker tại after_commit_before_ack

- Loại: Demo, tắt process thật
- Bắt đầu: 2026-11-19T04:00:34.733Z
- Kết thúc: 2026-11-19T04:00:50.581Z
- Kết quả: **ĐẠT** (11/11 phép kiểm)
- Kết quả mong đợi (theo đề): Trước khi tắt, DB đã có bản tóm tắt. Sau khi bật lại: message được giao lại, lần xử lý mới ghi DUPLICATE, vẫn một bản tóm tắt, LLM vẫn chỉ được gọi 1 lần, message đã được ack.

## Các bước

- `04:00:34.735` Bước 1: Chuẩn bị: dữ liệu mới, mọi queue trống; dừng W2 để message chắc chắn đến W1
- `04:00:38.402` Bước 2: Chạy lại W1 với marker PAUSE_AT=after_commit_before_ack
- `04:00:40.805` Bước 3: Gửi yêu cầu: POST /summaries {video_id: "V1"}
- `04:00:40.834` Bước 4: Chờ W1 chạy tới marker after_commit_before_ack
- `04:00:43.365` Bước 5: Tắt W1 THẬT: docker compose kill worker1 (SIGKILL, không chạy catch/finally nào)
- `04:00:43.809` Bước 6: Snapshot khi W1 đang tắt: broker đưa message về ready
- `04:00:46.474` Bước 7: Bật lại W1: docker compose start worker1 (marker chỉ dừng ở lần xử lý đầu, nên lần giao lại chạy thẳng)
- `04:00:47.849` Bước 8: Snapshot cuối cùng
- `04:00:49.403` Bước 9: Đưa hệ thống về cấu hình chuẩn (bỏ marker, bật lại W2)

## Lệnh đã chạy

- `04:00:38.402` `docker compose stop worker2`
- `04:00:39.436` `W1_PAUSE_AT=after_commit_before_ack docker compose up -d --no-deps worker1`
- `04:00:43.809` `docker compose kill worker1`
- `04:00:47.584` `docker compose start worker1`
- `04:00:50.580` `W1_PAUSE_AT= docker compose up -d --no-deps worker1 worker2`

## Số đo

| chỉ số | giá trị |
| --- | --- |
| marker_line | {"ts":"2026-11-19T04:00:41.193Z","svc":"worker-W1","event":"MARKER_REACHED","marker":"after_commit_before_ack","job_id":1,"message_id":"76a63af4-a5ef-4463-b1fa-b21428de379f","correlation_id":"9278869b-36e9-482c-9e7d-264dd613970b","attempt_no":1} |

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

## Snapshot: W1 đang dừng tại marker after_commit_before_ack (04:00:43.363)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | 76a63af4… | 04:00:40.821 | 04:00:41.189 |

**summaries**: 1 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V1 | 1 | [mock-llm] Tóm tắt V1 (version 1): Bài giảng giới thiệu message broker |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 04:00:40.831 | 04:00:41.192 | SUCCEEDED |  |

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

## Snapshot: khi W1 đang tắt (04:00:46.474)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | 76a63af4… | 04:00:40.821 | 04:00:41.189 |

**summaries**: 1 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V1 | 1 | [mock-llm] Tóm tắt V1 (version 1): Bài giảng giới thiệu message broker |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 04:00:40.831 | 04:00:41.192 | SUCCEEDED |  |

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

## Snapshot: cuối cùng (04:00:49.402)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | 76a63af4… | 04:00:40.821 | 04:00:41.189 |

**summaries**: 1 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V1 | 1 | [mock-llm] Tóm tắt V1 (version 1): Bài giảng giới thiệu message broker |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 04:00:40.831 | 04:00:41.192 | SUCCEEDED |  |
| 1 | 2 | W1 | có | 04:00:47.706 | 04:00:47.710 | DUPLICATE |  |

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
