# F1: Tắt worker tại before_llm_call

- Loại: Demo, tắt process thật
- Bắt đầu: 2026-11-17T17:21:02.212Z
- Kết thúc: 2026-11-17T17:21:27.631Z
- Kết quả: **ĐẠT** (11/11 phép kiểm)
- Kết quả mong đợi (theo đề): Khi worker đang tắt: job còn QUEUED, message chờ giao lại, LLM chưa được gọi. Sau khi bật lại: message có cờ redelivered, job DONE, một bản tóm tắt, LLM được gọi 1 lần.

## Các bước

- `17:21:02.215` Bước 1: Chuẩn bị: dữ liệu mới, mọi queue trống; dừng W2 để message chắc chắn đến W1
- `17:21:08.147` Bước 2: Chạy lại W1 với marker PAUSE_AT=before_llm_call
- `17:21:13.690` Bước 3: Gửi yêu cầu: POST /summaries {video_id: "V1"}
- `17:21:13.733` Bước 4: Chờ W1 chạy tới marker before_llm_call
- `17:21:16.793` Bước 5: Tắt W1 THẬT: docker compose kill worker1 (SIGKILL, không chạy catch/finally nào)
- `17:21:17.593` Bước 6: Snapshot khi W1 đang tắt: broker đưa message về ready
- `17:21:22.155` Bước 7: Bật lại W1: docker compose start worker1 (marker chỉ dừng ở lần xử lý đầu, nên lần giao lại chạy thẳng)
- `17:21:24.102` Bước 8: Snapshot cuối cùng
- `17:21:25.812` Bước 9: Đưa hệ thống về cấu hình chuẩn (bỏ marker, bật lại W2)

## Lệnh đã chạy

- `17:21:08.147` `docker compose stop worker2`
- `17:21:10.287` `W1_PAUSE_AT=before_llm_call docker compose up -d --no-deps worker1`
- `17:21:17.592` `docker compose kill worker1`
- `17:21:23.445` `docker compose start worker1`
- `17:21:27.631` `W1_PAUSE_AT= docker compose up -d --no-deps worker1 worker2`

## Số đo

| chỉ số | giá trị |
| --- | --- |
| marker_line | {"ts":"2026-11-17T17:21:13.754Z","svc":"worker-W1","event":"MARKER_REACHED","marker":"before_llm_call","job_id":1,"message_id":"1478b0ce-a489-4c0a-888e-3028a6227cb2","correlation_id":"1386badf-5b1e-4343-85c1-ef7df8d7fbc7","attempt_no":1} |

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

## Snapshot: W1 đang dừng tại marker before_llm_call (17:21:16.790)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | 1478b0ce… | 17:21:13.713 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 17:21:13.744 |  | (đang chạy) |  |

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

## Snapshot: khi W1 đang tắt (17:21:22.154)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | 1478b0ce… | 17:21:13.713 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 17:21:13.744 |  | (đang chạy) |  |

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

## Snapshot: cuối cùng (17:21:25.811)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | 1478b0ce… | 17:21:13.713 | 17:21:23.852 |

**summaries**: 1 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V1 | 1 | [mock-llm] Tóm tắt V1 (version 1): Bài giảng giới thiệu message broker |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 17:21:13.744 | 17:21:23.475 | CRASHED |  |
| 1 | 2 | W1 | có | 17:21:23.478 | 17:21:23.856 | SUCCEEDED |  |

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
