# F6: Broker dừng rồi chạy lại

- Loại: Demo
- Bắt đầu: 2026-11-17T17:22:15.607Z
- Kết thúc: 2026-11-17T17:22:49.561Z
- Kết quả: **ĐẠT** (15/15 phép kiểm)
- Kết quả mong đợi (theo đề): Khi broker dừng, POST /summaries trả 503; ghi lại job QUEUED không có message (khoảng hở 1). Với 5 job đã nhận trước khi broker dừng, lúc worker đang tắt: sau khi bật lại broker và worker, cả 5 job DONE.

## Các bước

- `17:22:15.609` Bước 1: Chuẩn bị: dữ liệu mới; tắt cả hai worker để message nằm chờ trong queue
- `17:22:21.337` Bước 2: Gửi 5 yêu cầu (V1 … V5) khi worker đang tắt
- `17:22:24.263` Bước 3: Dừng broker: docker compose stop rabbitmq
- `17:22:26.478` Bước 4: Gửi yêu cầu thứ 6 (V6) khi broker đang dừng
- `17:22:27.355` Bước 5: Chạy lại broker: docker compose start rabbitmq
- `17:22:45.461` Bước 6: Bật lại hai worker: docker compose start worker1 worker2
- `17:22:47.910` Bước 7: Snapshot cuối cùng

## Lệnh đã chạy

- `17:22:21.337` `docker compose stop worker1 worker2`
- `17:22:26.463` `docker compose stop rabbitmq`
- `17:22:28.280` `docker compose start rabbitmq`
- `17:22:46.877` `docker compose start worker1 worker2`

## Số đo

| chỉ số | giá trị |
| --- | --- |
| 503_response_ms | 11.4 |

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

## Snapshot: 5 job đã nhận, worker đang tắt (17:22:24.261)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | 0375ff39… | 17:22:21.405 |  |
| 2 | V2 | 1 | QUEUED |  | c3670677… | 17:22:21.466 |  |
| 3 | V3 | 1 | QUEUED |  | 19a82f8f… | 17:22:21.492 |  |
| 4 | V4 | 1 | QUEUED |  | 759e0c36… | 17:22:21.520 |  |
| 5 | V5 | 1 | QUEUED |  | d42bb1a9… | 17:22:21.552 |  |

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

## Snapshot: broker đang dừng (17:22:27.354)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | 0375ff39… | 17:22:21.405 |  |
| 2 | V2 | 1 | QUEUED |  | c3670677… | 17:22:21.466 |  |
| 3 | V3 | 1 | QUEUED |  | 19a82f8f… | 17:22:21.492 |  |
| 4 | V4 | 1 | QUEUED |  | 759e0c36… | 17:22:21.520 |  |
| 5 | V5 | 1 | QUEUED |  | d42bb1a9… | 17:22:21.552 |  |
| 6 | V6 | 1 | QUEUED |  | 5e2e58cd… | 17:22:26.487 |  |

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

## Snapshot: broker vừa chạy lại, worker vẫn tắt (17:22:45.460)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | 0375ff39… | 17:22:21.405 |  |
| 2 | V2 | 1 | QUEUED |  | c3670677… | 17:22:21.466 |  |
| 3 | V3 | 1 | QUEUED |  | 19a82f8f… | 17:22:21.492 |  |
| 4 | V4 | 1 | QUEUED |  | 759e0c36… | 17:22:21.520 |  |
| 5 | V5 | 1 | QUEUED |  | d42bb1a9… | 17:22:21.552 |  |
| 6 | V6 | 1 | QUEUED |  | 5e2e58cd… | 17:22:26.487 |  |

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

## Snapshot: cuối cùng (17:22:49.558)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | 0375ff39… | 17:22:21.405 | 17:22:47.177 |
| 2 | V2 | 1 | DONE |  | c3670677… | 17:22:21.466 | 17:22:47.203 |
| 3 | V3 | 1 | DONE |  | 19a82f8f… | 17:22:21.492 | 17:22:47.517 |
| 4 | V4 | 1 | DONE |  | 759e0c36… | 17:22:21.520 | 17:22:47.527 |
| 5 | V5 | 1 | DONE |  | d42bb1a9… | 17:22:21.552 | 17:22:47.853 |
| 6 | V6 | 1 | QUEUED |  | 5e2e58cd… | 17:22:26.487 |  |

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
| 1 | 1 | W1 | có | 17:22:46.795 | 17:22:47.188 | SUCCEEDED |  |
| 2 | 1 | W2 | có | 17:22:46.833 | 17:22:47.207 | SUCCEEDED |  |
| 3 | 1 | W1 | có | 17:22:47.204 | 17:22:47.520 | SUCCEEDED |  |
| 4 | 1 | W2 | có | 17:22:47.217 | 17:22:47.529 | SUCCEEDED |  |
| 5 | 1 | W1 | có | 17:22:47.542 | 17:22:47.855 | SUCCEEDED |  |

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
