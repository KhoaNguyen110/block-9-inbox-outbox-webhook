# Block 8 · Tóm tắt video bằng LLM qua message queue

Bài thực hành môn Web Nâng Cao, Block 8 (message broker và xử lý bất đồng bộ).
API nhận yêu cầu tóm tắt video, trả `202` sau khi RabbitMQ xác nhận đã lưu message; hai worker xử lý nền, gọi một LLM giả (`mock-llm`), có retry 1 s / 3 s / 9 s, DLQ, replay, và chứng minh 11 tình huống bằng dữ liệu.

## Chạy trong 3 lệnh

Cần: Docker Desktop (đang chạy), Node.js 22.

```bash
npm install
npm run up
npm run evidence:all
```

- `npm run up` build image và chạy 6 service: `postgres`, `rabbitmq`, `mock-llm`, `api`, `worker1`, `worker2`. Mọi cổng chỉ mở trên `127.0.0.1`.
- `npm run evidence:all` chạy cả 11 ca (5 test tự động, B0, 5 demo ở chế độ tự động), ghi bằng chứng vào `evidence/`, tổng hợp ở [evidence/SUMMARY.md](evidence/SUMMARY.md), rồi cập nhật số liệu cho slide.

| Cổng | Dịch vụ |
|---|---|
| `127.0.0.1:3000` | API |
| `127.0.0.1:4000` | mock-llm |
| `127.0.0.1:5672` | RabbitMQ (AMQP) |
| `127.0.0.1:15672` | Giao diện quản trị RabbitMQ (user `app`, mật khẩu `app`) |
| `127.0.0.1:55432` | PostgreSQL (user `app`, mật khẩu `app`, db `app`) |

## Chạy từng phần

| Lệnh | Việc |
|---|---|
| `npm test` | 5 test tự động: H0, F2, F3, F4, F7 |
| `npm run test:h0` · `npm run test:retry` · `npm run test:f7` | Chạy riêng H0 · F2 + F3 + F4 · F7 (dùng khi demo) |
| `npm run b0` | Đo B0: bản đồng bộ so với bản dùng queue |
| `npm run demo:h1` | Demo H1: 20 job, hai worker |
| `npm run demo:f1` | Demo F1: tắt worker tại `before_llm_call` |
| `npm run demo:f5` | Demo F5: tắt worker tại `after_commit_before_ack` |
| `npm run demo:f8` | Demo F8: tắt worker tại `after_llm_before_commit` |
| `npm run demo:f6` | Demo F6: broker dừng rồi chạy lại |
| `npm run slides:data` | Chèn số liệu của bằng chứng mới nhất vào `docs/slides.html` |
| `npm run logs` | Xem log của api và hai worker |
| `npm run clean` | Xóa toàn bộ container và dữ liệu (volume) |

Mỗi script demo mặc định chạy ở **chế độ trình bày**: dừng trước từng bước, nhấn Enter để chạy. Thêm `-- --auto` để chạy liền một mạch, ví dụ `npm run demo:f5 -- --auto`.

## API

| Route | Ý nghĩa |
|---|---|
| `POST /summaries` | Body `{ "video_id": "V1", "options": {} }`. Trả `202` kèm `job_id`, `message_id`, `status_url`; trả `503` nếu broker không xác nhận |
| `GET /summaries/:job_id` | `QUEUED`, `DONE` hoặc `DEAD_LETTERED`, kèm bản tóm tắt nếu có |
| `GET /summaries/:job_id/attempts` | Từng lần xử lý: lần thứ mấy, worker, giao lại, giờ, kết quả, mã lỗi; kèm các lần replay |
| `GET /videos/:video_id/summary` | Bản tóm tắt hiện tại (version lớn nhất đã DONE) |
| `GET /admin/dlq` | Xem các message trong DLQ kèm header lỗi (không lấy ra) |
| `POST /admin/dlq/:message_id/replay` | Đưa đúng message đó từ DLQ về queue chính, giữ nguyên `message_id` |
| `GET /health` | Health của API, DB, broker, mock-llm và từng worker (nhịp tim) |
| `POST /v0/summaries` | Bản đồng bộ V0, chỉ dùng để đo B0 |

mock-llm (`127.0.0.1:4000`): `POST /v1/summarize`, `GET /admin/calls?job_id=`, `POST /admin/faults`, `DELETE /admin/faults`, `POST /admin/config`, `POST /admin/reset`, `GET /health`.

## Cấu trúc

```
docker-compose.yml      6 service, cổng 127.0.0.1
Dockerfile              1 image Node cho api, worker, mock-llm
rabbitmq/               cấu hình RabbitMQ (user app, chu kỳ thống kê 1 s)
db/                     001_schema.sql, 002_seed.sql (V1…V9, V9 không có âm thanh)
shared/                 config, db, amqp (kết nối lại + publisher confirm), topology, errors, llm, log
services/api/           API + replay
services/worker/        worker 7 bước + marker
services/mock-llm/      LLM giả có luật lỗi và bộ đếm
tests/                  5 test tự động + helpers (reset, snapshot, evidence)
scripts/                B0, 5 demo, run-all, build-slides-data
evidence/               bằng chứng từng ca (latest.md, latest.json) + SUMMARY.md
docs/                   tài liệu, slide, kịch bản thuyết trình
```

## Tài liệu

- [docs/NGUYEN-LY-VA-LUA-CHON.md](docs/NGUYEN-LY-VA-LUA-CHON.md): nguyên lý hoạt động và lý do của từng lựa chọn.
- [docs/HUONG-DAN-DEMO.md](docs/HUONG-DAN-DEMO.md): chuẩn bị và chạy demo trước thầy.
- [docs/KICH-BAN-THUYET-TRINH.md](docs/KICH-BAN-THUYET-TRINH.md): kịch bản thuyết trình từng đoạn, lời dẫn đầy đủ.
- [docs/slides.html](docs/slides.html): slide trình chiếu, số liệu lấy từ bằng chứng thật.
- [docs/SPEC.md](docs/SPEC.md): contract và 8 quy tắc. [docs/CONFIG.md](docs/CONFIG.md): bảng cấu hình. [docs/REPORT.md](docs/REPORT.md): báo cáo kết quả.

## Khi gặp sự cố

| Triệu chứng | Cách xử lý |
|---|---|
| `failed to connect to the docker API` | Mở Docker Desktop, chờ biểu tượng chuyển xanh rồi chạy lại |
| Cổng đã bị dùng | Tắt chương trình đang chiếm cổng, hoặc đổi số bên trái trong `ports:` của `docker-compose.yml` |
| Đổi tham số queue rồi báo `PRECONDITION_FAILED` | `npm run clean` rồi `npm run up` |
| Một ca demo dừng giữa chừng | Chạy lại đúng lệnh đó; mỗi ca tự reset dữ liệu ở bước đầu |
