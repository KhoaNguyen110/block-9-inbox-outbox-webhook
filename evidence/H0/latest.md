# H0: Chạy bình thường

- Loại: Test tự động
- Bắt đầu: 2026-11-17T17:20:13.140Z
- Kết thúc: 2026-11-17T17:20:20.124Z
- Kết quả: **ĐẠT** (8/8 phép kiểm)
- Kết quả mong đợi (theo đề): Client nhận 202 trước khi xử lý xong. Job DONE, 1 bản tóm tắt, 1 lần SUCCEEDED, LLM 1 lần; queue chính và DLQ trống.

## Các bước

- `17:20:13.141` Reset: dữ liệu mới, mọi queue trống, mock-llm không có lỗi, 2 worker đang chạy
- `17:20:17.882` POST /summaries {video_id: "V1"}
- `17:20:17.909` Chờ worker xử lý xong

## Số đo

| chỉ số | giá trị |
| --- | --- |
| response_ms | 17.8 |
| created_to_done_ms | 323 |

## Phép kiểm

|  | phép kiểm | thực tế | mong đợi |
| --- | --- | --- | --- |
| ✅ | POST /summaries trả 202 | 202 | 202 |
| ✅ | Có status_url để hỏi lại | "/summaries/1" | "/summaries/1" |
| ✅ | Hỏi ngay sau 202: job vẫn QUEUED (client không phải chờ xử lý) | "QUEUED" | "QUEUED" |
| ✅ | Job DONE | "DONE" | "DONE" |
| ✅ | Đúng 1 bản tóm tắt | 1 | 1 |
| ✅ | Một lần xử lý SUCCEEDED | ["SUCCEEDED"] | ["SUCCEEDED"] |
| ✅ | mock-llm được gọi 1 lần | 1 | 1 |
| ✅ | Mọi queue trống (ready = 0, unacked = 0) | true | true |

## Snapshot: cuối cùng (17:20:20.121)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | 0023c9b5… | 17:20:17.891 | 17:20:18.214 |

**summaries**: 1 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V1 | 1 | [mock-llm] Tóm tắt V1 (version 1): Bài giảng giới thiệu message broker |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 17:20:17.901 | 17:20:18.220 | SUCCEEDED |  |

**videos (bản hiện tại)**

| video | last_version | current_version | current_job_id |
| --- | --- | --- | --- |
| V1 | 1 | 1 | 1 |

**queue (RabbitMQ)**

| queue | ready | unacked | consumers |
| --- | --- | --- | --- |
| summaries | 0 | 0 | 2 |
| summaries.retry.1s | 0 | 0 | 0 |
| summaries.retry.3s | 0 | 0 | 0 |
| summaries.retry.9s | 0 | 0 | 0 |
| summaries.dlq | 0 | 0 | 0 |

**mock-llm**: tổng 1 lời gọi; theo job: {"1":1}
