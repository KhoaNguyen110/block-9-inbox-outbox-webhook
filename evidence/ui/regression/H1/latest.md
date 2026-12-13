# H1: 20 job, hai worker

- Loại: Demo
- Bắt đầu: 2026-11-19T10:45:28.506Z
- Kết thúc: 2026-11-19T10:45:42.771Z
- Kết quả: **ĐẠT** (8/8 phép kiểm)
- Kết quả mong đợi (theo đề): 20 job DONE, 20 bản tóm tắt. Bảng attempts cho thấy cả hai worker đều có xử lý; không job nào có hai lần SUCCEEDED; LLM được gọi 20 lần.

## Các bước

- `10:45:28.508` Bước 1: Chuẩn bị: dữ liệu mới, 2 worker, prefetch = 1, mock-llm trả lời sau 1000 ms
- `10:45:31.295` Bước 2: Gửi 20 yêu cầu liên tiếp (video V1 … V8 lặp lại)
- `10:45:32.564` Bước 3: Chờ cả 20 job DONE
- `10:45:41.527` Bước 4: Snapshot cuối cùng và kiểm tra
- `10:45:42.767` Bước 5: Trả độ trễ mock-llm về mặc định

## Số đo

| chỉ số | giá trị |
| --- | --- |
| accept_ms_avg | 7.9 |
| accept_all_ms | 159 |
| running_queue | {"ready":16,"unacked":2,"consumers":2} |
| total_ms | 10132 |
| single_worker_estimate_ms | 20000 |
| jobs_per_worker | {"W1":10,"W2":10} |

## Phép kiểm

|  | phép kiểm | thực tế | mong đợi |
| --- | --- | --- | --- |
| ✅ | Lúc đang chạy: số message unacked không vượt quá 2 (2 worker × prefetch 1) | true | true |
| ✅ | 20 job DONE | 20 | 20 |
| ✅ | 20 bản tóm tắt | 20 | 20 |
| ✅ | Cả hai worker đều có xử lý | ["W1","W2"] | ["W1","W2"] |
| ✅ | Không job nào có hai lần SUCCEEDED | true | true |
| ✅ | LLM được gọi 20 lần | 20 | 20 |
| ✅ | Mọi queue trống | true | true |
| ✅ | Hai worker chạy song song: tổng thời gian dưới 70% thời gian một worker | true | true |

## Snapshot: đang chạy (10:45:32.563)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | 9ba26c0e… | 10:45:31.299 |  |
| 2 | V2 | 1 | QUEUED |  | 4f803725… | 10:45:31.309 |  |
| 3 | V3 | 1 | QUEUED |  | ebabd67f… | 10:45:31.316 |  |
| 4 | V4 | 1 | QUEUED |  | 3dd876eb… | 10:45:31.323 |  |
| 5 | V5 | 1 | QUEUED |  | 57e36da9… | 10:45:31.332 |  |
| 6 | V6 | 1 | QUEUED |  | a23886a5… | 10:45:31.340 |  |
| 7 | V7 | 1 | QUEUED |  | 2bff277f… | 10:45:31.348 |  |
| 8 | V8 | 1 | QUEUED |  | ed60bcd2… | 10:45:31.356 |  |
| 9 | V1 | 2 | QUEUED |  | 1a591141… | 10:45:31.366 |  |
| 10 | V2 | 2 | QUEUED |  | 271f5dfa… | 10:45:31.373 |  |
| 11 | V3 | 2 | QUEUED |  | 27f82229… | 10:45:31.380 |  |
| 12 | V4 | 2 | QUEUED |  | 98b1dbeb… | 10:45:31.389 |  |
| 13 | V5 | 2 | QUEUED |  | fda19a7a… | 10:45:31.396 |  |
| 14 | V6 | 2 | QUEUED |  | 8fbabedf… | 10:45:31.403 |  |
| 15 | V7 | 2 | QUEUED |  | 70f5c22a… | 10:45:31.411 |  |
| 16 | V8 | 2 | QUEUED |  | 20c2fa98… | 10:45:31.419 |  |
| 17 | V1 | 3 | QUEUED |  | c301a665… | 10:45:31.427 |  |
| 18 | V2 | 3 | QUEUED |  | 28104ba7… | 10:45:31.434 |  |
| 19 | V3 | 3 | QUEUED |  | 4f1350bf… | 10:45:31.441 |  |
| 20 | V4 | 3 | QUEUED |  | e320bbb3… | 10:45:31.448 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 10:45:31.305 |  | (đang chạy) |  |
| 2 | 1 | W2 |  | 10:45:31.313 |  | (đang chạy) |  |

**videos (bản hiện tại)**

| video | last_version | current_version | current_job_id |
| --- | --- | --- | --- |
| V1 | 3 | 0 |  |
| V2 | 3 | 0 |  |
| V3 | 3 | 0 |  |
| V4 | 3 | 0 |  |
| V5 | 2 | 0 |  |
| V6 | 2 | 0 |  |
| V7 | 2 | 0 |  |
| V8 | 2 | 0 |  |

**queue (RabbitMQ)**

| queue | ready | unacked | consumers |
| --- | --- | --- | --- |
| summaries | 16 | 2 | 2 |
| summaries.retry.1s | 0 | 0 | 0 |
| summaries.retry.3s | 0 | 0 | 0 |
| summaries.retry.9s | 0 | 0 | 0 |
| summaries.dlq | 0 | 0 | 0 |

**mock-llm**: tổng 4 lời gọi; theo job: {"1":1,"2":1,"3":1,"4":1}

## Snapshot: cuối cùng (10:45:42.765)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | 9ba26c0e… | 10:45:31.299 | 10:45:32.315 |
| 2 | V2 | 1 | DONE |  | 4f803725… | 10:45:31.309 | 10:45:32.323 |
| 3 | V3 | 1 | DONE |  | ebabd67f… | 10:45:31.316 | 10:45:33.328 |
| 4 | V4 | 1 | DONE |  | 3dd876eb… | 10:45:31.323 | 10:45:33.336 |
| 5 | V5 | 1 | DONE |  | 57e36da9… | 10:45:31.332 | 10:45:34.342 |
| 6 | V6 | 1 | DONE |  | a23886a5… | 10:45:31.340 | 10:45:34.349 |
| 7 | V7 | 1 | DONE |  | 2bff277f… | 10:45:31.348 | 10:45:35.352 |
| 8 | V8 | 1 | DONE |  | ed60bcd2… | 10:45:31.356 | 10:45:35.359 |
| 9 | V1 | 2 | DONE |  | 1a591141… | 10:45:31.366 | 10:45:36.364 |
| 10 | V2 | 2 | DONE |  | 271f5dfa… | 10:45:31.373 | 10:45:36.370 |
| 11 | V3 | 2 | DONE |  | 27f82229… | 10:45:31.380 | 10:45:37.378 |
| 12 | V4 | 2 | DONE |  | 98b1dbeb… | 10:45:31.389 | 10:45:37.381 |
| 13 | V5 | 2 | DONE |  | fda19a7a… | 10:45:31.396 | 10:45:38.397 |
| 14 | V6 | 2 | DONE |  | 8fbabedf… | 10:45:31.403 | 10:45:38.398 |
| 15 | V7 | 2 | DONE |  | 70f5c22a… | 10:45:31.411 | 10:45:39.408 |
| 16 | V8 | 2 | DONE |  | 20c2fa98… | 10:45:31.419 | 10:45:39.408 |
| 17 | V1 | 3 | DONE |  | c301a665… | 10:45:31.427 | 10:45:40.421 |
| 18 | V2 | 3 | DONE |  | 28104ba7… | 10:45:31.434 | 10:45:40.422 |
| 19 | V3 | 3 | DONE |  | 4f1350bf… | 10:45:31.441 | 10:45:41.431 |
| 20 | V4 | 3 | DONE |  | e320bbb3… | 10:45:31.448 | 10:45:41.431 |

**summaries**: 20 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V1 | 1 | [mock-llm] Tóm tắt V1 (version 1): Bài giảng giới thiệu message broker |
| 2 | V2 | 1 | [mock-llm] Tóm tắt V2 (version 1): Video giải thích ack, auto-ack, vì  |
| 3 | V3 | 1 | [mock-llm] Tóm tắt V3 (version 1): Nội dung về lỗi tạm thời, lỗi vĩnh  |
| 4 | V4 | 1 | [mock-llm] Tóm tắt V4 (version 1): Hướng dẫn dùng dead letter queue để |
| 5 | V5 | 1 | [mock-llm] Tóm tắt V5 (version 1): Nhiều worker cùng đọc một queue, mỗ |
| 6 | V6 | 1 | [mock-llm] Tóm tắt V6 (version 1): Thứ tự giao khác thứ tự commit; giữ |
| 7 | V7 | 1 | [mock-llm] Tóm tắt V7 (version 1): Seminar về kiến trúc hướng sự kiện, |
| 8 | V8 | 1 | [mock-llm] Tóm tắt V8 (version 1): Tổng kết tám quy tắc và ba khoảng h |
| 9 | V1 | 2 | [mock-llm] Tóm tắt V1 (version 2): Bài giảng giới thiệu message broker |
| 10 | V2 | 2 | [mock-llm] Tóm tắt V2 (version 2): Video giải thích ack, auto-ack, vì  |
| 11 | V3 | 2 | [mock-llm] Tóm tắt V3 (version 2): Nội dung về lỗi tạm thời, lỗi vĩnh  |
| 12 | V4 | 2 | [mock-llm] Tóm tắt V4 (version 2): Hướng dẫn dùng dead letter queue để |
| 13 | V5 | 2 | [mock-llm] Tóm tắt V5 (version 2): Nhiều worker cùng đọc một queue, mỗ |
| 14 | V6 | 2 | [mock-llm] Tóm tắt V6 (version 2): Thứ tự giao khác thứ tự commit; giữ |
| 15 | V7 | 2 | [mock-llm] Tóm tắt V7 (version 2): Seminar về kiến trúc hướng sự kiện, |
| 16 | V8 | 2 | [mock-llm] Tóm tắt V8 (version 2): Tổng kết tám quy tắc và ba khoảng h |
| 17 | V1 | 3 | [mock-llm] Tóm tắt V1 (version 3): Bài giảng giới thiệu message broker |
| 18 | V2 | 3 | [mock-llm] Tóm tắt V2 (version 3): Video giải thích ack, auto-ack, vì  |
| 19 | V3 | 3 | [mock-llm] Tóm tắt V3 (version 3): Nội dung về lỗi tạm thời, lỗi vĩnh  |
| 20 | V4 | 3 | [mock-llm] Tóm tắt V4 (version 3): Hướng dẫn dùng dead letter queue để |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 10:45:31.305 | 10:45:32.317 | SUCCEEDED |  |
| 2 | 1 | W2 |  | 10:45:31.313 | 10:45:32.325 | SUCCEEDED |  |
| 3 | 1 | W1 |  | 10:45:32.321 | 10:45:33.329 | SUCCEEDED |  |
| 4 | 1 | W2 |  | 10:45:32.329 | 10:45:33.338 | SUCCEEDED |  |
| 5 | 1 | W1 |  | 10:45:33.337 | 10:45:34.343 | SUCCEEDED |  |
| 6 | 1 | W2 |  | 10:45:33.342 | 10:45:34.350 | SUCCEEDED |  |
| 7 | 1 | W1 |  | 10:45:34.347 | 10:45:35.354 | SUCCEEDED |  |
| 8 | 1 | W2 |  | 10:45:34.355 | 10:45:35.360 | SUCCEEDED |  |
| 9 | 1 | W1 |  | 10:45:35.359 | 10:45:36.365 | SUCCEEDED |  |
| 10 | 1 | W2 |  | 10:45:35.365 | 10:45:36.371 | SUCCEEDED |  |
| 11 | 1 | W1 |  | 10:45:36.370 | 10:45:37.381 | SUCCEEDED |  |
| 12 | 1 | W2 |  | 10:45:36.375 | 10:45:37.384 | SUCCEEDED |  |
| 13 | 1 | W1 |  | 10:45:37.390 | 10:45:38.399 | SUCCEEDED |  |
| 14 | 1 | W2 |  | 10:45:37.392 | 10:45:38.399 | SUCCEEDED |  |
| 15 | 1 | W1 |  | 10:45:38.401 | 10:45:39.409 | SUCCEEDED |  |
| 16 | 1 | W2 |  | 10:45:38.402 | 10:45:39.410 | SUCCEEDED |  |
| 17 | 1 | W1 |  | 10:45:39.414 | 10:45:40.422 | SUCCEEDED |  |
| 18 | 1 | W2 |  | 10:45:39.415 | 10:45:40.423 | SUCCEEDED |  |
| 19 | 1 | W1 |  | 10:45:40.426 | 10:45:41.432 | SUCCEEDED |  |
| 20 | 1 | W2 |  | 10:45:40.426 | 10:45:41.432 | SUCCEEDED |  |

**videos (bản hiện tại)**

| video | last_version | current_version | current_job_id |
| --- | --- | --- | --- |
| V1 | 3 | 3 | 17 |
| V2 | 3 | 3 | 18 |
| V3 | 3 | 3 | 19 |
| V4 | 3 | 3 | 20 |
| V5 | 2 | 2 | 13 |
| V6 | 2 | 2 | 14 |
| V7 | 2 | 2 | 15 |
| V8 | 2 | 2 | 16 |

**queue (RabbitMQ)**

| queue | ready | unacked | consumers |
| --- | --- | --- | --- |
| summaries | 0 | 0 | 2 |
| summaries.retry.1s | 0 | 0 | 0 |
| summaries.retry.3s | 0 | 0 | 0 |
| summaries.retry.9s | 0 | 0 | 0 |
| summaries.dlq | 0 | 0 | 0 |

**mock-llm**: tổng 20 lời gọi; theo job: {"1":1,"2":1,"3":1,"4":1,"5":1,"6":1,"7":1,"8":1,"9":1,"10":1,"11":1,"12":1,"13":1,"14":1,"15":1,"16":1,"17":1,"18":1,"19":1,"20":1}
