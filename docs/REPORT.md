# Báo cáo kết quả · Block 8

Dịch vụ tóm tắt video bằng LLM qua message queue. Bằng chứng đầy đủ của lần chạy gần nhất: [evidence/SUMMARY.md](../evidence/SUMMARY.md) và `evidence/<CA>/latest.md`. Tái lập toàn bộ: `npm run up` rồi `npm run evidence:all`.

## 1. Kết quả tổng quan

**11/11 tình huống đạt, 109/109 phép kiểm.** Số mili giây dưới đây là của một lần chạy, các lần sau lệch nhau một chút; các con số đếm (lần xử lý, bản tóm tắt, message, lời gọi LLM) luôn giống nhau.

| Ca | Tình huống | Loại | Mong đợi (theo đề) | Thực tế đo được |
|---|---|---|---|---|
| B0 | Bản đồng bộ để so sánh | Đo | Thời gian phản hồi hai bản; thời điểm DONE ở bản queue | V0: trung bình **≈ 2 037 ms**/request (LLM giả 2 s). Queue: **≈ 11,7 ms**/request. Tạo → DONE: 2,0 · 2,0 · 4,0 · 4,0 · 6,0 s |
| H0 | Chạy bình thường | Test tự động | 202 trước khi xong; DONE, 1 bản, 1 SUCCEEDED, LLM 1, queue trống | 202 sau vài chục ms; hỏi ngay vẫn QUEUED; DONE sau ≈ 330 ms; 1 bản; [SUCCEEDED]; LLM 1; 5 queue 0/0 |
| H1 | 20 job, hai worker | Demo | 20 DONE, 20 bản, cả hai worker, không job nào 2 SUCCEEDED, LLM 20 | 20 DONE, 20 bản; W1 = 10, W2 = 10; xong sau ≈ 10,2 s (một worker ≥ 20 s); lúc chạy `summaries` 16 ready / 2 unacked; LLM 20 |
| F1 | Tắt worker tại `before_llm_call` | Demo, tắt thật | Khi tắt: QUEUED, message chờ, LLM 0. Sau: redelivered, DONE, 1 bản, LLM 1 | Khi tắt: QUEUED, `summaries` 1/0, LLM 0. Sau: [CRASHED, SUCCEEDED (redelivered)], 1 bản, LLM 1 |
| F2 | LLM trả 429 hai lần đầu | Test tự động | 2 TRANSIENT + 1 SUCCEEDED, đúng policy, 1 bản, LLM 3 | [TRANSIENT_ERROR LLM_429 ×2, SUCCEEDED]; chờ ≈ 1,01 s và 3,01 s; 1 bản; LLM 3 |
| F3 | V9 không có âm thanh | Test tự động | 1 PERMANENT, không thử lại, LLM 0, DEAD_LETTERED, DLQ đủ trường | [PERMANENT_ERROR NO_AUDIO]; LLM 0; DEAD_LETTERED; DLQ 1 message với `x-error-type`, `x-error-code`, `x-attempts=1`, `x-correlation-id`, `message_id` |
| F4 | 503 kéo dài, rồi replay | Test tự động | 4 TRANSIENT, DEAD_LETTERED, DLQ; replay cùng message_id → DONE, 1 bản, DLQ trống | 4 × TRANSIENT_ERROR LLM_503, chờ ≈ 1,01 / 3,01 / 9,02 s; DLQ 1 (`x-attempts=4`, `MAX_ATTEMPTS`); replay → lần 5 SUCCEEDED, cùng message_id; 1 bản; DLQ 0; LLM 5; `replays` 1 dòng |
| F5 | Tắt worker tại `after_commit_before_ack` | Demo, tắt thật | Đã có bản tóm tắt; sau: giao lại, DUPLICATE, vẫn 1 bản, LLM 1, đã ack | Khi tắt: DONE, 1 bản, `summaries` 1/0, LLM 1. Sau: [SUCCEEDED, DUPLICATE (redelivered)], 1 bản, LLM 1, queue trống |
| F6 | Broker dừng rồi chạy lại | Demo | Broker dừng → 503; job QUEUED không có message (khoảng hở 1); 5 job nhận trước → DONE | 5 × 202, `summaries` 5/0; `docker compose stop rabbitmq` → 503 sau ≈ 12 ms, job 6 QUEUED; `start rabbitmq` → vẫn 5/0; bật worker → 5 DONE, LLM 5; job 6 vẫn QUEUED, 0 lần xử lý |
| F7 | Hai yêu cầu tóm tắt lại V7 | Test tự động | v1 xong sau v2; cả hai DONE; bản hiện tại v2 | v1 (W2, LLM 3 s) commit sau v2 (W1, LLM 1 s); 2 DONE, 2 bản; `GET /videos/V7/summary` → version 2 (khớp truy vấn "version lớn nhất đã DONE"); LLM 2 |
| F8 | Tắt worker tại `after_llm_before_commit` | Demo, tắt thật | Giao lại, DONE, 1 bản, LLM 2 (khoảng hở 3) | Khi tắt: QUEUED, 0 bản, LLM 1. Sau: [CRASHED, SUCCEEDED], 1 bản, **LLM 2** |

Lệnh tắt và bật process ở F1, F5, F8: `docker compose kill worker1` (SIGKILL) và `docker compose start worker1`; ở F6: `docker compose stop rabbitmq` và `docker compose start rabbitmq`. Thời điểm từng lệnh nằm trong mục "Lệnh đã chạy" của `evidence/<CA>/latest.md`.

## 2. Cấu hình

Xem [CONFIG.md](CONFIG.md). Điểm chính: **prefetch = 1**; retry 1, 3, 9 s qua ba queue TTL cố định; tối đa 4 lần tính từ lần replay gần nhất; publisher confirm chờ tối đa 5 s; mọi queue durable, mọi message persistent; mọi cổng chỉ mở trên 127.0.0.1.

## 3. Các chỗ đề để ngỏ và quyết định của nhóm

| Chỗ để ngỏ | Quyết định | Lý do |
|---|---|---|
| "Tối đa 4 lần" nhưng F4 cần lần 5 sau replay | Trần 4 lần tính từ lần replay gần nhất; số thứ tự đánh liên tục | Giữ được cả quy tắc 5 lẫn yêu cầu replay; lịch sử liền mạch |
| Một queue `summaries.retry` cho ba mức chờ | Ba queue `summaries.retry.1s/.3s/.9s`, TTL cố định | TTL theo từng message trong một queue gây chặn đầu hàng |
| Ghi `CRASHED` khi process đã chết | Lần giao lại đánh dấu lần dở trước là CRASHED | Process chết không tự ghi được; lần xử lý mở bằng transaction riêng nên luôn có dấu vết |
| Lấy đúng `message_id` khỏi DLQ | `basic.get` lần lượt, giữ chưa ack, chuyển đúng message, trả lại các message khác | RabbitMQ không có lệnh lấy theo id |
| Health của worker | Nhịp tim trong bảng `worker_heartbeats` mỗi 5 s | Worker không mở cổng HTTP |
| Lỗi không phân loại được | Coi là tạm thời | Có trần 4 lần nên cuối cùng vẫn vào DLQ; sửa bug xong thì replay |
| Đếm message cho snapshot | `rabbitmqctl list_queues` | Số liệu của management HTTP API với queue rảnh có thể cũ |

## 4. Khoảng hở ghi nhận

| # | Mô tả | Bằng chứng | Hướng xử lý |
|---|---|---|---|
| 1 | API ghi job rồi publish thất bại (broker dừng hoặc API sập): job QUEUED không có message | F6: job 6 QUEUED, 0 lần xử lý | Transactional outbox (Block 9) |
| 2 | Worker ghi DEAD_LETTERED rồi sập trước khi đưa message vào DLQ | Không có ca kiểm | Outbox hoặc đối soát định kỳ |
| 3 | Worker sập sau khi gọi LLM, trước commit: LLM bị gọi lại | F8: mock-llm đếm 2 | Idempotency key phía nhà cung cấp |

Thêm một khe nhỏ: worker sập giữa lúc publish bản sao sang queue retry và lúc ack bản gốc thì có hai bản cùng `message_id`; trạng thái job và `UNIQUE(job_id)` đảm bảo không có bản tóm tắt thứ hai.

## 5. Tài liệu liên quan

- [NGUYEN-LY-VA-LUA-CHON.md](NGUYEN-LY-VA-LUA-CHON.md): nguyên lý và lý do từng lựa chọn.
- [SPEC.md](SPEC.md): contract, 7 bước của worker, 8 quy tắc và vị trí trong code.
- [HUONG-DAN-DEMO.md](HUONG-DAN-DEMO.md), [KICH-BAN-THUYET-TRINH.md](KICH-BAN-THUYET-TRINH.md), [slides.html](slides.html).
