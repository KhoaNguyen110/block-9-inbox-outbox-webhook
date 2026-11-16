# H1: 20 job, hai worker

- Loại: Demo
- Bắt đầu: 2026-11-16T15:06:05.232Z
- Kết thúc: 2026-11-16T15:06:21.908Z
- Kết quả: **ĐẠT** (8/8 phép kiểm)
- Kết quả mong đợi (theo đề): 20 job DONE, 20 bản tóm tắt. Bảng attempts cho thấy cả hai worker đều có xử lý; không job nào có hai lần SUCCEEDED; LLM được gọi 20 lần.

## Các bước

- `15:06:05.235` Bước 1: Chuẩn bị: dữ liệu mới, 2 worker, prefetch = 1, mock-llm trả lời sau 1000 ms
- `15:06:09.979` Bước 2: Gửi 20 yêu cầu liên tiếp (video V1 … V8 lặp lại)
- `15:06:11.841` Bước 3: Chờ cả 20 job DONE
- `15:06:20.310` Bước 4: Snapshot cuối cùng và kiểm tra
- `15:06:21.902` Bước 5: Trả độ trễ mock-llm về mặc định

## Số đo

| chỉ số | giá trị |
| --- | --- |
| accept_ms_avg | 10.8 |
| accept_all_ms | 217 |
| running_queue | {"ready":16,"unacked":2,"consumers":2} |
| total_ms | 10253 |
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

## Snapshot: đang chạy (15:06:11.838)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | 0ef1eac5… | 15:06:09.988 |  |
| 2 | V2 | 1 | QUEUED |  | cc6941f6… | 15:06:10.007 |  |
| 3 | V3 | 1 | QUEUED |  | ffae7a98… | 15:06:10.015 |  |
| 4 | V4 | 1 | QUEUED |  | b8dcb821… | 15:06:10.024 |  |
| 5 | V5 | 1 | QUEUED |  | b0619ead… | 15:06:10.031 |  |
| 6 | V6 | 1 | QUEUED |  | f24c9d43… | 15:06:10.039 |  |
| 7 | V7 | 1 | QUEUED |  | 3efd4b29… | 15:06:10.047 |  |
| 8 | V8 | 1 | QUEUED |  | e9e2a5b9… | 15:06:10.054 |  |
| 9 | V1 | 2 | QUEUED |  | 7b740dca… | 15:06:10.062 |  |
| 10 | V2 | 2 | QUEUED |  | adfa2010… | 15:06:10.070 |  |
| 11 | V3 | 2 | QUEUED |  | fc08f2c7… | 15:06:10.078 |  |
| 12 | V4 | 2 | QUEUED |  | f7251105… | 15:06:10.085 |  |
| 13 | V5 | 2 | QUEUED |  | 35057680… | 15:06:10.094 |  |
| 14 | V6 | 2 | QUEUED |  | bd57e136… | 15:06:10.108 |  |
| 15 | V7 | 2 | QUEUED |  | 99d0a7be… | 15:06:10.126 |  |
| 16 | V8 | 2 | QUEUED |  | 524d07a7… | 15:06:10.143 |  |
| 17 | V1 | 3 | QUEUED |  | 1ca9a773… | 15:06:10.154 |  |
| 18 | V2 | 3 | QUEUED |  | 732eebe1… | 15:06:10.166 |  |
| 19 | V3 | 3 | QUEUED |  | 48eb251d… | 15:06:10.176 |  |
| 20 | V4 | 3 | QUEUED |  | 4ee77954… | 15:06:10.189 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 15:06:09.998 |  | (đang chạy) |  |
| 2 | 1 | W2 |  | 15:06:10.013 |  | (đang chạy) |  |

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

## Snapshot: cuối cùng (15:06:21.900)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | 0ef1eac5… | 15:06:09.988 | 15:06:11.010 |
| 2 | V2 | 1 | DONE |  | cc6941f6… | 15:06:10.007 | 15:06:11.024 |
| 3 | V3 | 1 | DONE |  | ffae7a98… | 15:06:10.015 | 15:06:12.040 |
| 4 | V4 | 1 | DONE |  | b8dcb821… | 15:06:10.024 | 15:06:12.048 |
| 5 | V5 | 1 | DONE |  | b0619ead… | 15:06:10.031 | 15:06:13.056 |
| 6 | V6 | 1 | DONE |  | f24c9d43… | 15:06:10.039 | 15:06:13.065 |
| 7 | V7 | 1 | DONE |  | 3efd4b29… | 15:06:10.047 | 15:06:14.078 |
| 8 | V8 | 1 | DONE |  | e9e2a5b9… | 15:06:10.054 | 15:06:14.084 |
| 9 | V1 | 2 | DONE |  | 7b740dca… | 15:06:10.062 | 15:06:15.100 |
| 10 | V2 | 2 | DONE |  | adfa2010… | 15:06:10.070 | 15:06:15.103 |
| 11 | V3 | 2 | DONE |  | fc08f2c7… | 15:06:10.078 | 15:06:16.124 |
| 12 | V4 | 2 | DONE |  | f7251105… | 15:06:10.085 | 15:06:16.125 |
| 13 | V5 | 2 | DONE |  | 35057680… | 15:06:10.094 | 15:06:17.152 |
| 14 | V6 | 2 | DONE |  | bd57e136… | 15:06:10.108 | 15:06:17.152 |
| 15 | V7 | 2 | DONE |  | 99d0a7be… | 15:06:10.126 | 15:06:18.180 |
| 16 | V8 | 2 | DONE |  | 524d07a7… | 15:06:10.143 | 15:06:18.180 |
| 17 | V1 | 3 | DONE |  | 1ca9a773… | 15:06:10.154 | 15:06:19.209 |
| 18 | V2 | 3 | DONE |  | 732eebe1… | 15:06:10.166 | 15:06:19.220 |
| 19 | V3 | 3 | DONE |  | 48eb251d… | 15:06:10.176 | 15:06:20.230 |
| 20 | V4 | 3 | DONE |  | 4ee77954… | 15:06:10.189 | 15:06:20.240 |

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
| 1 | 1 | W1 |  | 15:06:09.998 | 15:06:11.013 | SUCCEEDED |  |
| 2 | 1 | W2 |  | 15:06:10.013 | 15:06:11.027 | SUCCEEDED |  |
| 3 | 1 | W1 |  | 15:06:11.029 | 15:06:12.041 | SUCCEEDED |  |
| 4 | 1 | W2 |  | 15:06:11.039 | 15:06:12.051 | SUCCEEDED |  |
| 5 | 1 | W1 |  | 15:06:12.049 | 15:06:13.058 | SUCCEEDED |  |
| 6 | 1 | W2 |  | 15:06:12.057 | 15:06:13.067 | SUCCEEDED |  |
| 7 | 1 | W1 |  | 15:06:13.067 | 15:06:14.080 | SUCCEEDED |  |
| 8 | 1 | W2 |  | 15:06:13.077 | 15:06:14.087 | SUCCEEDED |  |
| 9 | 1 | W1 |  | 15:06:14.088 | 15:06:15.102 | SUCCEEDED |  |
| 10 | 1 | W2 |  | 15:06:14.094 | 15:06:15.105 | SUCCEEDED |  |
| 11 | 1 | W1 |  | 15:06:15.113 | 15:06:16.127 | SUCCEEDED |  |
| 12 | 1 | W2 |  | 15:06:15.115 | 15:06:16.128 | SUCCEEDED |  |
| 13 | 1 | W1 |  | 15:06:16.138 | 15:06:17.157 | SUCCEEDED |  |
| 14 | 1 | W2 |  | 15:06:16.139 | 15:06:17.155 | SUCCEEDED |  |
| 15 | 1 | W2 |  | 15:06:17.165 | 15:06:18.182 | SUCCEEDED |  |
| 16 | 1 | W1 |  | 15:06:17.168 | 15:06:18.183 | SUCCEEDED |  |
| 17 | 1 | W2 |  | 15:06:18.191 | 15:06:19.212 | SUCCEEDED |  |
| 18 | 1 | W1 |  | 15:06:18.199 | 15:06:19.222 | SUCCEEDED |  |
| 19 | 1 | W2 |  | 15:06:19.221 | 15:06:20.233 | SUCCEEDED |  |
| 20 | 1 | W1 |  | 15:06:19.231 | 15:06:20.243 | SUCCEEDED |  |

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
