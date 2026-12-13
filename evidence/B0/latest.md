# B0: Bản đồng bộ để so sánh

- Loại: Đo
- Bắt đầu: 2026-11-19T03:59:43.763Z
- Kết thúc: 2026-11-19T04:00:04.284Z
- Kết quả: **ĐẠT** (3/3 phép kiểm)
- Kết quả mong đợi (theo đề): Thời gian phản hồi của POST /summaries ở bản đồng bộ và bản dùng queue; thời điểm job chuyển sang DONE ở bản dùng queue.

## Các bước

- `03:59:43.767` Bước 1: Chuẩn bị: dữ liệu mới, mock-llm trả lời sau 2000 ms
- `03:59:46.598` Bước 2: V0 đồng bộ: 5 request POST /v0/summaries liên tiếp
- `03:59:56.735` Bước 3: V1 dùng queue: 5 request POST /summaries liên tiếp
- `03:59:56.814` Bước 4: Chờ 5 job của bản queue DONE, đo thời gian từ lúc tạo job đến lúc DONE
- `04:00:04.277` Bước 5: Trả độ trễ mock-llm về mặc định

## Số đo

| chỉ số | giá trị |
| --- | --- |
| latency_ms | 2000 |
| sync_response_ms | [2020,2019,2019,2037,2041] |
| queue_response_ms | [18.5,17.2,13.8,9.7,17.7] |
| queue_created_to_done_ms | [2023,2017,4005,4004,5991] |
| sync_avg_ms | 2027 |
| queue_avg_ms | 15.4 |

## Phép kiểm

|  | phép kiểm | thực tế | mong đợi |
| --- | --- | --- | --- |
| ✅ | Bản đồng bộ: client chờ ít nhất bằng thời gian gọi LLM | true | true |
| ✅ | Bản queue: client nhận 202 nhanh hơn bản đồng bộ ít nhất 10 lần | true | true |
| ✅ | Bản queue: cả 5 job đều DONE | 5 | 5 |

## Snapshot: cuối cùng (04:00:04.276)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | 6f276182… | 03:59:46.602 | 03:59:48.615 |
| 2 | V2 | 1 | DONE |  | b7085442… | 03:59:48.625 | 03:59:50.633 |
| 3 | V3 | 1 | DONE |  | a8d45f45… | 03:59:50.641 | 03:59:52.650 |
| 4 | V4 | 1 | DONE |  | fc56dd3f… | 03:59:52.669 | 03:59:54.682 |
| 5 | V5 | 1 | DONE |  | a139c9f1… | 03:59:54.708 | 03:59:56.728 |
| 6 | V1 | 2 | DONE |  | 78fe18bd… | 03:59:56.743 | 03:59:58.766 |
| 7 | V2 | 2 | DONE |  | 26fcf0b8… | 03:59:56.764 | 03:59:58.782 |
| 8 | V3 | 2 | DONE |  | 7f5ab35c… | 03:59:56.778 | 04:00:00.784 |
| 9 | V4 | 2 | DONE |  | a8681db3… | 03:59:56.791 | 04:00:00.796 |
| 10 | V5 | 2 | DONE |  | 945e9f4a… | 03:59:56.806 | 04:00:02.797 |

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
| 6 | 1 | W2 |  | 03:59:56.753 | 03:59:58.768 | SUCCEEDED |  |
| 7 | 1 | W1 |  | 03:59:56.770 | 03:59:58.783 | SUCCEEDED |  |
| 8 | 1 | W2 |  | 03:59:58.776 | 04:00:00.785 | SUCCEEDED |  |
| 9 | 1 | W1 |  | 03:59:58.787 | 04:00:00.799 | SUCCEEDED |  |
| 10 | 1 | W2 |  | 04:00:00.789 | 04:00:02.800 | SUCCEEDED |  |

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
