# Nhóm 07 · Block 8: Message broker và xử lý bất đồng bộ

> **Giao diện thao tác:** http://127.0.0.1:3100 — dán link, chọn Mock/LLM thật, xem từng version từ DB. Trong **Phòng demo**, chọn chạy H0–F10 tự động hoặc **Điều khiển thủ công** để Start/Kill bốn service trên DB demo riêng. [Hướng dẫn thao tác và kết quả kiểm tra](docs/UI-GUIDE.md).

> **Bài thực hành tiếp theo đã bổ sung: giao kết quả qua webhook.** Có sender/outbox, relay ký HMAC-SHA256, receiver/inbox và worker, hai DB độc lập, harness kill process thật H0–F10 và dashboard local. Mã ở `webhook/`; bài RabbitMQ bên dưới giữ nguyên.
>
> Chạy `npm ci`, `npm run up`, `npm run webhook:up`, rồi mở **http://127.0.0.1:3100**. Dashboard cho phép dán link video, tạo tóm tắt bằng mock LLM, xem thư viện và từng version trong DB, rồi giao bản đã hoàn tất qua webhook.
>
> Kiểm tra bằng `npm run webhook:test`, `npm run webhook:test:contract`, `npm run webhook:evidence` (tuần tự).
>
> [Đặc tả và kiến trúc webhook](docs/WEBHOOK-SPEC.md) · [Hướng dẫn chạy/demo](docs/WEBHOOK-DEMO.md) · [Bằng chứng H0–F10](evidence/webhook/SUMMARY.md)
>
> Demo nối tiếp: chạy cả hai stack rồi `npm run demo:pipeline` để tóm tắt video qua API cũ và quan sát outbox PENDING → DELIVERED, inbox RECEIVED → PROCESSED. Có thể chạy liền bằng `npm run demo:pipeline -- --auto`.

**Dịch vụ tóm tắt video bằng LLM qua message queue.** API nhận yêu cầu, trả `202` sau khi RabbitMQ xác nhận đã lưu message; hai worker xử lý nền, gọi một LLM giả (`mock-llm`); có retry chờ 1 s / 3 s / 9 s, dead letter queue, replay; chứng minh 11 tình huống của đề bằng dữ liệu, kể cả khi worker và broker bị tắt thật.

Nhóm 07 · 23127045 · 23127102 · 23127159 · 23127183 · 23127393

Repository: https://github.com/DuyPham111/block8-video-summary

| Tài liệu | Nội dung |
| --- | --- |
| [REPORT.md](REPORT.md) | Báo cáo chi tiết: các lựa chọn của nhóm, chọn gì, không chọn gì, vì sao |
| [REPORT.html](REPORT.html) | Báo cáo dạng slide (mở bằng trình duyệt, offline): slide thuyết trình + slide giải thích lựa chọn; nút **📖 Đọc tài liệu** |
| [AUDIT.md](AUDIT.md) | Đối chiếu yêu cầu đề ↔ hiện thực ↔ bằng chứng |
| [evidence/SUMMARY.md](evidence/SUMMARY.md) | Kết quả 11 tình huống |

## 1. Yêu cầu môi trường

| Thành phần | Phiên bản đã dùng | Ghi chú |
| --- | --- | --- |
| Docker Desktop (Docker Engine + Compose v2) | Docker 29.5, Compose 5.1 | Phải đang chạy trước khi triển khai |
| Node.js / npm | 22.16 / 11.7 | Chỉ cần trên máy để chạy test và script demo; các service chạy trong container |
| Cổng trống trên máy | 3000, 4000, 5672, 15672, 55432 | Tất cả chỉ mở trên `127.0.0.1` |
| Hệ điều hành | Windows 11 (đã thử); macOS, Linux dùng được | Mọi script viết bằng Node, không dùng bash hay PowerShell |

Lần đầu triển khai cần mạng để tải image (`postgres:17`, `rabbitmq:4.1-management`, `node:22-slim`) và gói npm. Không cần API key: hệ thống không gọi LLM thật.

## 2. Triển khai

### 2.1 Ba lệnh

```bash
npm ci
```

```bash
npm run up
```

```bash
npm run evidence:all
```

- `npm ci`: cài thư viện trên máy (dùng cho test và script).
- `npm run up` (= `docker compose up -d --build --wait`): build một image Node dùng chung, chạy 6 service, chờ tất cả healthy. Lần đầu mất vài phút để tải image.
- `npm run evidence:all`: chạy 17 unit test, 5 test tích hợp, đo B0 và 5 demo ở chế độ tự động (khoảng 3 phút); ghi bằng chứng vào `evidence/`, rồi cập nhật số liệu trong `docs/slides.html` và `REPORT.html`.

Kết quả đúng: cuối `evidence:all` hiện **11 dòng ✔** và `evidence/test-output.txt` có `ℹ pass 22`, `ℹ fail 0`.

### 2.2 Kiểm tra sau khi triển khai

| Địa chỉ | Phải thấy |
| --- | --- |
| http://127.0.0.1:3000/health | `"status":"ok"`; `db`, `broker`, `mock_llm` đều `ok`; hai worker `W1`, `W2` đều `ok` |
| http://127.0.0.1:3000/docs | Swagger UI, chọn được đặc tả "API" và "mock-llm" |
| http://127.0.0.1:15672 | Giao diện RabbitMQ (user `app`, mật khẩu `app`), tab Queues có 5 queue `summaries*` |

```bash
docker compose ps
```

Sáu service `Up`, cột cổng đều bắt đầu bằng `127.0.0.1:`.

### 2.3 Các service

| Service | Image | Cổng | Vai trò |
| --- | --- | --- | --- |
| `postgres` | `postgres:17` | `127.0.0.1:55432` | Cơ sở dữ liệu; lần đầu tự tạo bảng (`db/001_schema.sql`) và nạp dữ liệu mẫu (`data/seed.sql`) |
| `rabbitmq` | `rabbitmq:4.1-management` | `127.0.0.1:5672`, `127.0.0.1:15672` | Message broker + giao diện quản trị |
| `mock-llm` | `block8-app` | `127.0.0.1:4000` | LLM giả |
| `api` | `block8-app` | `127.0.0.1:3000` | API + Swagger UI |
| `worker1`, `worker2` | `block8-app` | (không mở cổng) | Worker W1, W2 |

### 2.4 Tắt và làm sạch

| Lệnh | Việc |
| --- | --- |
| `npm run down` | Tắt các container, giữ dữ liệu |
| `npm run clean` | Tắt và xóa cả dữ liệu (volume); lần `npm run up` sau tạo lại từ đầu |

## 3. Cấu hình

Cấu hình đặt bằng biến môi trường trong `docker-compose.yml`, đọc ở `shared/config.js`. Giải thích từng giá trị: [docs/CONFIG.md](docs/CONFIG.md).

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `PREFETCH` | `1` | Số message tối đa mỗi worker giữ chưa ack |
| `RETRY_DELAYS_MS` | `1000,3000,9000` | Khoảng chờ sau lần thử 1, 2, 3 (cũng là TTL của 3 queue retry) |
| `MAX_ATTEMPTS` | `4` | Số lần xử lý tối đa, tính từ lần replay gần nhất |
| `CONFIRM_TIMEOUT_MS` | `5000` | Thời gian chờ publisher confirm trước khi trả 503 |
| `LLM_TIMEOUT_MS` | `10000` | Timeout khi gọi mock-llm |
| `LATENCY_MS` (mock-llm) | `300` | Độ trễ mặc định của LLM giả |
| `W1_PAUSE_AT`, `W2_PAUSE_AT` | (trống) | Marker để dừng worker cho script kill (`before_llm_call`, `after_llm_before_commit`, `after_commit_before_ack`); script demo tự đặt |

Đổi tham số queue (ví dụ `RETRY_DELAYS_MS`) thì chạy `npm run clean` rồi `npm run up`, vì RabbitMQ không cho khai báo lại queue với tham số khác.

## 4. Dữ liệu

- `data/seed.sql`: 9 video V1…V9; **V7** dùng cho F7 (hai yêu cầu tóm tắt lại), **V9** không có âm thanh (F3). Mô tả: [data/README.md](data/README.md).
- Lần đầu chạy, PostgreSQL tự nạp schema và seed. Đầu mỗi tình huống, test/demo tự `TRUNCATE` rồi nạp lại seed nên luôn chạy trên dữ liệu mới.
- Dữ liệu đo được của 11 tình huống: `evidence/<CA>/latest.md` và `latest.json`.

## 5. Sử dụng

Gửi một yêu cầu và xem kết quả (PowerShell):

```powershell
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3000/summaries -ContentType 'application/json' -Body '{"video_id":"V1"}'
```

```powershell
Invoke-RestMethod http://127.0.0.1:3000/summaries/1
```

Hoặc dùng "Try it out" trên Swagger UI tại http://127.0.0.1:3000/docs.

Chạy từng tình huống:

| Lệnh | Tình huống |
| --- | --- |
| `npm run test:unit` | 17 unit test, **không cần Docker** |
| `npm test` | Unit test + 5 test tích hợp H0, F2, F3, F4, F7 |
| `npm run test:h0` · `npm run test:retry` · `npm run test:f7` | Riêng H0 · F2 + F3 + F4 · F7 |
| `npm run b0` | Đo B0: bản đồng bộ so với bản dùng queue |
| `npm run demo:h1` | H1: 20 job, hai worker |
| `npm run demo:f1` · `demo:f5` · `demo:f8` | Tắt worker thật (SIGKILL) tại `before_llm_call` · `after_commit_before_ack` · `after_llm_before_commit` |
| `npm run demo:f6` | F6: broker dừng rồi chạy lại |
| `npm run logs` | Log JSON của api và hai worker |

Script demo mặc định chạy ở **chế độ trình bày**: dừng trước mỗi bước, nhấn Enter để chạy tiếp. Thêm `-- --auto` để chạy liền, ví dụ `npm run demo:f5 -- --auto`.

## 6. Kiểm tra và tái tạo evidence

| Lệnh | Ghi ra |
| --- | --- |
| `npm run evidence:all` | Toàn bộ: `evidence/<CA>/latest.md`, `latest.json`, `evidence/SUMMARY.md`, `evidence/test-output.txt`; cập nhật `docs/slides.html`, `REPORT.html` |
| Mỗi lệnh test/demo ở mục 5 | `evidence/<CA>/latest.md`, `latest.json` của ca đó |
| `npm run report` | Chỉ dựng lại `docs/slides.html` (số liệu) và `REPORT.html` từ `evidence/` hiện có |

Mỗi `latest.md` gồm: các bước, lệnh đã chạy kèm giờ, số đo, từng phép kiểm (thực tế so với mong đợi), snapshot các bảng `jobs`, `summaries`, `processing_attempts`, số message ready/unacked của 5 queue, số lần mock-llm được gọi.

## 7. API

Đặc tả đầy đủ: [docs/openapi.yaml](docs/openapi.yaml) (API) và [docs/openapi-mock-llm.yaml](docs/openapi-mock-llm.yaml), xem trực quan tại http://127.0.0.1:3000/docs.

| Route | Ý nghĩa |
| --- | --- |
| `POST /summaries` | Body `{"video_id":"V1","options":{}}`, header tùy chọn `X-Correlation-Id`. `202 {job_id, message_id, status, version, correlation_id, status_url}`; `503` khi broker không xác nhận |
| `GET /summaries/:job_id` | `QUEUED` / `DONE` / `DEAD_LETTERED`, kèm bản tóm tắt nếu có |
| `GET /summaries/:job_id/attempts` | Từng lần xử lý và các lần replay |
| `GET /videos/:video_id/summary` | Bản tóm tắt hiện tại (version lớn nhất đã DONE) |
| `GET /admin/dlq` | Xem message trong DLQ kèm header lỗi (không lấy ra) |
| `POST /admin/dlq/:message_id/replay` | Đưa message đó về queue chính, giữ nguyên `message_id` |
| `GET /health`, `GET /health/live` | Health tổng hợp; liveness cho Docker |
| `POST /v0/summaries` | Bản đồng bộ V0, chỉ để đo B0 |
| mock-llm `:4000` | `POST /v1/summarize`, `GET /admin/calls?job_id=`, `POST/GET/DELETE /admin/faults`, `POST /admin/config`, `POST /admin/reset`, `GET /health` |

## 8. Kiến trúc tóm tắt

```
client → api ──publish + confirm──▶ RabbitMQ: summaries ──▶ worker1, worker2 ──▶ mock-llm
           │                         summaries.retry.{1s,3s,9s} (TTL → về summaries)
           │                         summaries.dlq (replay lấy ra)
           └──── PostgreSQL ◀──────────── commit
```

Chi tiết và lý do của từng lựa chọn: [REPORT.md](REPORT.md) §3, §4.

## 9. Cấu trúc thư mục

```
docker-compose.yml    6 service, cổng 127.0.0.1
Dockerfile            1 image Node cho api, worker, mock-llm
rabbitmq/             cấu hình RabbitMQ (user app, chu kỳ thống kê 1 s)
db/001_schema.sql     schema PostgreSQL
data/                 seed.sql (dữ liệu mẫu) + README.md
shared/               config, db, amqp (nối lại + publisher confirm), topology, errors, llm, log
services/api/         API, replay DLQ, Swagger UI
services/worker/      worker 7 bước, marker
services/mock-llm/    LLM giả: độ trễ, luật lỗi, bộ đếm
tests/unit/           17 unit test, không cần Docker
tests/integration/    H0, F2, F3, F4, F7 trên stack thật
tests/helpers/        reset, snapshot, evidence
scripts/              b0-measure, demo/ (H1, F1, F5, F6, F8), run-all, build-slides-data, build-report
report/               slide bổ sung + giải thích cho REPORT.html
evidence/             bằng chứng 11 tình huống, SUMMARY.md, test-output.txt
docs/                 OpenAPI, SPEC, CONFIG, nguyên lý, hướng dẫn demo, kịch bản, slides.html
REPORT.md, REPORT.html, AUDIT.md, SUBMISSION.md
```

## 10. Khắc phục lỗi thường gặp

| Triệu chứng | Cách xử lý |
| --- | --- |
| `failed to connect to the docker API` | Mở Docker Desktop, chờ trạng thái "running" rồi chạy lại |
| `port is already allocated` | Tắt chương trình đang chiếm cổng (thường là PostgreSQL/RabbitMQ cài sẵn), hoặc đổi số bên trái trong `ports:` của `docker-compose.yml` |
| RabbitMQ báo `PRECONDITION_FAILED` khi khởi động | Đã đổi tham số queue: `npm run clean` rồi `npm run up` |
| Container `rabbitmq` thoát, log có `eacces` và `.erlang.cookie` | Volume còn cookie hỏng từ bản cũ: `npm run clean` rồi `npm run up` (healthcheck hiện tại đã chạy bằng user `rabbitmq` nên không tạo lại lỗi này) |
| `/health` báo một worker `down` | `docker compose up -d --no-deps worker1 worker2` |
| Một ca demo dừng giữa chừng | Chạy lại đúng lệnh đó; bước đầu của mọi ca tự reset dữ liệu |
| Muốn làm lại sạch hoàn toàn | `npm run clean` rồi `npm run up` |
