# F1: Tắt worker tại before_llm_call

- Loại: Demo, tắt process thật
- Bắt đầu: 2026-11-19T04:00:19.557Z
- Kết thúc: 2026-11-19T04:00:34.540Z
- Kết quả: **ĐẠT** (11/11 phép kiểm)
- Kết quả mong đợi (theo đề): Khi worker đang tắt: job còn QUEUED, message chờ giao lại, LLM chưa được gọi. Sau khi bật lại: message có cờ redelivered, job DONE, một bản tóm tắt, LLM được gọi 1 lần.

## Các bước

- `04:00:19.558` Bước 1: Chuẩn bị: dữ liệu mới, mọi queue trống; dừng W2 để message chắc chắn đến W1
- `04:00:23.148` Bước 2: Chạy lại W1 với marker PAUSE_AT=before_llm_call
- `04:00:25.495` Bước 3: Gửi yêu cầu: POST /summaries {video_id: "V1"}
- `04:00:25.523` Bước 4: Chờ W1 chạy tới marker before_llm_call
- `04:00:27.300` Bước 5: Tắt W1 THẬT: docker compose kill worker1 (SIGKILL, không chạy catch/finally nào)
- `04:00:27.705` Bước 6: Snapshot khi W1 đang tắt: broker đưa message về ready
- `04:00:30.226` Bước 7: Bật lại W1: docker compose start worker1 (marker chỉ dừng ở lần xử lý đầu, nên lần giao lại chạy thẳng)
- `04:00:31.975` Bước 8: Snapshot cuối cùng
- `04:00:33.437` Bước 9: Đưa hệ thống về cấu hình chuẩn (bỏ marker, bật lại W2)

## Lệnh đã chạy

- `04:00:23.147` `docker compose stop worker2`
- `04:00:24.112` `W1_PAUSE_AT=before_llm_call docker compose up -d --no-deps worker1`
- `04:00:27.705` `docker compose kill worker1`
- `04:00:31.318` `docker compose start worker1`
- `04:00:34.540` `W1_PAUSE_AT= docker compose up -d --no-deps worker1 worker2`

## Số đo

| chỉ số | giá trị |
| --- | --- |
| marker_line | {"ts":"2026-11-19T04:00:25.531Z","svc":"worker-W1","event":"MARKER_REACHED","marker":"before_llm_call","job_id":1,"message_id":"5a667fb2-bf43-4720-99af-a47ccd7beb59","correlation_id":"bd4e4b52-32d9-4d43-89a1-6678fcf5cecb","attempt_no":1} |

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

## Snapshot: W1 đang dừng tại marker before_llm_call (04:00:27.298)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | 5a667fb2… | 04:00:25.515 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 04:00:25.527 |  | (đang chạy) |  |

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

## Snapshot: khi W1 đang tắt (04:00:30.225)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | 5a667fb2… | 04:00:25.515 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 04:00:25.527 |  | (đang chạy) |  |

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

## Snapshot: cuối cùng (04:00:33.436)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | 5a667fb2… | 04:00:25.515 | 04:00:31.798 |

**summaries**: 1 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V1 | 1 | [mock-llm] Tóm tắt V1 (version 1): Bài giảng giới thiệu message broker |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 04:00:25.527 | 04:00:31.442 | CRASHED |  |
| 1 | 2 | W1 | có | 04:00:31.445 | 04:00:31.800 | SUCCEEDED |  |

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
