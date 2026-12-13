# B0: Bản đồng bộ để so sánh

- Loại: Đo
- Bắt đầu: 2026-11-19T10:45:07.574Z
- Kết thúc: 2026-11-19T10:45:28.320Z
- Kết quả: **ĐẠT** (3/3 phép kiểm)
- Kết quả mong đợi (theo đề): Thời gian phản hồi của POST /summaries ở bản đồng bộ và bản dùng queue; thời điểm job chuyển sang DONE ở bản dùng queue.

## Các bước

- `10:45:07.576` Bước 1: Chuẩn bị: dữ liệu mới, mock-llm trả lời sau 2000 ms
- `10:45:10.533` Bước 2: V0 đồng bộ: 5 request POST /v0/summaries liên tiếp
- `10:45:20.627` Bước 3: V1 dùng queue: 5 request POST /summaries liên tiếp
- `10:45:20.663` Bước 4: Chờ 5 job của bản queue DONE, đo thời gian từ lúc tạo job đến lúc DONE
- `10:45:28.316` Bước 5: Trả độ trễ mock-llm về mặc định

## Số đo

| chỉ số | giá trị |
| --- | --- |
| latency_ms | 2000 |
| sync_response_ms | [2020,2018,2018,2018,2019] |
| queue_response_ms | [8.1,7.1,6.8,6,6.7] |
| queue_created_to_done_ms | [2014,2013,4016,4021,6018] |
| sync_avg_ms | 2019 |
| queue_avg_ms | 6.9 |

## Phép kiểm

|  | phép kiểm | thực tế | mong đợi |
| --- | --- | --- | --- |
| ✅ | Bản đồng bộ: client chờ ít nhất bằng thời gian gọi LLM | true | true |
| ✅ | Bản queue: client nhận 202 nhanh hơn bản đồng bộ ít nhất 10 lần | true | true |
| ✅ | Bản queue: cả 5 job đều DONE | 5 | 5 |

## Snapshot: cuối cùng (10:45:28.316)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | de169620… | 10:45:10.538 | 10:45:12.550 |
| 2 | V2 | 1 | DONE |  | 9cf1bd39… | 10:45:12.559 | 10:45:14.568 |
| 3 | V3 | 1 | DONE |  | 3dcdc4dc… | 10:45:14.578 | 10:45:16.587 |
| 4 | V4 | 1 | DONE |  | 13de5c84… | 10:45:16.595 | 10:45:18.605 |
| 5 | V5 | 1 | DONE |  | 06c952e4… | 10:45:18.614 | 10:45:20.622 |
| 6 | V1 | 2 | DONE |  | b9498bcd… | 10:45:20.630 | 10:45:22.644 |
| 7 | V2 | 2 | DONE |  | f7e55823… | 10:45:20.638 | 10:45:22.651 |
| 8 | V3 | 2 | DONE |  | d919a27c… | 10:45:20.645 | 10:45:24.661 |
| 9 | V4 | 2 | DONE |  | f34c1627… | 10:45:20.652 | 10:45:24.672 |
| 10 | V5 | 2 | DONE |  | d8a33d5b… | 10:45:20.658 | 10:45:26.676 |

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
| 6 | 1 | W1 |  | 10:45:20.635 | 10:45:22.646 | SUCCEEDED |  |
| 7 | 1 | W2 |  | 10:45:20.642 | 10:45:22.654 | SUCCEEDED |  |
| 8 | 1 | W1 |  | 10:45:22.653 | 10:45:24.663 | SUCCEEDED |  |
| 9 | 1 | W2 |  | 10:45:22.661 | 10:45:24.674 | SUCCEEDED |  |
| 10 | 1 | W1 |  | 10:45:24.667 | 10:45:26.677 | SUCCEEDED |  |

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
