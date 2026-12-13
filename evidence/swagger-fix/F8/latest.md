# F8: Tắt worker tại after_llm_before_commit

- Loại: Demo, tắt process thật
- Bắt đầu: 2026-11-19T03:26:57.390Z
- Kết thúc: 2026-11-19T03:27:12.860Z
- Kết quả: **ĐẠT** (10/10 phép kiểm)
- Kết quả mong đợi (theo đề): Sau khi bật lại: message được giao lại, job DONE, một bản tóm tắt, nhưng LLM được gọi 2 lần. Ghi nhận là khoảng hở 3, không chấm là lỗi.

## Các bước

- `03:26:57.392` Bước 1: Chuẩn bị: dữ liệu mới, mọi queue trống; dừng W2 để message chắc chắn đến W1
- `03:27:00.957` Bước 2: Chạy lại W1 với marker PAUSE_AT=after_llm_before_commit
- `03:27:03.144` Bước 3: Gửi yêu cầu: POST /summaries {video_id: "V1"}
- `03:27:03.162` Bước 4: Chờ W1 chạy tới marker after_llm_before_commit
- `03:27:05.533` Bước 5: Tắt W1 THẬT: docker compose kill worker1 (SIGKILL, không chạy catch/finally nào)
- `03:27:06.001` Bước 6: Snapshot khi W1 đang tắt: broker đưa message về ready
- `03:27:08.371` Bước 7: Bật lại W1: docker compose start worker1 (marker chỉ dừng ở lần xử lý đầu, nên lần giao lại chạy thẳng)
- `03:27:10.087` Bước 8: Snapshot cuối cùng
- `03:27:11.711` Bước 9: Đưa hệ thống về cấu hình chuẩn (bỏ marker, bật lại W2)

## Lệnh đã chạy

- `03:27:00.957` `docker compose stop worker2`
- `03:27:01.926` `W1_PAUSE_AT=after_llm_before_commit docker compose up -d --no-deps worker1`
- `03:27:06.001` `docker compose kill worker1`
- `03:27:09.431` `docker compose start worker1`
- `03:27:12.859` `W1_PAUSE_AT= docker compose up -d --no-deps worker1 worker2`

## Số đo

| chỉ số | giá trị |
| --- | --- |
| marker_line | {"ts":"2026-11-19T03:27:03.506Z","svc":"worker-W1","event":"MARKER_REACHED","marker":"after_llm_before_commit","job_id":1,"message_id":"788a58d8-a776-4c3d-8b23-c3665da83038","correlation_id":"3eb27601-574b-4db8-8824-f1539041b14d","attempt_no":1} |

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

## Snapshot: W1 đang dừng tại marker after_llm_before_commit (03:27:05.531)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | 788a58d8… | 03:27:03.154 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 03:27:03.163 |  | (đang chạy) |  |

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

## Snapshot: khi W1 đang tắt (03:27:08.370)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | 788a58d8… | 03:27:03.154 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 03:27:03.163 |  | (đang chạy) |  |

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

## Snapshot: cuối cùng (03:27:11.711)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | 788a58d8… | 03:27:03.154 | 03:27:09.926 |

**summaries**: 1 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V1 | 1 | [mock-llm] Tóm tắt V1 (version 1): Bài giảng giới thiệu message broker |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 03:27:03.163 | 03:27:09.567 | CRASHED |  |
| 1 | 2 | W1 | có | 03:27:09.569 | 03:27:09.931 | SUCCEEDED |  |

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
