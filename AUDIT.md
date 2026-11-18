# AUDIT · Đối chiếu yêu cầu ↔ hiện thực ↔ bằng chứng

Nguồn yêu cầu: bộ slide "Message broker và xử lý bất đồng bộ" (Block 8), phần E (slide 17–20), bảng quy tắc (slide 16), câu hỏi kết thúc (slide 21), và yêu cầu nộp bài của thầy. Ký hiệu: ✅ đã đáp ứng · 🟡 đáp ứng một phần, có ghi chú.

## 1. Yêu cầu nộp bài

| Yêu cầu | Hiện thực | Bằng chứng |
| --- | --- | --- |
| ✅ Mã nguồn | `services/`, `shared/`, `db/`, `tests/`, `scripts/`, `docker-compose.yml`, `Dockerfile`, `rabbitmq/` | `npm run up`, `npm run evidence:all` |
| ✅ Data | `data/seed.sql` (9 video, V9 không có âm thanh), `data/README.md` | `evidence/` (dữ liệu đo được) |
| ✅ README.md hướng dẫn triển khai | `README.md` | Đã làm theo README trên bản giải nén sạch |
| ✅ REPORT.md giải thích lựa chọn ("chọn … vì …, không chọn … vì …") | `REPORT.md` §4 (20 lựa chọn), §5 (bảng tóm tắt); ví dụ của thầy: stack §4.3, Swagger §4.19, logging/ELK §4.20 | — |
| ✅ REPORT.html: slide có sẵn + slide giải thích | `REPORT.html` = 19 slide thuyết trình (`docs/slides.html`) + phần bổ sung (`report/extra-slides.html`) + giải thích từng slide (`report/notes.json`), dựng bằng `npm run report` | Mở offline; nút 📖 Đọc tài liệu |

## 2. Kiến trúc bài thực hành (slide 17)

| Yêu cầu | Hiện thực | Bằng chứng |
| --- | --- | --- |
| ✅ API trả 202 hoặc 503 | `services/api/index.js` (`POST /summaries`) | H0 (202), F6 (503) |
| ✅ RabbitMQ: `summaries` (durable), `summaries.retry` (chờ hết TTL rồi về `summaries`), `summaries.dlq` | `shared/topology.js`: `summaries`, `summaries.retry.1s/.3s/.9s` (ba queue cùng vai trò `summaries.retry`, xem REPORT §4.10), `summaries.dlq`; tất cả durable | `tests/unit/topology.test.js`; F2, F3, F4 |
| ✅ Worker W1, W2 | `worker1`, `worker2` trong `docker-compose.yml` | H1 (10/10) |
| ✅ PostgreSQL: `videos`, `jobs`, `summaries UNIQUE(job_id)`, `processing_attempts`; V9 không có âm thanh | `db/001_schema.sql`, `data/seed.sql` | F3, F5 |
| ✅ mock-llm: độ trễ, 429, 503, timeout, bộ đếm | `services/mock-llm/index.js` | F2, F4, F7, F8 |
| ✅ Điểm gây lỗi: `llm: 429 N lần`, `llm: 503 kéo dài`, `V9 không âm thanh` | `POST /admin/faults` (mock-llm), V9 trong seed | F2, F4, F3 |
| ✅ Marker: `before_llm_call`, `after_llm_before_commit`, `after_commit_before_ack` | `services/worker/markers.js`, biến `PAUSE_AT` | F1, F8, F5 |
| ✅ Test và script của nhóm: gọi API, đọc DB, đếm message, đếm lời gọi LLM | `tests/helpers/stack.js` (`snapshot`, `queueStats` qua `rabbitmqctl`, `mock.calls`) | mọi `evidence/<ca>/latest.md` |
| ✅ Không gọi LLM thật, không API key | Worker chỉ gọi `MOCK_LLM_URL` | `shared/llm.js` |
| ✅ Chỉ mở cổng loopback | Mọi cổng `127.0.0.1:…` | `docker compose ps` |
| ✅ Dùng RabbitMQ nên không cần bảng đối chiếu broker | — | — |

## 3. Contract (slide 18)

| Contract | Route / hiện thực | Bằng chứng |
| --- | --- | --- |
| ✅ `POST /summaries`: ghi job QUEUED kèm version tăng dần theo video, publish `SummarizeVideo`, chờ confirm rồi trả 202 kèm `job_id`, `message_id`, `status_url`; broker không nhận hoặc quá thời gian chờ → 503 | `createJob` + `POST /summaries`; `CONFIRM_TIMEOUT_MS=5000` | H0, F6, F7 (version 1, 2) |
| ✅ `GET /summaries/:job_id`: QUEUED / DONE / DEAD_LETTERED, kèm bản tóm tắt | Như contract | H0, F3 |
| ✅ `GET /summaries/:job_id/attempts`: `message_id`, lần thứ mấy, worker, giao lại, giờ bắt đầu/kết thúc, kết quả, loại lỗi | Như contract (+ danh sách replay) | F1, F4, F5 |
| ✅ `GET /videos/:video_id/summary`: bản có version lớn nhất đã DONE | Con trỏ `current_job_id` chỉ cập nhật khi version mới hơn | F7 (đối chiếu với truy vấn trực tiếp) |
| ✅ Replay theo `message_id`: lấy khỏi DLQ, giữ `message_id`, về queue chính, job → QUEUED, ghi lần replay | `POST /admin/dlq/:message_id/replay` (+ `GET /admin/dlq` để xem) | F4 |
| ✅ `GET /health`; mock-llm cho đọc số lần được gọi theo `job_id` | `GET /health` (API, DB, broker, mock-llm, từng worker); `GET /admin/calls?job_id=` | — |
| ✅ Message `SummarizeVideo`: `message_id` (API sinh, không đổi), `job_id`, `video_id`, `version`, `correlation_id`, `created_at`, tùy chọn; không chứa nội dung video | `const message` trong `POST /summaries`; schema `SummarizeVideo` trong `docs/openapi.yaml` | `tests/unit/openapi.test.js` khóa trường |
| ✅ Mỗi lần xử lý có một kết quả: SUCCEEDED, TRANSIENT_ERROR, PERMANENT_ERROR, DUPLICATE, CRASHED | `CHECK` trên `processing_attempts.outcome` | F1–F8 |
| ✅ Số lần xử lý đếm từ `processing_attempts` theo `message_id`, không trong RAM | `openAttempt` | F4 |
| ✅ Đổi tên route được, giữ ý nghĩa | Không đổi tên route nào của contract; route replay đặt là `/admin/dlq/:message_id/replay` | `docs/openapi.yaml` |

## 4. Bốn phiên bản (slide 19)

| Yêu cầu | Hiện thực | Bằng chứng |
| --- | --- | --- |
| ✅ V0: bản đồng bộ, đo 5 request liên tiếp, lưu B0 | `POST /v0/summaries`, `scripts/b0-measure.js` | `evidence/B0` |
| ✅ V1: chờ confirm rồi 202, broker lỗi 503 | `POST /summaries` | H0, F6 |
| ✅ V1: tắt auto-ack; commit bản tóm tắt và trạng thái job rồi mới ack | `noAck: false`, bước 6 → bước 7 | F1, F5 |
| ✅ V1: ghi mỗi lần xử lý; 2 worker; chỉ cập nhật bản hiện tại khi version mới hơn | `openAttempt`; `worker1`, `worker2`; bước 6 | H1, F7 |
| ✅ V2: phân loại theo loại lỗi, không theo nội dung thông báo | `shared/errors.js` | `tests/unit/errors.test.js`, F2, F3 |
| ✅ V2: chờ 1, 3, 9 s; tối đa 4 lần, đếm trong DB | 3 queue TTL; `MAX_ATTEMPTS=4` | F2, F4 (khoảng chờ đo được) |
| ✅ V2: DLQ lưu đủ thông tin lỗi; replay giữ `message_id` | Header `x-error-*`, `x-attempts`, `x-correlation-id`; `replay.js` | F3, F4 |
| ✅ V3: tắt worker tại 3 marker (tắt process thật) | `PAUSE_AT` + `docker compose kill` (SIGKILL) | F1, F5, F8 |
| ✅ V3: khởi động lại broker khi còn message đang chờ | `docker compose stop/start rabbitmq` với 5 message ready | F6 |
| ✅ V3: chỉ ra job QUEUED không có message; ghi bộ đếm mock-llm ở F8 | Job 6 ở F6; `llm` trong snapshot F8 | F6, F8 |
| ✅ Ném exception không tính là tắt process; không che bằng thử lại trong RAM | Không có retry trong RAM ở API; marker không bọc `try/catch` | `AGENTS.md`, REPORT §4.5, §4.16 |

## 5. Tám quy tắc (slide 16)

| # | Quy tắc | Ca | Kết quả |
| --- | --- | --- | --- |
| ✅ 1 | 202 sau publisher confirm; durable + persistent; không confirm → 503 | F6 | 503 sau ≈ 11 ms; 5 message còn sau khởi động lại |
| ✅ 2 | Tắt auto-ack; ack sau commit | F1 | Không mất việc; LLM 1 |
| ✅ 3 | Chỉ xử lý khi QUEUED; UNIQUE(job_id); nhận lại → DUPLICATE, ack | F5, H1 | DUPLICATE; không job nào 2 SUCCEEDED |
| ✅ 4 | Chờ 1, 3, 9 s; không nack requeue | F2 | ≈ 1,01 / 3,02 s |
| ✅ 5 | Đếm trong `processing_attempts`, tối đa 4 | F4 | 4 lần rồi DLQ |
| ✅ 6 | Vĩnh viễn / hết lượt → DEAD_LETTERED + DLQ kèm loại lỗi, số lần, `correlation_id` | F3, F4 | Header DLQ đủ trường |
| ✅ 7 | Replay giữ `message_id` | F4 | Lần 5 cùng `message_id` |
| ✅ 8 | Giữ thứ tự theo video bằng version | F7 | Bản hiện tại version 2 |

## 6. Kết quả mong đợi và bằng chứng (slide 20)

| Yêu cầu | Hiện thực | Bằng chứng |
| --- | --- | --- |
| ✅ Mỗi ca chạy trên dữ liệu mới | `reset()` đầu mỗi ca | — |
| ✅ Test tự động H0, F2, F3, F4, F7 | `tests/integration/*.test.js` | `evidence/test-output.txt` |
| ✅ Demo H1, F1, F5, F6, F8 | `scripts/demo/*.js` (chạy tay hoặc `--auto`) | `evidence/<ca>/latest.md` |
| ✅ Snapshot `jobs`, `summaries`, `processing_attempts` | `snapshot()` | mọi `latest.md` |
| ✅ Số message ready và unacked ở từng queue | `rabbitmqctl list_queues` (5 queue) | mọi `latest.md` |
| ✅ Số lần mock-llm được gọi | `GET /admin/calls` | mọi `latest.md` |
| ✅ Marker, lệnh tắt và bật process, thời điểm | Mục "Các bước" và "Lệnh đã chạy" kèm giờ | F1, F5, F6, F8 |
| ✅ Bảng cấu hình (giá trị prefetch nhóm chọn) | `docs/CONFIG.md` (prefetch = 1) | — |

## 7. Câu hỏi kết thúc (slide 21)

✅ Trả lời đủ 8 câu ở REPORT.md §11, mỗi câu dẫn tới tình huống làm bằng chứng.

## 8. Ghi chú về chỗ đề để ngỏ

| Chỗ để ngỏ | Quyết định | Ở đâu |
| --- | --- | --- |
| 🟡 Một queue `summaries.retry` cho ba mức chờ | Ba queue TTL cố định, cùng vai trò | REPORT §4.10 |
| 🟡 "Tối đa 4 lần" nhưng F4 cần lần 5 sau replay | Trần 4 lần tính từ lần replay gần nhất; số thứ tự liên tục | REPORT §4.11 |
| 🟡 Khoảng hở 2 | Ghi nhận trong báo cáo; chưa có ca tái hiện | REPORT §9.1, §10.1 |
