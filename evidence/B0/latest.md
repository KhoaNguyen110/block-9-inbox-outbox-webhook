# B0: Bản đồng bộ để so sánh

- Loại: Đo
- Bắt đầu: 2026-11-17T17:20:21.286Z
- Kết thúc: 2026-11-17T17:20:44.717Z
- Kết quả: **ĐẠT** (3/3 phép kiểm)
- Kết quả mong đợi (theo đề): Thời gian phản hồi của POST /summaries ở bản đồng bộ và bản dùng queue; thời điểm job chuyển sang DONE ở bản dùng queue.

## Các bước

- `17:20:21.288` Bước 1: Chuẩn bị: dữ liệu mới, mock-llm trả lời sau 2000 ms
- `17:20:26.655` Bước 2: V0 đồng bộ: 5 request POST /v0/summaries liên tiếp
- `17:20:36.810` Bước 3: V1 dùng queue: 5 request POST /summaries liên tiếp
- `17:20:36.876` Bước 4: Chờ 5 job của bản queue DONE, đo thời gian từ lúc tạo job đến lúc DONE
- `17:20:44.708` Bước 5: Trả độ trễ mock-llm về mặc định

## Số đo

| chỉ số | giá trị |
| --- | --- |
| latency_ms | 2000 |
| sync_response_ms | [2051,2033,2026,2021,2023] |
| queue_response_ms | [14.1,15.3,15.1,11.1,9] |
| queue_created_to_done_ms | [2027,2026,4022,4016,6020] |
| sync_avg_ms | 2031 |
| queue_avg_ms | 12.9 |

## Phép kiểm

|  | phép kiểm | thực tế | mong đợi |
| --- | --- | --- | --- |
| ✅ | Bản đồng bộ: client chờ ít nhất bằng thời gian gọi LLM | true | true |
| ✅ | Bản queue: client nhận 202 nhanh hơn bản đồng bộ ít nhất 10 lần | true | true |
| ✅ | Bản queue: cả 5 job đều DONE | 5 | 5 |

## Snapshot: cuối cùng (17:20:44.707)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | 7a18069a… | 17:20:26.671 | 17:20:28.703 |
| 2 | V2 | 1 | DONE |  | 36aba984… | 17:20:28.726 | 17:20:30.738 |
| 3 | V3 | 1 | DONE |  | eee77c26… | 17:20:30.753 | 17:20:32.765 |
| 4 | V4 | 1 | DONE |  | bd941d6e… | 17:20:32.778 | 17:20:34.789 |
| 5 | V5 | 1 | DONE |  | 51dcc00e… | 17:20:34.798 | 17:20:36.809 |
| 6 | V1 | 2 | DONE |  | 2310b65a… | 17:20:36.823 | 17:20:38.850 |
| 7 | V2 | 2 | DONE |  | ad363120… | 17:20:36.839 | 17:20:38.864 |
| 8 | V3 | 2 | DONE |  | a87411b0… | 17:20:36.855 | 17:20:40.877 |
| 9 | V4 | 2 | DONE |  | be0d5b66… | 17:20:36.868 | 17:20:40.884 |
| 10 | V5 | 2 | DONE |  | 8fbf8cda… | 17:20:36.878 | 17:20:42.898 |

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
| 6 | 1 | W2 |  | 17:20:36.833 | 17:20:38.853 | SUCCEEDED |  |
| 7 | 1 | W1 |  | 17:20:36.849 | 17:20:38.867 | SUCCEEDED |  |
| 8 | 1 | W2 |  | 17:20:38.864 | 17:20:40.879 | SUCCEEDED |  |
| 9 | 1 | W1 |  | 17:20:38.875 | 17:20:40.887 | SUCCEEDED |  |
| 10 | 1 | W2 |  | 17:20:40.887 | 17:20:42.901 | SUCCEEDED |  |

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
