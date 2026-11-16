# F6: Broker dừng rồi chạy lại

- Loại: Demo
- Bắt đầu: 2026-11-16T15:07:25.244Z
- Kết thúc: 2026-11-16T15:07:54.023Z
- Kết quả: **ĐẠT** (15/15 phép kiểm)
- Kết quả mong đợi (theo đề): Khi broker dừng, POST /summaries trả 503; ghi lại job QUEUED không có message (khoảng hở 1). Với 5 job đã nhận trước khi broker dừng, lúc worker đang tắt: sau khi bật lại broker và worker, cả 5 job DONE.

## Các bước

- `15:07:25.247` Bước 1: Chuẩn bị: dữ liệu mới; tắt cả hai worker để message nằm chờ trong queue
- `15:07:30.981` Bước 2: Gửi 5 yêu cầu (V1 … V5) khi worker đang tắt
- `15:07:32.708` Bước 3: Dừng broker: docker compose stop rabbitmq
- `15:07:34.760` Bước 4: Gửi yêu cầu thứ 6 (V6) khi broker đang dừng
- `15:07:35.552` Bước 5: Chạy lại broker: docker compose start rabbitmq
- `15:07:49.968` Bước 6: Bật lại hai worker: docker compose start worker1 worker2
- `15:07:52.349` Bước 7: Snapshot cuối cùng

## Lệnh đã chạy

- `15:07:30.980` `docker compose stop worker1 worker2`
- `15:07:34.749` `docker compose stop rabbitmq`
- `15:07:36.345` `docker compose start rabbitmq`
- `15:07:51.308` `docker compose start worker1 worker2`

## Số đo

| chỉ số | giá trị |
| --- | --- |
| 503_response_ms | 12.1 |

## Phép kiểm

|  | phép kiểm | thực tế | mong đợi |
| --- | --- | --- | --- |
| ✅ | V1: 202 (broker đã xác nhận lưu message) | 202 | 202 |
| ✅ | V2: 202 (broker đã xác nhận lưu message) | 202 | 202 |
| ✅ | V3: 202 (broker đã xác nhận lưu message) | 202 | 202 |
| ✅ | V4: 202 (broker đã xác nhận lưu message) | 202 | 202 |
| ✅ | V5: 202 (broker đã xác nhận lưu message) | 202 | 202 |
| ✅ | Queue summaries có 5 message ready | 5 | 5 |
| ✅ | API trả 503, không hứa khi không có confirm | 503 | 503 |
| ✅ | 503 trả về ngay (dưới 1 giây), không treo chờ broker | true | true |
| ✅ | KHOẢNG HỞ 1: job 6 đã ghi vào DB ở trạng thái QUEUED dù không có message | "QUEUED" | "QUEUED" |
| ✅ | 5 message vẫn còn sau khi broker khởi động lại (durable + persistent) | 5 | 5 |
| ✅ | Cả 5 job nhận trước khi broker dừng đều DONE | ["DONE","DONE","DONE","DONE","DONE"] | ["DONE","DONE","DONE","DONE","DONE"] |
| ✅ | 5 bản tóm tắt | 5 | 5 |
| ✅ | LLM được gọi 5 lần | 5 | 5 |
| ✅ | KHOẢNG HỞ 1 (ghi nhận, không che): job 6 vẫn QUEUED và không worker nào nhận | ["QUEUED",0] | ["QUEUED",0] |
| ✅ | Mọi queue trống | true | true |

## Snapshot: 5 job đã nhận, worker đang tắt (15:07:32.706)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | a3628e31… | 15:07:30.998 |  |
| 2 | V2 | 1 | QUEUED |  | 90aab48d… | 15:07:31.021 |  |
| 3 | V3 | 1 | QUEUED |  | 2a48953f… | 15:07:31.035 |  |
| 4 | V4 | 1 | QUEUED |  | b844f29a… | 15:07:31.047 |  |
| 5 | V5 | 1 | QUEUED |  | 61c2c025… | 15:07:31.059 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

_(trống)_

**videos (bản hiện tại)**

| video | last_version | current_version | current_job_id |
| --- | --- | --- | --- |
| V1 | 1 | 0 |  |
| V2 | 1 | 0 |  |
| V3 | 1 | 0 |  |
| V4 | 1 | 0 |  |
| V5 | 1 | 0 |  |

**queue (RabbitMQ)**

| queue | ready | unacked | consumers |
| --- | --- | --- | --- |
| summaries | 5 | 0 | 0 |
| summaries.retry.1s | 0 | 0 | 0 |
| summaries.retry.3s | 0 | 0 | 0 |
| summaries.retry.9s | 0 | 0 | 0 |
| summaries.dlq | 0 | 0 | 0 |

**mock-llm**: tổng 0 lời gọi; theo job: {}

## Snapshot: broker đang dừng (15:07:35.551)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | a3628e31… | 15:07:30.998 |  |
| 2 | V2 | 1 | QUEUED |  | 90aab48d… | 15:07:31.021 |  |
| 3 | V3 | 1 | QUEUED |  | 2a48953f… | 15:07:31.035 |  |
| 4 | V4 | 1 | QUEUED |  | b844f29a… | 15:07:31.047 |  |
| 5 | V5 | 1 | QUEUED |  | 61c2c025… | 15:07:31.059 |  |
| 6 | V6 | 1 | QUEUED |  | 8b00bb69… | 15:07:34.769 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

_(trống)_

**videos (bản hiện tại)**

| video | last_version | current_version | current_job_id |
| --- | --- | --- | --- |
| V1 | 1 | 0 |  |
| V2 | 1 | 0 |  |
| V3 | 1 | 0 |  |
| V4 | 1 | 0 |  |
| V5 | 1 | 0 |  |
| V6 | 1 | 0 |  |

**queue (RabbitMQ)**: không đọc được, broker đang dừng

**mock-llm**: tổng 0 lời gọi; theo job: {}

## Snapshot: broker vừa chạy lại, worker vẫn tắt (15:07:49.968)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | a3628e31… | 15:07:30.998 |  |
| 2 | V2 | 1 | QUEUED |  | 90aab48d… | 15:07:31.021 |  |
| 3 | V3 | 1 | QUEUED |  | 2a48953f… | 15:07:31.035 |  |
| 4 | V4 | 1 | QUEUED |  | b844f29a… | 15:07:31.047 |  |
| 5 | V5 | 1 | QUEUED |  | 61c2c025… | 15:07:31.059 |  |
| 6 | V6 | 1 | QUEUED |  | 8b00bb69… | 15:07:34.769 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

_(trống)_

**videos (bản hiện tại)**

| video | last_version | current_version | current_job_id |
| --- | --- | --- | --- |
| V1 | 1 | 0 |  |
| V2 | 1 | 0 |  |
| V3 | 1 | 0 |  |
| V4 | 1 | 0 |  |
| V5 | 1 | 0 |  |
| V6 | 1 | 0 |  |

**queue (RabbitMQ)**

| queue | ready | unacked | consumers |
| --- | --- | --- | --- |
| summaries | 5 | 0 | 0 |
| summaries.retry.1s | 0 | 0 | 0 |
| summaries.retry.3s | 0 | 0 | 0 |
| summaries.retry.9s | 0 | 0 | 0 |
| summaries.dlq | 0 | 0 | 0 |

**mock-llm**: tổng 0 lời gọi; theo job: {}

## Snapshot: cuối cùng (15:07:54.018)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | a3628e31… | 15:07:30.998 | 15:07:51.595 |
| 2 | V2 | 1 | DONE |  | 90aab48d… | 15:07:31.021 | 15:07:51.630 |
| 3 | V3 | 1 | DONE |  | 2a48953f… | 15:07:31.035 | 15:07:51.922 |
| 4 | V4 | 1 | DONE |  | b844f29a… | 15:07:31.047 | 15:07:51.949 |
| 5 | V5 | 1 | DONE |  | 61c2c025… | 15:07:31.059 | 15:07:52.245 |
| 6 | V6 | 1 | QUEUED |  | 8b00bb69… | 15:07:34.769 |  |

**summaries**: 5 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V1 | 1 | [mock-llm] Tóm tắt V1 (version 1): Bài giảng giới thiệu message broker |
| 2 | V2 | 1 | [mock-llm] Tóm tắt V2 (version 1): Video giải thích ack, auto-ack, vì  |
| 3 | V3 | 1 | [mock-llm] Tóm tắt V3 (version 1): Nội dung về lỗi tạm thời, lỗi vĩnh  |
| 4 | V4 | 1 | [mock-llm] Tóm tắt V4 (version 1): Hướng dẫn dùng dead letter queue để |
| 5 | V5 | 1 | [mock-llm] Tóm tắt V5 (version 1): Nhiều worker cùng đọc một queue, mỗ |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W2 | có | 15:07:51.241 | 15:07:51.599 | SUCCEEDED |  |
| 2 | 1 | W1 | có | 15:07:51.266 | 15:07:51.632 | SUCCEEDED |  |
| 3 | 1 | W2 | có | 15:07:51.611 | 15:07:51.925 | SUCCEEDED |  |
| 4 | 1 | W1 | có | 15:07:51.640 | 15:07:51.951 | SUCCEEDED |  |
| 5 | 1 | W2 | có | 15:07:51.935 | 15:07:52.247 | SUCCEEDED |  |

**videos (bản hiện tại)**

| video | last_version | current_version | current_job_id |
| --- | --- | --- | --- |
| V1 | 1 | 1 | 1 |
| V2 | 1 | 1 | 2 |
| V3 | 1 | 1 | 3 |
| V4 | 1 | 1 | 4 |
| V5 | 1 | 1 | 5 |
| V6 | 1 | 0 |  |

**queue (RabbitMQ)**

| queue | ready | unacked | consumers |
| --- | --- | --- | --- |
| summaries | 0 | 0 | 2 |
| summaries.retry.1s | 0 | 0 | 0 |
| summaries.retry.3s | 0 | 0 | 0 |
| summaries.retry.9s | 0 | 0 | 0 |
| summaries.dlq | 0 | 0 | 0 |

**mock-llm**: tổng 5 lời gọi; theo job: {"1":1,"2":1,"3":1,"4":1,"5":1}
