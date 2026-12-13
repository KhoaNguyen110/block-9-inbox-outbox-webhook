# B0: Bản đồng bộ để so sánh

- Loại: Đo
- Bắt đầu: 2026-11-19T03:25:51.221Z
- Kết thúc: 2026-11-19T03:26:11.893Z
- Kết quả: **ĐẠT** (3/3 phép kiểm)
- Kết quả mong đợi (theo đề): Thời gian phản hồi của POST /summaries ở bản đồng bộ và bản dùng queue; thời điểm job chuyển sang DONE ở bản dùng queue.

## Các bước

- `03:25:51.223` Bước 1: Chuẩn bị: dữ liệu mới, mock-llm trả lời sau 2000 ms
- `03:25:54.074` Bước 2: V0 đồng bộ: 5 request POST /v0/summaries liên tiếp
- `03:26:04.167` Bước 3: V1 dùng queue: 5 request POST /summaries liên tiếp
- `03:26:04.236` Bước 4: Chờ 5 job của bản queue DONE, đo thời gian từ lúc tạo job đến lúc DONE
- `03:26:11.889` Bước 5: Trả độ trễ mock-llm về mặc định

## Số đo

| chỉ số | giá trị |
| --- | --- |
| latency_ms | 2000 |
| sync_response_ms | [2020,2015,2018,2018,2020] |
| queue_response_ms | [10,19,20.2,11.3,6.5] |
| queue_created_to_done_ms | [2025,2035,4013,4008,6017] |
| sync_avg_ms | 2018 |
| queue_avg_ms | 13.4 |

## Phép kiểm

|  | phép kiểm | thực tế | mong đợi |
| --- | --- | --- | --- |
| ✅ | Bản đồng bộ: client chờ ít nhất bằng thời gian gọi LLM | true | true |
| ✅ | Bản queue: client nhận 202 nhanh hơn bản đồng bộ ít nhất 10 lần | true | true |
| ✅ | Bản queue: cả 5 job đều DONE | 5 | 5 |

## Snapshot: cuối cùng (03:26:11.888)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | 18d6415d… | 03:25:54.080 | 03:25:56.092 |
| 2 | V2 | 1 | DONE |  | 42480929… | 03:25:56.101 | 03:25:58.107 |
| 3 | V3 | 1 | DONE |  | 5b7241da… | 03:25:58.115 | 03:26:00.125 |
| 4 | V4 | 1 | DONE |  | 2e713a5e… | 03:26:00.133 | 03:26:02.142 |
| 5 | V5 | 1 | DONE |  | fd328681… | 03:26:02.151 | 03:26:04.159 |
| 6 | V1 | 2 | DONE |  | b25644b2… | 03:26:04.170 | 03:26:06.195 |
| 7 | V2 | 2 | DONE |  | 22dda6e5… | 03:26:04.183 | 03:26:06.217 |
| 8 | V3 | 2 | DONE |  | 83b13404… | 03:26:04.207 | 03:26:08.220 |
| 9 | V4 | 2 | DONE |  | 9168f35d… | 03:26:04.223 | 03:26:08.231 |
| 10 | V5 | 2 | DONE |  | ce25d32a… | 03:26:04.231 | 03:26:10.248 |

**summaries**: 10 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V1 | 1 | [mock-llm] Tóm tắt V1 (version 1): Bài giảng giới thiệu message broker |
| 2 | V2 | 1 | [mock-llm] Tóm tắt V2 (version 1): Video giải thích ack, auto-ack, vì  |
| 3 | V3 | 1 | [mock-llm] Tóm tắt V3 (version 1): Nội dung về lỗi tạm thời, lỗi vĩnh  |
| 4 | V4 | 1 | [mock-llm] Tóm tắt V4 (version 1): Hướng dẫn dùng dead letter queue để |
| 5 | V5 | 1 | [mock-llm] Tóm tắt V5 (version 1): Nhiều worker cùng đọc một queue, mỗ |
| 6 | V1 | 2 | [mock-llm] Tóm tắt V1 (version 2): Bài giảng giới thiệu message broker |
| 7 | V2 | 2 | [mock-llm] Tóm tắt V2 (version 2): Video giải thích ack, auto-ack, vì  |
| 8 | V3 | 2 | [mock-llm] Tóm tắt V3 (version 2): Nội dung về lỗi tạm thời, lỗi vĩnh  |
| 9 | V4 | 2 | [mock-llm] Tóm tắt V4 (version 2): Hướng dẫn dùng dead letter queue để |
| 10 | V5 | 2 | [mock-llm] Tóm tắt V5 (version 2): Nhiều worker cùng đọc một queue, mỗ |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 6 | 1 | W1 |  | 03:26:04.176 | 03:26:06.199 | SUCCEEDED |  |
| 7 | 1 | W2 |  | 03:26:04.197 | 03:26:06.219 | SUCCEEDED |  |
| 8 | 1 | W1 |  | 03:26:06.209 | 03:26:08.223 | SUCCEEDED |  |
| 9 | 1 | W2 |  | 03:26:06.223 | 03:26:08.234 | SUCCEEDED |  |
| 10 | 1 | W1 |  | 03:26:08.233 | 03:26:10.251 | SUCCEEDED |  |

**videos (bản hiện tại)**

| video | last_version | current_version | current_job_id |
| --- | --- | --- | --- |
| V1 | 2 | 2 | 6 |
| V2 | 2 | 2 | 7 |
| V3 | 2 | 2 | 8 |
| V4 | 2 | 2 | 9 |
| V5 | 2 | 2 | 10 |

**queue (RabbitMQ)**

| queue | ready | unacked | consumers |
| --- | --- | --- | --- |
| summaries | 0 | 0 | 2 |
| summaries.retry.1s | 0 | 0 | 0 |
| summaries.retry.3s | 0 | 0 | 0 |
| summaries.retry.9s | 0 | 0 | 0 |
| summaries.dlq | 0 | 0 | 0 |

**mock-llm**: tổng 10 lời gọi; theo job: {"1":1,"2":1,"3":1,"4":1,"5":1,"6":1,"7":1,"8":1,"9":1,"10":1}
