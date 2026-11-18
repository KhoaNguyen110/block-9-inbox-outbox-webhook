# H1: 20 job, hai worker

- Loại: Demo
- Bắt đầu: 2026-11-17T17:20:44.972Z
- Kết thúc: 2026-11-17T17:21:01.956Z
- Kết quả: **ĐẠT** (8/8 phép kiểm)
- Kết quả mong đợi (theo đề): 20 job DONE, 20 bản tóm tắt. Bảng attempts cho thấy cả hai worker đều có xử lý; không job nào có hai lần SUCCEEDED; LLM được gọi 20 lần.

## Các bước

- `17:20:44.975` Bước 1: Chuẩn bị: dữ liệu mới, 2 worker, prefetch = 1, mock-llm trả lời sau 1000 ms
- `17:20:49.417` Bước 2: Gửi 20 yêu cầu liên tiếp (video V1 … V8 lặp lại)
- `17:20:51.421` Bước 3: Chờ cả 20 job DONE
- `17:20:59.907` Bước 4: Snapshot cuối cùng và kiểm tra
- `17:21:01.943` Bước 5: Trả độ trễ mock-llm về mặc định

## Số đo

| chỉ số | giá trị |
| --- | --- |
| accept_ms_avg | 11.3 |
| accept_all_ms | 227 |
| running_queue | {"ready":16,"unacked":2,"consumers":2} |
| total_ms | 10254 |
| single_worker_estimate_ms | 20000 |
| jobs_per_worker | {"W2":10,"W1":10} |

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

## Snapshot: đang chạy (17:20:51.419)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | 69e0af79… | 17:20:49.427 |  |
| 2 | V2 | 1 | QUEUED |  | 044f6bf9… | 17:20:49.448 |  |
| 3 | V3 | 1 | QUEUED |  | 2436e767… | 17:20:49.461 |  |
| 4 | V4 | 1 | QUEUED |  | 12d6d0d8… | 17:20:49.474 |  |
| 5 | V5 | 1 | QUEUED |  | 3ce8f6f3… | 17:20:49.487 |  |
| 6 | V6 | 1 | QUEUED |  | 5d640977… | 17:20:49.499 |  |
| 7 | V7 | 1 | QUEUED |  | ffb6e3c2… | 17:20:49.508 |  |
| 8 | V8 | 1 | QUEUED |  | 65faf65b… | 17:20:49.518 |  |
| 9 | V1 | 2 | QUEUED |  | 576f63ef… | 17:20:49.527 |  |
| 10 | V2 | 2 | QUEUED |  | c529bf97… | 17:20:49.538 |  |
| 11 | V3 | 2 | QUEUED |  | 3853d1ce… | 17:20:49.546 |  |
| 12 | V4 | 2 | QUEUED |  | 6a322278… | 17:20:49.556 |  |
| 13 | V5 | 2 | QUEUED |  | 95bf678d… | 17:20:49.564 |  |
| 14 | V6 | 2 | QUEUED |  | 983a01f5… | 17:20:49.575 |  |
| 15 | V7 | 2 | QUEUED |  | 648bb044… | 17:20:49.587 |  |
| 16 | V8 | 2 | QUEUED |  | a15dcecd… | 17:20:49.596 |  |
| 17 | V1 | 3 | QUEUED |  | e3e91116… | 17:20:49.608 |  |
| 18 | V2 | 3 | QUEUED |  | 648a0cbe… | 17:20:49.619 |  |
| 19 | V3 | 3 | QUEUED |  | dd61c642… | 17:20:49.627 |  |
| 20 | V4 | 3 | QUEUED |  | 8c809d81… | 17:20:49.638 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W2 |  | 17:20:49.439 |  | (đang chạy) |  |
| 2 | 1 | W1 |  | 17:20:49.457 |  | (đang chạy) |  |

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

## Snapshot: cuối cùng (17:21:01.938)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | 69e0af79… | 17:20:49.427 | 17:20:50.451 |
| 2 | V2 | 1 | DONE |  | 044f6bf9… | 17:20:49.448 | 17:20:50.468 |
| 3 | V3 | 1 | DONE |  | 2436e767… | 17:20:49.461 | 17:20:51.476 |
| 4 | V4 | 1 | DONE |  | 12d6d0d8… | 17:20:49.474 | 17:20:51.493 |
| 5 | V5 | 1 | DONE |  | 3ce8f6f3… | 17:20:49.487 | 17:20:52.494 |
| 6 | V6 | 1 | DONE |  | 5d640977… | 17:20:49.499 | 17:20:52.510 |
| 7 | V7 | 1 | DONE |  | ffb6e3c2… | 17:20:49.508 | 17:20:53.514 |
| 8 | V8 | 1 | DONE |  | 65faf65b… | 17:20:49.518 | 17:20:53.529 |
| 9 | V1 | 2 | DONE |  | 576f63ef… | 17:20:49.527 | 17:20:54.535 |
| 10 | V2 | 2 | DONE |  | c529bf97… | 17:20:49.538 | 17:20:54.546 |
| 11 | V3 | 2 | DONE |  | 3853d1ce… | 17:20:49.546 | 17:20:55.557 |
| 12 | V4 | 2 | DONE |  | 6a322278… | 17:20:49.556 | 17:20:55.565 |
| 13 | V5 | 2 | DONE |  | 95bf678d… | 17:20:49.564 | 17:20:56.603 |
| 14 | V6 | 2 | DONE |  | 983a01f5… | 17:20:49.575 | 17:20:56.612 |
| 15 | V7 | 2 | DONE |  | 648bb044… | 17:20:49.587 | 17:20:57.629 |
| 16 | V8 | 2 | DONE |  | a15dcecd… | 17:20:49.596 | 17:20:57.633 |
| 17 | V1 | 3 | DONE |  | e3e91116… | 17:20:49.608 | 17:20:58.657 |
| 18 | V2 | 3 | DONE |  | 648a0cbe… | 17:20:49.619 | 17:20:58.659 |
| 19 | V3 | 3 | DONE |  | dd61c642… | 17:20:49.627 | 17:20:59.677 |
| 20 | V4 | 3 | DONE |  | 8c809d81… | 17:20:49.638 | 17:20:59.681 |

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
| 1 | 1 | W2 |  | 17:20:49.439 | 17:20:50.455 | SUCCEEDED |  |
| 2 | 1 | W1 |  | 17:20:49.457 | 17:20:50.472 | SUCCEEDED |  |
| 3 | 1 | W2 |  | 17:20:50.466 | 17:20:51.478 | SUCCEEDED |  |
| 4 | 1 | W1 |  | 17:20:50.481 | 17:20:51.495 | SUCCEEDED |  |
| 5 | 1 | W2 |  | 17:20:51.485 | 17:20:52.495 | SUCCEEDED |  |
| 6 | 1 | W1 |  | 17:20:51.501 | 17:20:52.512 | SUCCEEDED |  |
| 7 | 1 | W2 |  | 17:20:52.505 | 17:20:53.515 | SUCCEEDED |  |
| 8 | 1 | W1 |  | 17:20:52.520 | 17:20:53.531 | SUCCEEDED |  |
| 9 | 1 | W2 |  | 17:20:53.525 | 17:20:54.537 | SUCCEEDED |  |
| 10 | 1 | W1 |  | 17:20:53.539 | 17:20:54.548 | SUCCEEDED |  |
| 11 | 1 | W2 |  | 17:20:54.546 | 17:20:55.564 | SUCCEEDED |  |
| 12 | 1 | W1 |  | 17:20:54.554 | 17:20:55.569 | SUCCEEDED |  |
| 13 | 1 | W2 |  | 17:20:55.581 | 17:20:56.605 | SUCCEEDED |  |
| 14 | 1 | W1 |  | 17:20:55.583 | 17:20:56.614 | SUCCEEDED |  |
| 15 | 1 | W2 |  | 17:20:56.616 | 17:20:57.633 | SUCCEEDED |  |
| 16 | 1 | W1 |  | 17:20:56.622 | 17:20:57.636 | SUCCEEDED |  |
| 17 | 1 | W2 |  | 17:20:57.643 | 17:20:58.660 | SUCCEEDED |  |
| 18 | 1 | W1 |  | 17:20:57.644 | 17:20:58.661 | SUCCEEDED |  |
| 19 | 1 | W2 |  | 17:20:58.666 | 17:20:59.680 | SUCCEEDED |  |
| 20 | 1 | W1 |  | 17:20:58.668 | 17:20:59.690 | SUCCEEDED |  |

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
