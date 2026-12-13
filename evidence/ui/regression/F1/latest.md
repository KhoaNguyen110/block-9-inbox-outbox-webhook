# F1: Tắt worker tại before_llm_call

- Loại: Demo, tắt process thật
- Bắt đầu: 2026-11-19T10:45:42.953Z
- Kết thúc: 2026-11-19T10:45:57.005Z
- Kết quả: **ĐẠT** (11/11 phép kiểm)
- Kết quả mong đợi (theo đề): Khi worker đang tắt: job còn QUEUED, message chờ giao lại, LLM chưa được gọi. Sau khi bật lại: message có cờ redelivered, job DONE, một bản tóm tắt, LLM được gọi 1 lần.

## Các bước

- `10:45:42.954` Bước 1: Chuẩn bị: dữ liệu mới, mọi queue trống; dừng W2 để message chắc chắn đến W1
- `10:45:46.291` Bước 2: Chạy lại W1 với marker PAUSE_AT=before_llm_call
- `10:45:48.503` Bước 3: Gửi yêu cầu: POST /summaries {video_id: "V1"}
- `10:45:48.516` Bước 4: Chờ W1 chạy tới marker before_llm_call
- `10:45:49.935` Bước 5: Tắt W1 THẬT: docker compose kill worker1 (SIGKILL, không chạy catch/finally nào)
- `10:45:50.365` Bước 6: Snapshot khi W1 đang tắt: broker đưa message về ready
- `10:45:52.899` Bước 7: Bật lại W1: docker compose start worker1 (marker chỉ dừng ở lần xử lý đầu, nên lần giao lại chạy thẳng)
- `10:45:54.444` Bước 8: Snapshot cuối cùng
- `10:45:56.015` Bước 9: Đưa hệ thống về cấu hình chuẩn (bỏ marker, bật lại W2)

## Lệnh đã chạy

- `10:45:46.291` `docker compose stop worker2`
- `10:45:47.222` `W1_PAUSE_AT=before_llm_call docker compose up -d --no-deps worker1`
- `10:45:50.365` `docker compose kill worker1`
- `10:45:53.796` `docker compose start worker1`
- `10:45:57.005` `W1_PAUSE_AT= docker compose up -d --no-deps worker1 worker2`

## Số đo

| chỉ số | giá trị |
| --- | --- |
| marker_line | {"ts":"2026-11-19T10:45:48.522Z","svc":"worker-W1","event":"MARKER_REACHED","marker":"before_llm_call","job_id":1,"message_id":"a0e1c9f5-9346-4c79-ab3e-b18db7c8a5dc","correlation_id":"a2c4f482-24ed-4f66-bf87-9b510c64dc81","attempt_no":1} |

## Phép kiểm

|  | phép kiểm | thực tế | mong đợi |
| --- | --- | --- | --- |
| ✅ | POST /summaries trả 202 | 202 | 202 |
| ✅ | Lúc W1 đứng tại marker: message ở trạng thái unacked (W1 đang giữ) | [0,1] | [0,1] |
| ✅ | Job còn QUEUED | "QUEUED" | "QUEUED" |
| ✅ | Message quay về ready, chờ giao lại | 1 | 1 |
| ✅ | LLM chưa được gọi | 0 | 0 |
| ✅ | Chưa có bản tóm tắt | 0 | 0 |
| ✅ | Lần 1 CRASHED, lần 2 SUCCEEDED | ["CRASHED","SUCCEEDED"] | ["CRASHED","SUCCEEDED"] |
| ✅ | Lần 2 có cờ redelivered | true | true |
| ✅ | Job DONE, 1 bản tóm tắt | ["DONE",1] | ["DONE",1] |
| ✅ | LLM được gọi 1 lần | 1 | 1 |
| ✅ | Mọi queue trống | true | true |

## Snapshot: W1 đang dừng tại marker before_llm_call (10:45:49.934)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | a0e1c9f5… | 10:45:48.511 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 10:45:48.518 |  | (đang chạy) |  |

**videos (bản hiện tại)**

| video | last_version | current_version | current_job_id |
| --- | --- | --- | --- |
| V1 | 1 | 0 |  |

**queue (RabbitMQ)**

| queue | ready | unacked | consumers |
| --- | --- | --- | --- |
| summaries | 0 | 1 | 1 |
| summaries.retry.1s | 0 | 0 | 0 |
| summaries.retry.3s | 0 | 0 | 0 |
| summaries.retry.9s | 0 | 0 | 0 |
| summaries.dlq | 0 | 0 | 0 |

**mock-llm**: tổng 0 lời gọi; theo job: {}

## Snapshot: khi W1 đang tắt (10:45:52.899)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | a0e1c9f5… | 10:45:48.511 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 10:45:48.518 |  | (đang chạy) |  |

**videos (bản hiện tại)**

| video | last_version | current_version | current_job_id |
| --- | --- | --- | --- |
| V1 | 1 | 0 |  |

**queue (RabbitMQ)**

| queue | ready | unacked | consumers |
| --- | --- | --- | --- |
| summaries | 1 | 0 | 0 |
| summaries.retry.1s | 0 | 0 | 0 |
| summaries.retry.3s | 0 | 0 | 0 |
| summaries.retry.9s | 0 | 0 | 0 |
| summaries.dlq | 0 | 0 | 0 |

**mock-llm**: tổng 0 lời gọi; theo job: {}

## Snapshot: cuối cùng (10:45:56.014)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | a0e1c9f5… | 10:45:48.511 | 10:45:54.257 |

**summaries**: 1 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V1 | 1 | [mock-llm] Tóm tắt V1 (version 1): Bài giảng giới thiệu message broker |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 10:45:48.518 | 10:45:53.907 | CRASHED |  |
| 1 | 2 | W1 | có | 10:45:53.909 | 10:45:54.259 | SUCCEEDED |  |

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
