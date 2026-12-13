# F8: Tắt worker tại after_llm_before_commit

- Loại: Demo, tắt process thật
- Bắt đầu: 2026-11-19T04:00:50.780Z
- Kết thúc: 2026-11-19T04:01:06.534Z
- Kết quả: **ĐẠT** (10/10 phép kiểm)
- Kết quả mong đợi (theo đề): Sau khi bật lại: message được giao lại, job DONE, một bản tóm tắt, nhưng LLM được gọi 2 lần. Ghi nhận là khoảng hở 3, không chấm là lỗi.

## Các bước

- `04:00:50.781` Bước 1: Chuẩn bị: dữ liệu mới, mọi queue trống; dừng W2 để message chắc chắn đến W1
- `04:00:54.387` Bước 2: Chạy lại W1 với marker PAUSE_AT=after_llm_before_commit
- `04:00:56.865` Bước 3: Gửi yêu cầu: POST /summaries {video_id: "V1"}
- `04:00:56.901` Bước 4: Chờ W1 chạy tới marker after_llm_before_commit
- `04:00:59.379` Bước 5: Tắt W1 THẬT: docker compose kill worker1 (SIGKILL, không chạy catch/finally nào)
- `04:00:59.803` Bước 6: Snapshot khi W1 đang tắt: broker đưa message về ready
- `04:01:02.266` Bước 7: Bật lại W1: docker compose start worker1 (marker chỉ dừng ở lần xử lý đầu, nên lần giao lại chạy thẳng)
- `04:01:03.873` Bước 8: Snapshot cuối cùng
- `04:01:05.445` Bước 9: Đưa hệ thống về cấu hình chuẩn (bỏ marker, bật lại W2)

## Lệnh đã chạy

- `04:00:54.386` `docker compose stop worker2`
- `04:00:55.345` `W1_PAUSE_AT=after_llm_before_commit docker compose up -d --no-deps worker1`
- `04:00:59.803` `docker compose kill worker1`
- `04:01:03.234` `docker compose start worker1`
- `04:01:06.534` `W1_PAUSE_AT= docker compose up -d --no-deps worker1 worker2`

## Số đo

| chỉ số | giá trị |
| --- | --- |
| marker_line | {"ts":"2026-11-19T04:00:57.250Z","svc":"worker-W1","event":"MARKER_REACHED","marker":"after_llm_before_commit","job_id":1,"message_id":"60b1a65f-6290-413a-91b3-f1e0aa9ef3bd","correlation_id":"4abb6ffe-4b54-4c89-bb84-f870fd806e3c","attempt_no":1} |

## Phép kiểm

|  | phép kiểm | thực tế | mong đợi |
| --- | --- | --- | --- |
| ✅ | POST /summaries trả 202 | 202 | 202 |
| ✅ | Lúc W1 đứng tại marker: message ở trạng thái unacked (W1 đang giữ) | [0,1] | [0,1] |
| ✅ | Job còn QUEUED (chưa commit) | "QUEUED" | "QUEUED" |
| ✅ | Chưa có bản tóm tắt | 0 | 0 |
| ✅ | Message quay về ready | 1 | 1 |
| ✅ | Nhưng LLM ĐÃ được gọi 1 lần (lời gọi đã gửi ra ngoài) | 1 | 1 |
| ✅ | Lần 1 CRASHED, lần 2 SUCCEEDED | ["CRASHED","SUCCEEDED"] | ["CRASHED","SUCCEEDED"] |
| ✅ | Job DONE, 1 bản tóm tắt (UNIQUE vẫn giữ DB đúng) | ["DONE",1] | ["DONE",1] |
| ✅ | KHOẢNG HỞ 3: LLM được gọi 2 lần (ghi nhận, không che) | 2 | 2 |
| ✅ | Mọi queue trống | true | true |

## Snapshot: W1 đang dừng tại marker after_llm_before_commit (04:00:59.378)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | 60b1a65f… | 04:00:56.893 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 04:00:56.903 |  | (đang chạy) |  |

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

**mock-llm**: tổng 1 lời gọi; theo job: {"1":1}

## Snapshot: khi W1 đang tắt (04:01:02.266)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | 60b1a65f… | 04:00:56.893 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 04:00:56.903 |  | (đang chạy) |  |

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

**mock-llm**: tổng 1 lời gọi; theo job: {"1":1}

## Snapshot: cuối cùng (04:01:05.444)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | 60b1a65f… | 04:00:56.893 | 04:01:03.700 |

**summaries**: 1 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V1 | 1 | [mock-llm] Tóm tắt V1 (version 1): Bài giảng giới thiệu message broker |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 04:00:56.903 | 04:01:03.358 | CRASHED |  |
| 1 | 2 | W1 | có | 04:01:03.360 | 04:01:03.702 | SUCCEEDED |  |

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

**mock-llm**: tổng 2 lời gọi; theo job: {"1":2}
