# B0: Bản đồng bộ để so sánh

- Loại: Đo
- Bắt đầu: 2026-11-16T15:05:41.794Z
- Kết thúc: 2026-11-16T15:06:04.923Z
- Kết quả: **ĐẠT** (3/3 phép kiểm)
- Kết quả mong đợi (theo đề): Thời gian phản hồi của POST /summaries ở bản đồng bộ và bản dùng queue; thời điểm job chuyển sang DONE ở bản dùng queue.

## Các bước

- `15:05:41.797` Bước 1: Chuẩn bị: dữ liệu mới, mock-llm trả lời sau 2000 ms
- `15:05:46.542` Bước 2: V0 đồng bộ: 5 request POST /v0/summaries liên tiếp
- `15:05:56.683` Bước 3: V1 dùng queue: 5 request POST /summaries liên tiếp
- `15:05:56.735` Bước 4: Chờ 5 job của bản queue DONE, đo thời gian từ lúc tạo job đến lúc DONE
- `15:06:04.915` Bước 5: Trả độ trễ mock-llm về mặc định

## Số đo

| chỉ số | giá trị |
| --- | --- |
| latency_ms | 2000 |
| sync_response_ms | [2029,2032,2030,2027,2022] |
| queue_response_ms | [12.1,13.2,9.9,8.1,7.4] |
| queue_created_to_done_ms | [2021,2017,4020,4015,6023] |
| sync_avg_ms | 2028 |
| queue_avg_ms | 10.1 |

## Phép kiểm

|  | phép kiểm | thực tế | mong đợi |
| --- | --- | --- | --- |
| ✅ | Bản đồng bộ: client chờ ít nhất bằng thời gian gọi LLM | true | true |
| ✅ | Bản queue: client nhận 202 nhanh hơn bản đồng bộ ít nhất 10 lần | true | true |
| ✅ | Bản queue: cả 5 job đều DONE | 5 | 5 |

## Snapshot: cuối cùng (15:06:04.914)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | cfdbdb3a… | 15:05:46.558 | 15:05:48.570 |
| 2 | V2 | 1 | DONE |  | ee70666c… | 15:05:48.587 | 15:05:50.599 |
| 3 | V3 | 1 | DONE |  | 8c6cd2aa… | 15:05:50.622 | 15:05:52.636 |
| 4 | V4 | 1 | DONE |  | b0db1da1… | 15:05:52.647 | 15:05:54.659 |
| 5 | V5 | 1 | DONE |  | fc0bfbb7… | 15:05:54.675 | 15:05:56.683 |
| 6 | V1 | 2 | DONE |  | 5c2f79ee… | 15:05:56.697 | 15:05:58.717 |
| 7 | V2 | 2 | DONE |  | 1fb662a1… | 15:05:56.709 | 15:05:58.727 |
| 8 | V3 | 2 | DONE |  | 1a2211cf… | 15:05:56.722 | 15:06:00.742 |
| 9 | V4 | 2 | DONE |  | 3d0500e7… | 15:05:56.731 | 15:06:00.747 |
| 10 | V5 | 2 | DONE |  | e331be3b… | 15:05:56.739 | 15:06:02.762 |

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
| 6 | 1 | W1 |  | 15:05:56.705 | 15:05:58.720 | SUCCEEDED |  |
| 7 | 1 | W2 |  | 15:05:56.717 | 15:05:58.730 | SUCCEEDED |  |
| 8 | 1 | W1 |  | 15:05:58.732 | 15:06:00.744 | SUCCEEDED |  |
| 9 | 1 | W2 |  | 15:05:58.738 | 15:06:00.749 | SUCCEEDED |  |
| 10 | 1 | W1 |  | 15:06:00.753 | 15:06:02.764 | SUCCEEDED |  |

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
