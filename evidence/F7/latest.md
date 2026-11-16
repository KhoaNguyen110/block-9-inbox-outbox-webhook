# F7: Hai yêu cầu tóm tắt lại video V7

- Loại: Test tự động
- Bắt đầu: 2026-11-16T15:05:24.468Z
- Kết thúc: 2026-11-16T15:05:34.300Z
- Kết quả: **ĐẠT** (8/8 phép kiểm)
- Kết quả mong đợi (theo đề): Version 1 xong sau version 2. Cả hai job DONE; GET /videos/V7/summary trả bản của version 2.

## Các bước

- `15:05:24.469` Reset, 2 worker
- `15:05:29.309` Cài độ trễ ở mock-llm: V7 version 1 chậm 3000 ms, version 2 nhanh 1000 ms
- `15:05:29.329` POST /summaries V7 (version 1), rồi ngay sau đó POST /summaries V7 (version 2, đổi tùy chọn)

## Số đo

| chỉ số | giá trị |
| --- | --- |
| done_at_version_1 | "2026-11-16T15:05:32.358Z" |
| done_at_version_2 | "2026-11-16T15:05:30.380Z" |
| workers | {"version_1":"W2","version_2":"W1"} |

## Phép kiểm

|  | phép kiểm | thực tế | mong đợi |
| --- | --- | --- | --- |
| ✅ | Hai lần đều 202, version 1 và 2 | [202,1,202,2] | [202,1,202,2] |
| ✅ | Hai job do hai worker khác nhau xử lý song song | true | true |
| ✅ | Version 1 commit SAU version 2 (thứ tự hoàn tất đảo ngược) | true | true |
| ✅ | Cả hai job DONE | ["DONE","DONE"] | ["DONE","DONE"] |
| ✅ | Mỗi job có bản tóm tắt riêng (2 bản) | 2 | 2 |
| ✅ | GET /videos/V7/summary trả version 2 | 2 | 2 |
| ✅ | Khớp với truy vấn "version lớn nhất đã DONE" | 2 | 2 |
| ✅ | mock-llm được gọi 2 lần | 2 | 2 |

## Snapshot: cuối cùng (15:05:34.289)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V7 | 1 | DONE |  | ff45eb5d… | 15:05:29.335 | 15:05:32.358 |
| 2 | V7 | 2 | DONE |  | d4b2d05a… | 15:05:29.355 | 15:05:30.380 |

**summaries**: 2 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V7 | 1 | [mock-llm] Tóm tắt V7 (version 1): Seminar về kiến trúc hướng sự kiện, |
| 2 | V7 | 2 | [mock-llm] Tóm tắt V7 (version 2): Seminar về kiến trúc hướng sự kiện, |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W2 |  | 15:05:29.344 | 15:05:32.362 | SUCCEEDED |  |
| 2 | 1 | W1 |  | 15:05:29.363 | 15:05:30.385 | SUCCEEDED |  |

**videos (bản hiện tại)**

| video | last_version | current_version | current_job_id |
| --- | --- | --- | --- |
| V7 | 2 | 2 | 2 |

**queue (RabbitMQ)**

| queue | ready | unacked | consumers |
| --- | --- | --- | --- |
| summaries | 0 | 0 | 2 |
| summaries.retry.1s | 0 | 0 | 0 |
| summaries.retry.3s | 0 | 0 | 0 |
| summaries.retry.9s | 0 | 0 | 0 |
| summaries.dlq | 0 | 0 | 0 |

**mock-llm**: tổng 2 lời gọi; theo job: {"1":1,"2":1}
