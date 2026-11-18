# F7: Hai yêu cầu tóm tắt lại video V7

- Loại: Test tự động
- Bắt đầu: 2026-11-17T17:20:02.667Z
- Kết thúc: 2026-11-17T17:20:12.877Z
- Kết quả: **ĐẠT** (8/8 phép kiểm)
- Kết quả mong đợi (theo đề): Version 1 xong sau version 2. Cả hai job DONE; GET /videos/V7/summary trả bản của version 2.

## Các bước

- `17:20:02.669` Reset, 2 worker
- `17:20:07.725` Cài độ trễ ở mock-llm: V7 version 1 chậm 3000 ms, version 2 nhanh 1000 ms
- `17:20:07.745` POST /summaries V7 (version 1), rồi ngay sau đó POST /summaries V7 (version 2, đổi tùy chọn)

## Số đo

| chỉ số | giá trị |
| --- | --- |
| done_at_version_1 | "2026-11-17T17:20:10.778Z" |
| done_at_version_2 | "2026-11-17T17:20:08.798Z" |
| workers | {"version_1":"W1","version_2":"W2"} |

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

## Snapshot: cuối cùng (17:20:12.857)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V7 | 1 | DONE |  | 56596fcd… | 17:20:07.751 | 17:20:10.778 |
| 2 | V7 | 2 | DONE |  | 3e4a0390… | 17:20:07.775 | 17:20:08.798 |

**summaries**: 2 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V7 | 1 | [mock-llm] Tóm tắt V7 (version 1): Seminar về kiến trúc hướng sự kiện, |
| 2 | V7 | 2 | [mock-llm] Tóm tắt V7 (version 2): Seminar về kiến trúc hướng sự kiện, |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W1 |  | 17:20:07.763 | 17:20:10.780 | SUCCEEDED |  |
| 2 | 1 | W2 |  | 17:20:07.784 | 17:20:08.803 | SUCCEEDED |  |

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
