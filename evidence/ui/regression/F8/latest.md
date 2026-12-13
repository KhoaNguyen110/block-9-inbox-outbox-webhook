# F8: Tắt worker tại after_llm_before_commit

- Loại: Demo, tắt process thật
- Bắt đầu: 2026-11-19T10:46:11.551Z
- Kết thúc: 2026-11-19T10:46:26.066Z
- Kết quả: **ĐẠT** (10/10 phép kiểm)
- Kết quả mong đợi (theo đề): Sau khi bật lại: message được giao lại, job DONE, một bản tóm tắt, nhưng LLM được gọi 2 lần. Ghi nhận là khoảng hở 3, không chấm là lỗi.

## Các bước

- `10:46:11.552` Bước 1: Chuẩn bị: dữ liệu mới, mọi queue trống; dừng W2 để message chắc chắn đến W1
- `10:46:14.898` Bước 2: Chạy lại W1 với marker PAUSE_AT=after_llm_before_commit
- `10:46:16.953` Bước 3: Gửi yêu cầu: POST /summaries {video_id: "V1"}
- `10:46:16.967` Bước 4: Chờ W1 chạy tới marker after_llm_before_commit
- `10:46:19.255` Bước 5: Tắt W1 THẬT: docker compose kill worker1 (SIGKILL, không chạy catch/finally nào)
- `10:46:19.680` Bước 6: Snapshot khi W1 đang tắt: broker đưa message về ready
- `10:46:21.971` Bước 7: Bật lại W1: docker compose start worker1 (marker chỉ dừng ở lần xử lý đầu, nên lần giao lại chạy thẳng)
- `10:46:23.611` Bước 8: Snapshot cuối cùng
- `10:46:24.949` Bước 9: Đưa hệ thống về cấu hình chuẩn (bỏ marker, bật lại W2)

## Lệnh đã chạy

- `10:46:14.898` `docker compose stop worker2`
- `10:46:15.772` `W1_PAUSE_AT=after_llm_before_commit docker compose up -d --no-deps worker1`
- `10:46:19.680` `docker compose kill worker1`
- `10:46:22.952` `docker compose start worker1`
- `10:46:26.066` `W1_PAUSE_AT= docker compose up -d --no-deps worker1 worker2`

## Số đo

| chỉ số | giá trị |
| --- | --- |
| marker_line | {"ts":"2026-11-19T10:46:17.310Z","svc":"worker-W1","event":"MARKER_REACHED","marker":"after_llm_before_commit","job_id":1,"message_id":"03f7b45e-d096-44fa-ab91-1b80860c189a","correlation_id":"da608cf2-1d1d-4301-8f3d-511405f1f36e","attempt_no":1} |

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

## Snapshot: W1 đang dừng tại marker after_llm_before_commit (10:46:19.254)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | 03f7b45e… | 10:46:16.962 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 10:46:16.970 |  | (đang chạy) |  |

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

## Snapshot: khi W1 đang tắt (10:46:21.971)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | 03f7b45e… | 10:46:16.962 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 10:46:16.970 |  | (đang chạy) |  |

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

## Snapshot: cuối cùng (10:46:24.948)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | 03f7b45e… | 10:46:16.962 | 10:46:23.415 |

**summaries**: 1 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V1 | 1 | [mock-llm] Tóm tắt V1 (version 1): Bài giảng giới thiệu message broker |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 10:46:16.970 | 10:46:23.074 | CRASHED |  |
| 1 | 2 | W1 | có | 10:46:23.076 | 10:46:23.416 | SUCCEEDED |  |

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
