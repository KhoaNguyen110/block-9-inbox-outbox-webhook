# F2: LLM trả 429 hai lần đầu

- Loại: Test tự động
- Bắt đầu: 2026-11-17T17:19:12.988Z
- Kết thúc: 2026-11-17T17:19:24.722Z
- Kết quả: **ĐẠT** (9/9 phép kiểm)
- Kết quả mong đợi (theo đề): Ba lần xử lý: hai TRANSIENT_ERROR, một SUCCEEDED. Khoảng cách giữa các lần đúng policy (1 s, 3 s). Một bản tóm tắt; LLM được gọi 3 lần.

## Các bước

- `17:19:12.990` Reset
- `17:19:18.016` Cài lỗi ở mock-llm: video V1 trả 429 cho 2 lời gọi đầu
- `17:19:18.039` POST /summaries {video_id: "V1"}
- `17:19:18.077` Chờ job DONE (sau 2 lần thử lại có khoảng chờ)

## Số đo

| chỉ số | giá trị |
| --- | --- |
| retry_gaps_s | [1.01,3.02] |

## Phép kiểm

|  | phép kiểm | thực tế | mong đợi |
| --- | --- | --- | --- |
| ✅ | POST /summaries trả 202 | 202 | 202 |
| ✅ | Thứ tự kết quả các lần xử lý | ["TRANSIENT_ERROR","TRANSIENT_ERROR","SUCCEEDED"] | ["TRANSIENT_ERROR","TRANSIENT_ERROR","SUCCEEDED"] |
| ✅ | Mã lỗi của hai lần đầu | ["LLM_429","LLM_429"] | ["LLM_429","LLM_429"] |
| ✅ | Cùng một message_id cho cả 3 lần | 1 | 1 |
| ✅ | Khoảng chờ lần 1→2 trong [1.0 s, 1.8 s] | true | true |
| ✅ | Khoảng chờ lần 2→3 trong [3.0 s, 3.8 s] | true | true |
| ✅ | Đúng 1 bản tóm tắt | 1 | 1 |
| ✅ | mock-llm được gọi 3 lần (mỗi lần thử là một lời gọi) | 3 | 3 |
| ✅ | Mọi queue trống | true | true |

## Snapshot: cuối cùng (17:19:24.716)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | 09004dc3… | 17:19:18.075 | 17:19:22.587 |

**summaries**: 1 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V1 | 1 | [mock-llm] Tóm tắt V1 (version 1): Bài giảng giới thiệu message broker |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W2 |  | 17:19:18.094 | 17:19:18.173 | TRANSIENT_ERROR | LLM_429 |
| 1 | 2 | W1 |  | 17:19:19.187 | 17:19:19.259 | TRANSIENT_ERROR | LLM_429 |
| 1 | 3 | W2 |  | 17:19:22.274 | 17:19:22.590 | SUCCEEDED |  |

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

**mock-llm**: tổng 3 lời gọi; theo job: {"1":3}
