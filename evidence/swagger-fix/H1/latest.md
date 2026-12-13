# H1: 20 job, hai worker

- Loại: Demo
- Bắt đầu: 2026-11-19T03:26:12.077Z
- Kết thúc: 2026-11-19T03:26:26.994Z
- Kết quả: **ĐẠT** (8/8 phép kiểm)
- Kết quả mong đợi (theo đề): 20 job DONE, 20 bản tóm tắt. Bảng attempts cho thấy cả hai worker đều có xử lý; không job nào có hai lần SUCCEEDED; LLM được gọi 20 lần.

## Các bước

- `03:26:12.079` Bước 1: Chuẩn bị: dữ liệu mới, 2 worker, prefetch = 1, mock-llm trả lời sau 1000 ms
- `03:26:15.225` Bước 2: Gửi 20 yêu cầu liên tiếp (video V1 … V8 lặp lại)
- `03:26:16.341` Bước 3: Chờ cả 20 job DONE
- `03:26:25.471` Bước 4: Snapshot cuối cùng và kiểm tra
- `03:26:26.987` Bước 5: Trả độ trễ mock-llm về mặc định

## Số đo

| chỉ số | giá trị |
| --- | --- |
| accept_ms_avg | 8.1 |
| accept_all_ms | 163 |
| running_queue | {"ready":16,"unacked":2,"consumers":2} |
| total_ms | 10159 |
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

## Snapshot: đang chạy (03:26:16.339)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | 6fdcf4ce… | 03:26:15.230 |  |
| 2 | V2 | 1 | QUEUED |  | 4a4af809… | 03:26:15.243 |  |
| 3 | V3 | 1 | QUEUED |  | 2edbf8df… | 03:26:15.251 |  |
| 4 | V4 | 1 | QUEUED |  | 982c87d5… | 03:26:15.259 |  |
| 5 | V5 | 1 | QUEUED |  | 5c04ca77… | 03:26:15.268 |  |
| 6 | V6 | 1 | QUEUED |  | ca394074… | 03:26:15.275 |  |
| 7 | V7 | 1 | QUEUED |  | 1b937804… | 03:26:15.284 |  |
| 8 | V8 | 1 | QUEUED |  | fdc69ff9… | 03:26:15.292 |  |
| 9 | V1 | 2 | QUEUED |  | aa258079… | 03:26:15.299 |  |
| 10 | V2 | 2 | QUEUED |  | c5a40dde… | 03:26:15.307 |  |
| 11 | V3 | 2 | QUEUED |  | 34f577e9… | 03:26:15.315 |  |
| 12 | V4 | 2 | QUEUED |  | daeaafa5… | 03:26:15.322 |  |
| 13 | V5 | 2 | QUEUED |  | bc6e8bad… | 03:26:15.330 |  |
| 14 | V6 | 2 | QUEUED |  | 39585140… | 03:26:15.338 |  |
| 15 | V7 | 2 | QUEUED |  | 85f7cc92… | 03:26:15.345 |  |
| 16 | V8 | 2 | QUEUED |  | 6cedb4cf… | 03:26:15.354 |  |
| 17 | V1 | 3 | QUEUED |  | 2ff2e72c… | 03:26:15.361 |  |
| 18 | V2 | 3 | QUEUED |  | a7241f05… | 03:26:15.369 |  |
| 19 | V3 | 3 | QUEUED |  | 61dce538… | 03:26:15.376 |  |
| 20 | V4 | 3 | QUEUED |  | 86b85876… | 03:26:15.384 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 03:26:15.237 |  | (đang chạy) |  |
| 2 | 1 | W2 |  | 03:26:15.248 |  | (đang chạy) |  |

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

## Snapshot: cuối cùng (03:26:26.982)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | 6fdcf4ce… | 03:26:15.230 | 03:26:16.247 |
| 2 | V2 | 1 | DONE |  | 4a4af809… | 03:26:15.243 | 03:26:16.255 |
| 3 | V3 | 1 | DONE |  | 2edbf8df… | 03:26:15.251 | 03:26:17.259 |
| 4 | V4 | 1 | DONE |  | 982c87d5… | 03:26:15.259 | 03:26:17.269 |
| 5 | V5 | 1 | DONE |  | 5c04ca77… | 03:26:15.268 | 03:26:18.271 |
| 6 | V6 | 1 | DONE |  | ca394074… | 03:26:15.275 | 03:26:18.281 |
| 7 | V7 | 1 | DONE |  | 1b937804… | 03:26:15.284 | 03:26:19.284 |
| 8 | V8 | 1 | DONE |  | fdc69ff9… | 03:26:15.292 | 03:26:19.293 |
| 9 | V1 | 2 | DONE |  | aa258079… | 03:26:15.299 | 03:26:20.302 |
| 10 | V2 | 2 | DONE |  | c5a40dde… | 03:26:15.307 | 03:26:20.306 |
| 11 | V3 | 2 | DONE |  | 34f577e9… | 03:26:15.315 | 03:26:21.315 |
| 12 | V4 | 2 | DONE |  | daeaafa5… | 03:26:15.322 | 03:26:21.316 |
| 13 | V5 | 2 | DONE |  | bc6e8bad… | 03:26:15.330 | 03:26:22.335 |
| 14 | V6 | 2 | DONE |  | 39585140… | 03:26:15.338 | 03:26:22.331 |
| 15 | V7 | 2 | DONE |  | 85f7cc92… | 03:26:15.345 | 03:26:23.355 |
| 16 | V8 | 2 | DONE |  | 6cedb4cf… | 03:26:15.354 | 03:26:23.356 |
| 17 | V1 | 3 | DONE |  | 2ff2e72c… | 03:26:15.361 | 03:26:24.368 |
| 18 | V2 | 3 | DONE |  | a7241f05… | 03:26:15.369 | 03:26:24.368 |
| 19 | V3 | 3 | DONE |  | 61dce538… | 03:26:15.376 | 03:26:25.389 |
| 20 | V4 | 3 | DONE |  | 86b85876… | 03:26:15.384 | 03:26:25.390 |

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
| 1 | 1 | W1 |  | 03:26:15.237 | 03:26:16.248 | SUCCEEDED |  |
| 2 | 1 | W2 |  | 03:26:15.248 | 03:26:16.257 | SUCCEEDED |  |
| 3 | 1 | W1 |  | 03:26:16.253 | 03:26:17.261 | SUCCEEDED |  |
| 4 | 1 | W2 |  | 03:26:16.260 | 03:26:17.271 | SUCCEEDED |  |
| 5 | 1 | W1 |  | 03:26:17.264 | 03:26:18.273 | SUCCEEDED |  |
| 6 | 1 | W2 |  | 03:26:17.275 | 03:26:18.282 | SUCCEEDED |  |
| 7 | 1 | W1 |  | 03:26:18.279 | 03:26:19.285 | SUCCEEDED |  |
| 8 | 1 | W2 |  | 03:26:18.287 | 03:26:19.295 | SUCCEEDED |  |
| 9 | 1 | W1 |  | 03:26:19.293 | 03:26:20.305 | SUCCEEDED |  |
| 10 | 1 | W2 |  | 03:26:19.299 | 03:26:20.307 | SUCCEEDED |  |
| 11 | 1 | W1 |  | 03:26:20.309 | 03:26:21.316 | SUCCEEDED |  |
| 12 | 1 | W2 |  | 03:26:20.311 | 03:26:21.318 | SUCCEEDED |  |
| 13 | 1 | W1 |  | 03:26:21.323 | 03:26:22.338 | SUCCEEDED |  |
| 14 | 1 | W2 |  | 03:26:21.323 | 03:26:22.336 | SUCCEEDED |  |
| 15 | 1 | W2 |  | 03:26:22.345 | 03:26:23.356 | SUCCEEDED |  |
| 16 | 1 | W1 |  | 03:26:22.347 | 03:26:23.357 | SUCCEEDED |  |
| 17 | 1 | W2 |  | 03:26:23.360 | 03:26:24.371 | SUCCEEDED |  |
| 18 | 1 | W1 |  | 03:26:23.360 | 03:26:24.371 | SUCCEEDED |  |
| 19 | 1 | W1 |  | 03:26:24.380 | 03:26:25.391 | SUCCEEDED |  |
| 20 | 1 | W2 |  | 03:26:24.381 | 03:26:25.391 | SUCCEEDED |  |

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
