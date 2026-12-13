# REPORT · Block 8: Message broker và xử lý bất đồng bộ (tóm tắt video bằng LLM qua queue)

> **Phần thực hành tiếp theo: webhook.** Báo cáo triển khai sender/outbox → relay HMAC → receiver/inbox → worker, sơ đồ hai DB và transaction, contract, retry/replay, marker và giới hạn tại [WEBHOOK-SPEC.md](docs/WEBHOOK-SPEC.md). Cách chạy và kịch bản thuyết trình tại [WEBHOOK-DEMO.md](docs/WEBHOOK-DEMO.md); expected/observed và snapshot tại [evidence/webhook/SUMMARY.md](evidence/webhook/SUMMARY.md). Phần còn lại của báo cáo này mô tả bài RabbitMQ trước đó.

Nhóm 07 · 23127045 · 23127102 · 23127159 · 23127183 · 23127393

Báo cáo này giải thích **các lựa chọn của nhóm dẫn tới kết quả cuối cùng**: chọn gì, không chọn gì, vì sao, và chấp nhận đánh đổi nào.

- Mọi con số lấy từ lượt chạy thật `npm run evidence:all`, lưu trong [evidence/](evidence/) (tổng hợp ở [evidence/SUMMARY.md](evidence/SUMMARY.md)).
- Bản trình chiếu là [REPORT.html](REPORT.html): bộ slide thuyết trình cộng phần slide bổ sung giải thích từng lựa chọn, mở offline được, có chế độ **📖 Đọc tài liệu** hiện giải thích dưới từng slide.
- Đối chiếu từng yêu cầu của đề với nơi hiện thực và bằng chứng: [AUDIT.md](AUDIT.md). Hướng dẫn triển khai: [README.md](README.md).

## Mục lục

1. [Kết quả cuối cùng](#1-kết-quả-cuối-cùng)
2. [Bài toán và phạm vi](#2-bài-toán-và-phạm-vi)
3. [Kiến trúc tổng thể](#3-kiến-trúc-tổng-thể)
4. [Các lựa chọn và lý do](#4-các-lựa-chọn-và-lý-do)
5. [Bảng tóm tắt lựa chọn](#5-bảng-tóm-tắt-lựa-chọn)
6. [Tám quy tắc: ở đâu trong code, kiểm bằng ca nào](#6-tám-quy-tắc-ở-đâu-trong-code-kiểm-bằng-ca-nào)
7. [Quá trình V0 → V3](#7-quá-trình-v0--v3)
8. [Kiểm thử và evidence](#8-kiểm-thử-và-evidence)
9. [Phân tích lỗi và khoảng hở](#9-phân-tích-lỗi-và-khoảng-hở)
10. [Giới hạn và hướng phát triển](#10-giới-hạn-và-hướng-phát-triển)
11. [Trả lời câu hỏi kết thúc](#11-trả-lời-câu-hỏi-kết-thúc)
12. [Kết luận](#12-kết-luận)
13. [Phụ lục](#phụ-lục-a-thư-viện-và-phiên-bản)

## 1. Kết quả cuối cùng

| Đại lượng | Bản đồng bộ V0 (để so sánh) | Bản nộp V3 | Minh chứng |
| --- | --- | --- | --- |
| Client chờ mỗi yêu cầu (LLM giả trả lời sau 2 s) | **≈ 2 031 ms**: chờ hết thời gian gọi LLM | **≈ 13 ms**: nhận `202` ngay sau publisher confirm | [B0](evidence/B0/latest.md) |
| 11 tình huống B0, H0, H1, F1–F8 đạt kết quả mong đợi của đề | — | **11/11**, tổng **109/109** phép kiểm | [SUMMARY.md](evidence/SUMMARY.md) |
| Test tự động | — | **21/21**: 16 unit test (không cần Docker) + 5 test tích hợp trên stack thật | [test-output.txt](evidence/test-output.txt) |
| Worker bị kill (SIGKILL) trước khi gọi LLM (F1) | Client nhận lỗi kết nối, không biết việc đã xong chưa | Message được giao lại, job DONE, **LLM 1 lần** | [F1](evidence/F1/latest.md) |
| Worker bị kill sau commit, trước ack (F5) | — | Giao lại → **DUPLICATE**, vẫn 1 bản tóm tắt, **LLM 1 lần** | [F5](evidence/F5/latest.md) |
| Worker bị kill sau khi gọi LLM, trước commit (F8) | — | DB đúng 1 bản tóm tắt, **LLM 2 lần**: khoảng hở 3, ghi nhận | [F8](evidence/F8/latest.md) |
| LLM trả 429 hai lần đầu (F2) | Client nhận lỗi | Chờ **≈ 1,01 s** rồi **≈ 3,02 s**, lần 3 thành công; LLM 3 lần | [F2](evidence/F2/latest.md) |
| LLM trả 503 kéo dài, rồi replay (F4) | Client nhận lỗi | Chờ **≈ 1 / 3 / 9 s**, hết 4 lượt → DLQ; replay cùng `message_id` → lần 5 SUCCEEDED | [F4](evidence/F4/latest.md) |
| Video không có âm thanh (F3) | Lỗi 422 | 1 lần PERMANENT_ERROR, **không thử lại**, LLM 0 lần, DLQ có đủ header lỗi | [F3](evidence/F3/latest.md) |
| Broker dừng rồi chạy lại (F6) | — | `503` sau **≈ 11 ms**; 5 message còn nguyên sau khi broker khởi động lại; 5 job DONE | [F6](evidence/F6/latest.md) |
| 20 job, hai worker (H1, LLM giả 1 s) | Một worker cần ≥ 20 s | **≈ 10,3 s**, chia **10 / 10**; lúc chạy chỉ 2 unacked (mỗi worker 1) | [H1](evidence/H1/latest.md) |
| Hai yêu cầu cùng video, thứ tự commit đảo (F7) | Bản cũ ghi đè bản mới | Bản hiện tại vẫn là **version 2** | [F7](evidence/F7/latest.md) |
| Tài liệu API khớp code | — | OpenAPI 3.1 (API + mock-llm) + Swagger UI `/docs`; test khóa route và trường message | `tests/unit/openapi.test.js` |

Các con số đếm (số lần gọi LLM, số bản tóm tắt, số message ở từng queue) giống nhau ở mọi lần chạy; số mili giây lệch nhẹ giữa các lần. Bản trình chiếu REPORT.html đọc số liệu trực tiếp từ `evidence/` lúc build nên luôn khớp lần chạy gần nhất.

### 1.1 Đối chiếu với yêu cầu nộp

| Yêu cầu của thầy | Đáp ứng ở đâu |
| --- | --- |
| Mã nguồn | `services/` (api, worker, mock-llm), `shared/`, `db/`, `tests/`, `scripts/`, `docker-compose.yml`, `Dockerfile`, `rabbitmq/` |
| Data | [`data/seed.sql`](data/seed.sql) (9 video) và mô tả ở [`data/README.md`](data/README.md); dữ liệu đo được của 11 ca ở [`evidence/`](evidence/) |
| README.md hướng dẫn triển khai | [README.md](README.md): môi trường, triển khai 3 lệnh, cấu hình, dữ liệu, sử dụng, tái tạo evidence, API, cấu trúc, sự cố thường gặp |
| REPORT.md giải thích các lựa chọn: "chọn X vì…, không chọn Y vì…" | [§4](#4-các-lựa-chọn-và-lý-do): **20 lựa chọn**, mỗi lựa chọn có **Nhóm chọn / Không chọn / Đánh đổi chấp nhận / Ở đâu, bằng chứng**; [§5](#5-bảng-tóm-tắt-lựa-chọn) tóm tắt |
| Ví dụ "chọn stack … vì …" | [§4.3](#43-ngôn-ngữ-và-framework-nodejs-22--express-5) |
| Ví dụ "chọn Swagger cho documentation vì …" | [§4.19](#419-tài-liệu-api-openapi-31-viết-tay--swagger-ui) |
| Ví dụ "dùng ELK cho logging vì …, không dùng … vì …" | [§4.20](#420-logging-trace-và-health) |
| REPORT.html: slide bổ sung vào bộ slide có sẵn, kèm giải thích | [REPORT.html](REPORT.html): 19 slide thuyết trình (bản gốc ở [docs/slides.html](docs/slides.html)) + phần bổ sung (kết quả, đối chiếu yêu cầu, 20 lựa chọn, bảng tóm tắt, giới hạn); mỗi slide có đoạn giải thích |
| Yêu cầu bài thực hành (contract, V0–V3, 11 ca, bằng chứng) | [AUDIT.md](AUDIT.md) |

## 2. Bài toán và phạm vi

**Bài toán.** API `POST /summaries` tóm tắt một video đã tải lên: tách âm thanh, chuyển giọng nói thành văn bản, gọi LLM, lưu kết quả. Với video dài, việc này mất cỡ 2 phút. Ở bản đồng bộ, client giữ kết nối suốt thời gian đó; client thường chỉ chờ 60 s rồi báo lỗi trong khi server vẫn chạy và LLM vẫn tính tiền; người dùng gửi lại thì LLM bị gọi và tính tiền thêm lần nữa.

**Mục tiêu của đề.** Chuyển việc nặng sang worker qua message broker, và chứng minh bằng dữ liệu rằng: việc không mất (kể cả khi worker, broker bị tắt thật), không bị làm hai lần, không kẹt ở trạng thái chờ, thứ tự theo video được giữ, và các khoảng hở còn lại được chỉ ra chứ không che.

**Phạm vi bài làm.**

| Có | Không có (ngoài phạm vi) |
| --- | --- |
| API, 2 worker, RabbitMQ, PostgreSQL, mock-llm, chạy bằng Docker Compose | Gọi LLM thật, API key (đề cấm) |
| Contract đầy đủ: 202/503, trạng thái, lần xử lý, bản hiện tại, replay, health | Xử lý media thật: "tách âm thanh" và "chuyển giọng nói" giả lập bằng cột `has_audio`, `transcript` |
| Bốn phiên bản V0–V3, 11 tình huống, bằng chứng tự động | Xác thực người dùng, giao diện người dùng cuối |
| OpenAPI + Swagger UI, log JSON, health | Transactional outbox (nội dung Block 9) |

**Ràng buộc.** Không gọi LLM thật; chỉ mở cổng loopback; dùng RabbitMQ nên không cần bảng đối chiếu broker.

## 3. Kiến trúc tổng thể

```
        ┌──────────────── Docker Compose · mọi cổng chỉ mở trên 127.0.0.1 ────────────────┐
        │                                                                                  │
client ─┼─▶ api :3000 ── publish + confirm ──▶ RabbitMQ :5672 (UI :15672)                  │
        │   (Swagger /docs)                    ├─ summaries            ← W1, W2 đọc, prefetch 1
        │      │                               ├─ summaries.retry.1s ┐ không ai đọc;     │
        │      │ ghi job                       ├─ summaries.retry.3s ├ hết TTL → broker   │
        │      ▼                               ├─ summaries.retry.9s ┘ chuyển về summaries│
        │  PostgreSQL :55432 ◀── commit ─── worker1, worker2 ── gọi ──▶ mock-llm :4000     │
        │                                      └─ summaries.dlq        ← replay lấy ra    │
        └──────────────────────────────────────────────────────────────────────────────────┘
tests/ + scripts/ (chạy trên máy): reset · gọi API · đọc DB · rabbitmqctl đếm message · bộ đếm mock-llm · docker compose kill/start
```

| Thành phần | Vai trò | File chính |
| --- | --- | --- |
| api | Nhận yêu cầu, 202/503, trạng thái, lần xử lý, bản hiện tại, DLQ/replay, health, Swagger UI | `services/api/index.js`, `services/api/replay.js` |
| worker1, worker2 | Bảy bước xử lý một message, retry, DLQ, marker, nhịp tim | `services/worker/index.js`, `services/worker/markers.js` |
| mock-llm | LLM giả: độ trễ, luật lỗi, bộ đếm lời gọi | `services/mock-llm/index.js` |
| RabbitMQ 4.1 | 5 queue durable, message persistent | `shared/topology.js`, `rabbitmq/90-block8.conf` |
| PostgreSQL 17 | `videos`, `jobs`, `summaries`, `processing_attempts`, `replays`, `worker_heartbeats` | `db/001_schema.sql`, `data/seed.sql` |
| Dùng chung | Kết nối broker có nối lại + publisher confirm, transaction, phân loại lỗi, gọi LLM, log | `shared/*.js` |

**Hành trình một yêu cầu.** (1) Client `POST /summaries {video_id}`. (2) API mở transaction: tăng `videos.last_version`, ghi job `QUEUED` với `message_id` mới; commit. (3) API publish `SummarizeVideo` persistent vào `summaries` trên ConfirmChannel và chờ confirm. (4) Có confirm → `202 {job_id, message_id, status_url}`. (5) Broker giao message cho một worker rảnh. (6) Worker mở dòng lần xử lý (commit ngay), đọc job, kiểm âm thanh, gọi mock-llm. (7) Worker commit trong một transaction: bản tóm tắt, job `DONE`, bản hiện tại, lần xử lý `SUCCEEDED`. (8) Worker ack, broker xóa message. (9) Client `GET /summaries/:job_id` → `DONE`.

**Job và message.** Job nằm trong DB, là sự thật mà client nhìn thấy; message nằm trong broker, là phiếu giao việc tạm thời. Hai nơi không có transaction chung: mọi khoảng hở của bài sinh ra khi hai nơi này lệch nhau (mục 9).

## 4. Các lựa chọn và lý do

Mỗi lựa chọn theo cùng một khung: **Nhóm chọn** (kèm lý do), **Không chọn** (phương án đã cân nhắc và lý do loại), **Đánh đổi chấp nhận**, **Ở đâu / bằng chứng**.

### 4.1 Cách xử lý: giao việc qua queue, trả 202 + status_url

> **Nhóm chọn: API chỉ ghi nhận yêu cầu, đưa message vào RabbitMQ, trả `202` kèm `status_url`; worker xử lý nền; client hỏi lại trạng thái.**
>
> - Thời gian chờ của client không còn phụ thuộc thời gian xử lý: B0 đo được ≈ 2 031 ms (đồng bộ) so với ≈ 13 ms (queue).
> - Client không còn timeout giữa chừng rồi gửi lại, nên LLM không bị gọi hai lần vì lý do này.
> - Worker có thể đang tắt: message nằm chờ trong queue (F6). Lỗi tạm thời được thử lại phía sau, client không chờ.
> - Điều tiết được tốc độ gọi nhà cung cấp LLM bằng số worker và prefetch.
>
> **Không chọn:**
> - **Xử lý đồng bộ** (giữ lại ở `/v0/summaries` chỉ để đo B0): client giữ kết nối suốt thời gian gọi LLM.
> - **RPC qua broker** (`reply_to` + `correlation_id`, đã học ở môn Kiến trúc phần mềm): client vẫn chờ đúng thời gian xử lý; API khởi động lại là mất danh sách `correlation_id` đang chờ trong RAM, kết quả về mà không còn ai nhận.
> - **Webhook / WebSocket / SSE báo kết quả**: thêm hạ tầng; thông báo đẩy vẫn có thể thất lạc nên vẫn cần API trạng thái làm nguồn sự thật.
>
> **Đánh đổi chấp nhận:** client phải hiểu thêm trạng thái `QUEUED` và tự polling; hệ thống có thêm broker và các khoảng hở "ghi hai nơi".
>
> **Ở đâu / bằng chứng:** `POST /summaries` trong `services/api/index.js`; B0, H0 (hỏi ngay sau 202 vẫn `QUEUED`).

### 4.2 Message broker: RabbitMQ 4.1, classic queue durable

> **Nhóm chọn RabbitMQ 4.1 (image `rabbitmq:4.1-management`), classic queue, mọi queue durable, mọi message persistent.**
>
> - Có sẵn đúng các khái niệm của bài: publisher confirm, ack từng message, cờ `redelivered` khi worker chết, TTL + dead-letter exchange. Mỗi quy tắc của đề ánh xạ thẳng vào một tính năng, không phải nộp bảng đối chiếu.
> - Giao diện quản trị (cổng 15672) để demo; `rabbitmqctl list_queues` để đếm ready/unacked chính xác trong test.
>
> **Không chọn:**
> - **Kafka**: commit offset theo partition chứ không ack từng message; retry có hẹn giờ và DLQ phải tự dựng bằng topic riêng; đề yêu cầu nộp thêm bảng đối chiếu nếu dùng broker khác. Kafka hợp hơn với luồng sự kiện lớn cần đọc lại lịch sử.
> - **Amazon SQS**: cần tài khoản AWS, không chạy được hoàn toàn trên loopback, máy chấm không tái lập được.
> - **Redis + BullMQ**: độ bền phụ thuộc cấu hình lưu đĩa của Redis; khái niệm (job, attempts) do thư viện quản lý, khác mô hình ack/DLQ của bài giảng.
> - **Quorum queue**: chạy một node thì không bền hơn classic; từ RabbitMQ 4.0 quorum queue có giới hạn số lần giao mặc định, broker sẽ tự bỏ message theo bộ đếm riêng, chồng lên bộ đếm của nhóm (§4.11).
>
> **Đánh đổi chấp nhận:** một node, không HA; broker và PostgreSQL không có transaction chung (khoảng hở 1, 2).
>
> **Ở đâu / bằng chứng:** `docker-compose.yml`, `shared/topology.js`; F6 (5 message còn sau khi broker khởi động lại).

### 4.3 Ngôn ngữ và framework: Node.js 22 + Express 5

> **Nhóm chọn Node.js 22 (JavaScript ESM) + Express 5 cho API, worker, mock-llm và cả test.**
>
> - Một ngôn ngữ nên dùng chung được `shared/` (topology, kết nối broker, phân loại lỗi, DB) giữa mọi service: API và worker không thể lệch nhau về tên queue hay tham số.
> - `amqplib` có ConfirmChannel; `fetch` + `AbortSignal.timeout` có sẵn cho timeout gọi LLM, không cần thư viện HTTP.
> - Express 5 tự chuyển lỗi của handler `async` sang error handler.
> - Process khởi động khoảng 0,3 s: khi kill rồi start worker, thời gian đo được phản ánh đúng logic phục hồi.
> - Từng lệnh `ack`, `nack`, publish có confirm đều nằm rõ trong code, đúng thứ bài yêu cầu chứng minh.
>
> **Không chọn:**
> - **Spring Boot + Spring AMQP**: listener container mặc định tự ack khi `@RabbitListener` trả về và tự requeue khi listener ném lỗi, che cơ chế cần trình bày; mỗi service một JVM khởi động vài giây.
> - **NestJS microservices (transport RMQ)**: ack nằm sau decorator; thêm DI và bước build cho vài trăm dòng logic.
> - **Python + Celery**: Celery tự quản ack (`acks_late`) và retry (`autoretry_for`, `retry_backoff`); nhóm chỉ cấu hình chứ không chứng minh được thứ tự commit rồi mới ack hay khoảng chờ 1, 3, 9 giây.
> - **TypeScript**: thêm bước build trước mỗi lần chạy, không đổi thiết kế.
>
> **Đánh đổi chấp nhận:** không có kiểm kiểu tĩnh. Bù bằng 16 unit test (phân loại lỗi, topology, OpenAPI) và 5 test tích hợp trên stack thật.
>
> **Ở đâu / bằng chứng:** `package.json` (3 dependency chính: `express`, `amqplib`, `pg`); [test-output.txt](evidence/test-output.txt).

### 4.4 Cơ sở dữ liệu: PostgreSQL 17

> **Nhóm chọn PostgreSQL 17 (image `postgres:17`).**
>
> - Transaction cho bước 6 của worker: bản tóm tắt + job `DONE` + bản hiện tại + lần xử lý `SUCCEEDED` trong một lần commit.
> - Ràng buộc là lớp chặn làm lặp cuối cùng: `UNIQUE(job_id)` trên `summaries`, `UNIQUE(video_id, version)` trên `jobs`, `UNIQUE(message_id, attempt_no)` trên `processing_attempts`.
> - `pg_advisory_xact_lock` để đánh số lần xử lý tuần tự theo `message_id`.
> - Mã lỗi chuẩn để phân loại: `23505` (vi phạm UNIQUE → DUPLICATE), `40P01` (deadlock → tạm thời), `40001` (serialization → tạm thời).
> - `clock_timestamp()` cho mọi mốc thời gian (§9.4).
>
> **Không chọn:**
> - **MySQL**: dùng được, nhưng không có khóa advisory gắn với transaction tiện như `pg_advisory_xact_lock`; nhóm quen PostgreSQL hơn.
> - **SQLite**: một file; ba container cùng ghi đồng thời qua mạng không phù hợp.
> - **MongoDB**: transaction nhiều document và ràng buộc UNIQUE ghép phức tạp hơn cho đúng nhu cầu ở đây.
>
> **Đánh đổi chấp nhận:** thêm một container; không có transaction chung với broker.
>
> **Ở đâu / bằng chứng:** `db/001_schema.sql`, `shared/db.js`; F5 (UNIQUE + trạng thái chặn bản tóm tắt thứ hai).

### 4.5 Thư viện AMQP: amqplib + lớp kết nối lại tự viết, không đệm message

> **Nhóm chọn `amqplib` và một lớp `Broker` khoảng 100 dòng (`shared/amqp.js`).**
>
> - `amqplib` là client AMQP 0-9-1 phổ biến của Node, có ConfirmChannel.
> - amqplib không tự nối lại. Lớp `Broker` nối lại theo nhịp 1, 2, 4… tối đa 10 s, mỗi lần nối lại thì khai báo lại topology; worker gọi lại `prefetch` rồi `consume`.
> - Mất kết nối → `broker.ready = false` → API trả `503` ngay, không treo và không xếp message vào hàng chờ trong RAM.
>
> **Không chọn:**
> - **amqp-connection-manager**: tiện, nhưng mặc định giữ message trong RAM khi mất kết nối rồi gửi sau. API sẽ trả `202` dựa trên RAM, trái quy tắc 1; đề còn dặn không che khoảng hở bằng thử lại trong RAM.
> - **rascal**: cấu hình lớn, ẩn ack/confirm sau lớp trừu tượng.
> - **Không nối lại**: sau khi broker khởi động lại (F6), API và worker chết hẳn.
>
> **Đánh đổi chấp nhận:** tự bảo trì đoạn code kết nối.
>
> **Ở đâu / bằng chứng:** `shared/amqp.js`; F6: `503` sau ≈ 11 ms khi broker dừng, `/health` báo broker `ok` trở lại khi broker chạy lại.

### 4.6 Điều kiện trả 202: ghi job → publish persistent → chờ confirm ≤ 5 s

> **Nhóm chọn thứ tự: (1) transaction tăng `last_version` và ghi job `QUEUED`; (2) publish persistent vào queue durable trên ConfirmChannel; (3) chờ publisher confirm tối đa 5 s; (4) `202`. Không có confirm → `503` kèm `job_id`.**
>
> - Đủ ba điều kiện của bài giảng: queue durable, message persistent, publisher confirm. Thiếu một là `202` có thể sai.
> - Ghi job trước để client có `job_id` và hỏi trạng thái được ngay, kể cả khi worker chưa nhận việc.
> - Version cấp trong cùng transaction (`UPDATE … RETURNING`): hai request đồng thời cho một video không thể trùng version.
> - Publish thất bại thì job vẫn nằm ở `QUEUED` mà không có message: khoảng hở 1 nhìn thấy được trong DB, đúng thứ F6 yêu cầu chỉ ra.
>
> **Không chọn:**
> - **Publish trước rồi ghi job**: worker có thể nhận message của một job chưa tồn tại.
> - **Không chờ confirm**: broker sập trước khi ghi đĩa thì mất message dù client đã nhận `202`.
> - **Xóa job hoặc thử publish lại trong RAM khi lỗi**: che khoảng hở 1; đề yêu cầu ghi nhận.
> - **Transactional outbox**: cách xử lý triệt để khoảng hở 1, nhưng là nội dung Block 9.
>
> **Đánh đổi chấp nhận:** `202` chậm thêm vài mili giây để chờ confirm; khoảng hở 1 còn.
>
> **Ở đâu / bằng chứng:** `createJob` và `POST /summaries` trong `services/api/index.js`, `publishConfirm` trong `shared/amqp.js`; H0, F6.

### 4.7 Ack sau commit, worker không làm lặp

> **Nhóm chọn tắt auto-ack (`noAck: false`), chỉ ack sau khi transaction đã commit (at-least-once), và làm worker idempotent bằng trạng thái job trong DB.**
>
> - Auto-ack làm việc mất trong im lặng khi worker sập; ack sau commit thì việc được giao lại: nhìn thấy được và chặn được.
> - Bước 3: job không còn `QUEUED` → ghi `DUPLICATE`, ack, không gọi LLM.
> - Lớp chặn cuối: `UPDATE jobs SET status='DONE' … WHERE status='QUEUED'` (không đổi dòng nào nếu đã xong) và `UNIQUE(job_id)` (vi phạm `23505` cũng được ghi là DUPLICATE).
>
> **Không chọn:**
> - **Auto-ack hoặc ack trước commit**: F1 sẽ mất việc, job kẹt `QUEUED` mãi.
> - **Dựa vào cờ `redelivered`**: ở F1 và F5 message giao lại đều có cờ đó, nhưng F1 phải làm lại còn F5 phải bỏ qua. Cờ chỉ được ghi vào bảng lần xử lý làm bằng chứng.
> - **Bảng hoặc Redis chống trùng riêng theo `message_id`**: trùng chức năng với `jobs.status`, thêm một nơi có thể lệch.
> - **Tin cam kết "exactly-once"**: không áp dụng được cho lời gọi ra ngoài (LLM).
>
> **Đánh đổi chấp nhận:** khoảng hở 3 (§9.1): sập sau khi gọi LLM, trước commit thì LLM bị gọi lại.
>
> **Ở đâu / bằng chứng:** `handle`, `processMessage`, `finishDuplicate` trong `services/worker/index.js`; F1 (LLM 1), F5 (DUPLICATE, LLM 1), F8 (LLM 2).

### 4.8 Nhật ký từng lần xử lý: transaction riêng, CRASHED khi giao lại

> **Nhóm chọn mở dòng `processing_attempts` bằng một transaction riêng, commit ngay khi nhận message; message giao lại thì đánh dấu `CRASHED` cho lần còn dở.**
>
> - Một process đã bị kill thì không tự ghi được chữ `CRASHED`. Dòng mở sẵn (`outcome IS NULL`) là dấu vết để lần giao lại đánh dấu.
> - `pg_advisory_xact_lock(hashtext(message_id))` + `UNIQUE(message_id, attempt_no)`: hai worker không bao giờ cùng tính ra một số thứ tự.
> - Có đủ cột đề yêu cầu cho `GET /summaries/:job_id/attempts`: `message_id`, lần thứ mấy, worker, có phải giao lại không, giờ bắt đầu, giờ kết thúc, kết quả, loại lỗi.
> - Cùng một bảng dùng cho ba việc: nhật ký nghiệp vụ, nguồn đếm lượt (§4.11), nơi đo khoảng chờ retry (F2, F4).
>
> **Không chọn:**
> - **Gộp vào transaction ở bước 6**: worker sập thì không còn gì để đánh dấu CRASHED.
> - **Chỉ ghi log ra stdout**: không truy vấn được, mất khi xóa container.
> - **Ghi CRASHED trong handler tắt (SIGTERM)**: SIGKILL không chạy handler nào.
>
> **Đánh đổi chấp nhận:** thêm hai câu SQL cho mỗi message.
>
> **Ở đâu / bằng chứng:** `openAttempt` trong `services/worker/index.js`; F1, F8: `[CRASHED, SUCCEEDED]`; F5: `[SUCCEEDED, DUPLICATE]`.

### 4.9 Phân loại lỗi theo mã

> **Nhóm chọn phân loại theo mã lỗi (HTTP status, SQLSTATE, errno) bằng các lớp lỗi và một hàm `classify()` dùng chung.**
>
> | Tạm thời (chờ rồi thử lại) | Vĩnh viễn (vào DLQ ngay) |
> | --- | --- |
> | LLM 429, 502, 503, 504 · timeout · lỗi mạng (`ECONNREFUSED`, `ECONNRESET`…) · Postgres `40P01`, `40001` · lỗi không nhận ra | `NO_AUDIO` (V9) · message hỏng / thiếu `job_id` · job không tồn tại · LLM 400, 422 |
>
> - Đề yêu cầu phân loại theo loại lỗi, không theo nội dung thông báo; câu thông báo đổi theo phiên bản thư viện, mã thì ổn định.
> - Nhận lại message của job đã DONE **không phải lỗi**: DUPLICATE rồi ack.
>
> **Không chọn:**
> - **Dò chữ trong thông báo lỗi**: vỡ khi thư viện đổi câu chữ.
> - **Retry mọi lỗi**: V9 sẽ bị thử 4 lần vô ích, chậm vào DLQ.
> - **Đưa mọi lỗi vào DLQ**: một lần 429 thoáng qua thành việc của người vận hành.
>
> **Đánh đổi chấp nhận:** lỗi không nhận ra được coi là tạm thời: tối đa 4 lần rồi vào DLQ với đủ thông tin; sửa bug xong thì replay.
>
> **Ở đâu / bằng chứng:** `shared/errors.js`; `tests/unit/errors.test.js` (gồm trường hợp cùng câu thông báo, khác mã → khác loại); F2, F3.

### 4.10 Retry có hẹn giờ: ba queue TTL cố định + dead-letter về queue chính

> **Nhóm chọn ba queue `summaries.retry.1s`, `.3s`, `.9s`, mỗi queue có `x-message-ttl` cố định và dead-letter về `summaries` qua exchange mặc định; không worker nào đọc các queue này.**
>
> - Dùng tính năng có sẵn của RabbitMQ, không cần plugin.
> - TTL cố định theo queue nên mọi message trong cùng queue có cùng thời hạn: thứ tự hết hạn đúng bằng thứ tự vào.
> - Thứ tự an toàn: ghi lần xử lý `TRANSIENT_ERROR` → publish **bản sao** sang queue retry đúng mức, chờ confirm → ack bản gốc. Bản gốc chỉ rời queue chính khi bản sao đã an toàn.
> - Khoảng chờ đo được từ `processing_attempts`: F2 ≈ 1,01 s và 3,02 s; F4 ≈ 1,02 s, 3,05 s, 9,02 s.
>
> **Không chọn:**
> - **`nack(requeue=true)`**: message quay lại ngay, worker gọi dồn vào nhà cung cấp đang trả 429 (quy tắc 4).
> - **Một queue retry với TTL theo từng message**: RabbitMQ chỉ loại message hết hạn khi nó lên tới đầu queue; message chờ 9 s đứng đầu sẽ chặn message chờ 1 s phía sau.
> - **Plugin `rabbitmq_delayed_message_exchange`**: không có sẵn trong image chuẩn, phải cài thêm.
> - **`setTimeout` trong worker rồi xử lý lại**: giữ message ở trạng thái unacked, chiếm chỗ prefetch; worker sập là mất hẹn.
>
> **Đánh đổi chấp nhận:** ba tên queue thay cho một tên `summaries.retry` trong đề (cùng vai trò, ghi rõ trong tài liệu). Khe nhỏ: worker sập giữa lúc publish bản sao và lúc ack → có hai bản cùng `message_id`; lớp chặn ở §4.7 đảm bảo không có bản tóm tắt thứ hai.
>
> **Ở đâu / bằng chứng:** `assertTopology` trong `shared/topology.js`, `onFailure` trong `services/worker/index.js`; `tests/unit/topology.test.js`; F2, F4.

### 4.11 Đếm lượt trong DB; tối đa 4 lần tính từ lần replay gần nhất

> **Nhóm chọn đếm số lần xử lý theo `message_id` trong `processing_attempts`; số thứ tự đánh liên tục; trần 4 lần tính từ lần replay gần nhất; lần `CRASHED` cũng tính.**
>
> - Bộ đếm trong RAM về 0 khi worker khởi động lại: một message làm sập worker sẽ bị giao lại mãi. Đếm trong DB thì worker nào nhận, sập bao nhiêu lần, con số vẫn đúng.
> - Tính cả CRASHED: đủ 4 lần thì worker chuyển thẳng message vào DLQ với lý do `ATTEMPTS_EXHAUSTED`, không xử lý nữa.
> - **Chỗ đề để ngỏ:** đề yêu cầu "tối đa 4 lần" nhưng F4 cần lần thứ 5 sau replay. Nhóm hiểu là tối đa 4 lần kể từ lần replay gần nhất (bảng `replays`); số thứ tự vẫn liên tục để lịch sử một message đọc liền mạch.
>
> **Không chọn:**
> - **Biến đếm trong RAM**: mất khi worker khởi động lại (đề cấm).
> - **Đếm bằng header `x-death` hoặc header tự gắn**: mất khi worker sập trước lúc republish; không thấy được trong DB.
> - **`x-delivery-count` của quorum queue**: chỉ đếm lần giao lại, không đếm các lần đi qua queue retry; nhóm không dùng quorum queue.
>
> **Đánh đổi chấp nhận:** thêm một truy vấn đếm mỗi lần nhận message.
>
> **Ở đâu / bằng chứng:** `openAttempt` trong `services/worker/index.js`; F4: lần 1–4 `TRANSIENT_ERROR`, lần 5 (sau replay) `SUCCEEDED`, cùng `message_id`, LLM 5 lần.

### 4.12 DLQ kèm header lỗi; replay đúng một message, giữ nguyên message_id

> **Nhóm chọn: lỗi vĩnh viễn hoặc hết lượt → một transaction (lần xử lý + job `DEAD_LETTERED`) → publish vào `summaries.dlq` có confirm, kèm header → ack. Replay qua `POST /admin/dlq/:message_id/replay`.**
>
> - Header DLQ: `x-error-type`, `x-error-code`, `x-error-detail`, `x-attempts`, `x-attempts-since-replay`, `x-reason`, `x-correlation-id`, `x-worker-id`, `x-dead-lettered-at`: đủ "loại lỗi, số lần, correlation_id" của quy tắc 6.
> - Thứ tự DB trước, DLQ sau đúng như bài giảng mô tả khoảng hở 2.
> - Replay: mở channel riêng, lấy lần lượt từng message trong DLQ và giữ ở trạng thái chưa ack tới khi gặp đúng `message_id` (RabbitMQ không có lệnh lấy theo id) → transaction đưa job về `QUEUED` và ghi `replays` → publish vào `summaries` có confirm với **nguyên `message_id`** → ack bản trong DLQ; các message khác được trả lại DLQ.
> - Giữ `message_id` để lịch sử liền mạch và đếm lượt đúng (quy tắc 7).
>
> **Không chọn:**
> - **"Move messages" / shovel trên giao diện quản trị**: không cập nhật job, không ghi `replays`, không chọn được từng message.
> - **Replay bằng message mới**: lịch sử tách đôi, đếm lượt lại từ đầu.
> - **Bỏ message lỗi vĩnh viễn**: mất dấu, không sửa rồi chạy lại được.
>
> **Đánh đổi chấp nhận:** replay quét DLQ tuyến tính (DLQ nhỏ, chấp nhận được); khoảng hở 2.
>
> **Ở đâu / bằng chứng:** `deadLetter` trong `services/worker/index.js`, `services/api/replay.js`; F3 (header DLQ thật), F4 (replay, DLQ trống, `replays` 1 dòng).

### 4.13 Nhiều worker: competing consumers, prefetch = 1

> **Nhóm chọn hai worker cùng đọc `summaries` với `prefetch(1)`, gọi trước `consume` và gọi lại mỗi lần nối lại.**
>
> - Mỗi việc là một lời gọi LLM dài và tốn tiền: chia đều quan trọng hơn vài mili giây worker chờ broker giao message kế tiếp.
> - H1 (20 job, LLM giả 1 s): chia **10 / 10**, xong sau ≈ 10,3 s (một worker cần ít nhất 20 s); snapshot ngay sau khi gửi: đúng 2 message unacked, mỗi worker giữ một, phần còn lại chờ ở ready.
> - Worker sập chỉ làm đúng 1 message bị giao lại.
>
> **Không chọn:**
> - **Prefetch lớn**: worker kết nối trước ôm hết việc, worker sau ngồi không; khi sập, nhiều message (có thể đã commit) bị giao lại cùng lúc.
> - **Không giới hạn prefetch**: broker đẩy cả queue vào một worker.
> - **Một worker**: chậm gấp đôi và không chứng minh được competing consumers.
>
> **Đánh đổi chấp nhận:** worker chờ broker giao message kế tiếp sau mỗi ack, không đáng kể so với thời gian một việc. Giá trị ghi ở [docs/CONFIG.md](docs/CONFIG.md) như đề yêu cầu.
>
> **Ở đâu / bằng chứng:** `onReady` trong `services/worker/index.js`, `PREFETCH` trong `docker-compose.yml`; H1.

### 4.14 Giữ thứ tự theo video bằng kiểm tra version

> **Nhóm chọn: version tăng dần theo video được cấp khi tạo job; bản hiện tại chỉ được cập nhật khi version mới hơn: `UPDATE videos SET current_version=$v, current_job_id=$j WHERE id=$vid AND current_version < $v` (trong transaction ở bước 6).**
>
> - Bài giảng (slide V1) và ca F7 chỉ định cách này.
> - Hai worker vẫn chạy song song cho cùng một video.
> - `UNIQUE(video_id, version)` là lớp chặn cuối cho việc cấp version.
> - F7: version 1 (LLM 3 s) commit sau version 2 (LLM 1 s); `GET /videos/V7/summary` vẫn trả version 2, khớp truy vấn "version lớn nhất đã DONE".
>
> **Không chọn:**
> - **Cùng key thì một worker** (chia queue theo hash `video_id`, consistent-hash exchange): thêm topology, mất cân bằng tải khi một video có nhiều yêu cầu.
> - **Chỉ chạy một worker**: hết song song.
> - **Kafka partition theo key**: phải đổi broker.
>
> **Đánh đổi chấp nhận:** yêu cầu cũ vẫn tốn một lời gọi LLM dù kết quả không thành bản hiện tại.
>
> **Ở đâu / bằng chứng:** `createJob` (API), bước 6 của `processMessage` (worker), `GET /videos/:video_id/summary`; F7.

### 4.15 LLM giả: mock-llm là service HTTP riêng

> **Nhóm chọn một service `mock-llm` (Express) chạy trong compose: độ trễ cấu hình được; luật lỗi `429` N lần, `503` kéo dài, `timeout`, hoặc chỉ đổi độ trễ, khớp theo `video_id` / `version` / `job_id`; đếm mọi lời gọi kể cả lời gọi bị lỗi.**
>
> - Đề cấm gọi LLM thật, không cần API key.
> - Worker gọi mock-llm qua mạng y như gọi nhà cung cấp thật: đường gọi LLM không có nhánh code "nếu đang test".
> - Đếm cả lời gọi bị lỗi vì F2 cần ra 3, F4 cần ra 4 rồi 5.
> - Luật khớp theo video/version nên test cài lỗi trước khi biết `job_id` (F7: version 1 chậm 3 s, version 2 nhanh 1 s).
>
> **Không chọn:**
> - **Stub trong process** (nock, thay `fetch`): không qua mạng thật; worker phải biết đang test.
> - **LLM thật**: đề cấm; tốn tiền, kết quả không lặp lại được.
> - **WireMock / MockServer**: cấu hình JSON dài, khó đếm lời gọi theo job.
>
> **Đánh đổi chấp nhận:** bộ đếm nằm trong RAM của mock-llm (reset ở đầu mỗi ca, chấp nhận được).
>
> **Ở đâu / bằng chứng:** `services/mock-llm/index.js`, [docs/openapi-mock-llm.yaml](docs/openapi-mock-llm.yaml); F2, F4, F7, F8.

### 4.16 Tắt process thật: marker dừng chờ + `docker compose kill`

> **Nhóm chọn biến `PAUSE_AT=<marker>`: ở lần xử lý đầu tiên, tới marker thì worker ghi log `MARKER_REACHED` rồi đứng chờ; script đọc log container, thấy dòng đó thì chạy `docker compose kill worker1` (SIGKILL), chụp snapshot, rồi `docker compose start worker1`.**
>
> - SIGKILL: process chết ngay, không chạy `catch` hay `finally` nào, giống mất điện. Kết nối TCP đứt và **chính broker** đưa message về ready: đi đúng đường code của sự cố thật.
> - Lệnh tắt, lệnh bật và thời điểm do script chạy nên được ghi vào evidence (đề yêu cầu).
> - Chỉ dừng ở lần xử lý đầu: bật lại với nguyên cấu hình thì lần giao lại chạy thẳng, không phải đổi biến môi trường giữa chừng.
> - Trong ca kill, tạm dừng W2 để message chắc chắn tới W1.
>
> **Không chọn:**
> - **Ném exception tại marker**: đề nói rõ không giống process bị tắt; code vẫn bắt được lỗi và tự quyết định.
> - **`process.exit()` trong code**: vẫn là code tự quyết, chạy exit handler.
> - **Worker tự gửi SIGKILL cho mình**: là tắt thật, nhưng không có lệnh tắt từ ngoài để ghi làm bằng chứng.
> - **`docker compose stop`**: gửi SIGTERM, worker tắt êm.
>
> **Đánh đổi chấp nhận:** script phải đọc log container.
>
> **Ở đâu / bằng chứng:** `services/worker/markers.js`, `scripts/lib/crash-demo.js`; F1, F5, F8: mục "Lệnh đã chạy" trong `evidence/<ca>/latest.md`.

### 4.17 Triển khai: Docker Compose, cổng loopback

> **Nhóm chọn Docker Compose với 6 service (`postgres`, `rabbitmq`, `mock-llm`, `api`, `worker1`, `worker2`); `npm run up` = `docker compose up -d --build --wait`.**
>
> - Một lệnh chạy được ở mọi máy có Docker; không cài RabbitMQ, PostgreSQL lên máy chấm.
> - Mọi cổng khai báo `127.0.0.1:port`: đúng ràng buộc chỉ mở loopback.
> - Image ghim phiên bản (`postgres:17`, `rabbitmq:4.1-management`, `node:22-slim`), có healthcheck và `depends_on: service_healthy`.
> - Một image Node dùng chung cho api, worker, mock-llm; mỗi service chỉ khác lệnh chạy.
> - `restart: "no"`: worker bị kill nằm yên đến khi script bật lại (nếu Docker tự khởi động lại thì không quan sát được trạng thái lúc worker đang tắt).
> - Schema và dữ liệu mẫu nạp tự động khi volume còn trống (`docker-entrypoint-initdb.d`).
>
> **Không chọn:**
> - **Chạy Node trực tiếp trên máy**: tắt process bằng PID, khác nhau giữa Windows và macOS.
> - **Kubernetes / Helm**: nặng cho lab; pod bị kill sẽ tự khởi động lại.
> - **Cài broker, DB trực tiếp**: phụ thuộc môi trường từng máy.
>
> **Đánh đổi chấp nhận:** cần Docker Desktop; lần đầu tải image vài trăm MB.
>
> **Ở đâu / bằng chứng:** `docker-compose.yml`, `Dockerfile`; đã chạy thử từ đầu trên bản giải nén sạch của gói ZIP (§8).

### 4.18 Kiểm thử và evidence

> **Nhóm chọn `node:test` (có sẵn trong Node 22) cho 16 unit test và 5 test tích hợp gọi vào stack thật; 5 script demo + B0; mỗi ca bắt đầu bằng `reset()`; một hàm `snapshot()` dùng cho cả kiểm tra lẫn xuất bằng chứng.**
>
> - Kiểm trên dữ liệu, không kiểm bằng log: ba bảng, số ready/unacked/consumers của 5 queue (đếm bằng `rabbitmqctl list_queues`), bộ đếm mock-llm.
> - `reset()`: đưa worker về cấu hình chuẩn, xóa sạch 5 queue, `TRUNCATE … RESTART IDENTITY` rồi nạp lại `data/seed.sql`, reset mock-llm, chờ đủ consumer: mỗi ca chạy trên dữ liệu mới như đề yêu cầu.
> - Mỗi ca ghi `evidence/<ca>/latest.md` (người đọc) và `latest.json` (máy đọc): các bước, lệnh đã chạy kèm giờ, số đo, từng phép kiểm, mọi snapshot. Slide và REPORT.html đọc số liệu từ đây.
> - `npm run evidence:all` chạy trọn 11 ca bằng một lệnh và ghi `evidence/SUMMARY.md`, `evidence/test-output.txt`.
>
> **Không chọn:**
> - **Đếm message bằng management HTTP API**: số liệu của queue đang rảnh có thể cũ hàng chục giây; bản đầu của nhóm làm vậy và F2, F3, F4 rớt (§9.4).
> - **Testcontainers**: mỗi test dựng container mới, chậm, khó kill đúng marker.
> - **Jest / Vitest**: thêm dependency mà không cần cho test tích hợp kiểu này.
> - **Chụp màn hình làm bằng chứng**: không kiểm lại được, không so được với kết quả mong đợi.
>
> **Đánh đổi chấp nhận:** test tích hợp cần Docker và chạy tuần tự (khoảng 1 phút); trọn 11 ca khoảng 3 phút.
>
> **Ở đâu / bằng chứng:** `tests/`, `scripts/`, `tests/helpers/stack.js`, `tests/helpers/evidence.js`; [evidence/](evidence/).

### 4.19 Tài liệu API: OpenAPI 3.1 viết tay + Swagger UI

> **Nhóm chọn [docs/openapi.yaml](docs/openapi.yaml) (API, gồm cả schema message AMQP `SummarizeVideo`) và [docs/openapi-mock-llm.yaml](docs/openapi-mock-llm.yaml), phục vụ bằng Swagger UI tại http://127.0.0.1:3000/docs (chọn được hai đặc tả).**
>
> - Chuẩn mở, đọc được trên GitHub lẫn Swagger UI; "Try it out" gọi thẳng service (mock-llm bật CORS cho việc này).
> - Ghi rõ ngữ nghĩa mà code chỉ thể hiện ngầm: `202` chỉ sau confirm, `503` kèm `job_id`, các giá trị `outcome`, header DLQ.
> - Test `tests/unit/openapi.test.js` đọc route trực tiếp từ `services/api/index.js` và `services/mock-llm/index.js`, so với đặc tả theo cả hai chiều; kiểm mọi operation có `operationId`, `summary`, `responses`; và kiểm các trường message mà API publish trùng với schema `SummarizeVideo`. Thêm route mà quên tài liệu thì test đỏ.
> - `swagger-ui-express` đóng gói sẵn giao diện nên chạy offline.
>
> **Không chọn:**
> - **swagger-jsdoc** (đặc tả trong comment route): làm route khó đọc.
> - **Postman collection**: không phải chuẩn mở, khó đối chiếu với code bằng test.
> - **Redoc**: đẹp nhưng không có "Try it out".
> - **AsyncAPI** cho message: đúng chuẩn cho AMQP nhưng thêm công cụ cho đúng một loại message; một schema trong OpenAPI là đủ.
> - **Chỉ mô tả trong README**: không thử được request.
>
> **Đánh đổi chấp nhận:** schema phản hồi viết tay; test khóa path, method và trường message, chưa khóa từng schema phản hồi.
>
> **Ở đâu / bằng chứng:** `/docs`, `/openapi.json`, `/openapi-mock-llm.json` trong `services/api/index.js`; `tests/unit/openapi.test.js`.

### 4.20 Logging, trace và health

> **Nhóm chọn log dạng JSON Lines ra stdout (mỗi sự kiện một dòng: `ts`, `svc`, `event`, `job_id`, `message_id`, `correlation_id`…), gom bằng `docker compose logs`; nhật ký nghiệp vụ nằm trong bảng `processing_attempts`; health của worker bằng nhịp tim trong DB.**
>
> - `correlation_id` đi suốt hành trình: header `X-Correlation-Id` (hoặc API tự sinh) → cột `jobs.correlation_id` → thuộc tính message → mọi dòng log của worker → header `x-correlation-id` khi vào DLQ. Một giá trị nối được log của API, worker và DLQ.
> - JSON Lines ra stdout là định dạng mà ELK, Loki, CloudWatch gom được mà không phải đổi code.
> - Bảng `processing_attempts` trả lời được bằng SQL những câu mà log khó trả lời: job nào bị thử lại mấy lần, worker nào, mất bao lâu.
> - Script demo đọc chính log JSON để bắt `MARKER_REACHED` và cấu hình `pause_at` của worker.
> - Worker không mở cổng HTTP; mỗi worker ghi nhịp tim vào `worker_heartbeats` 5 s một lần, `GET /health` báo worker `down` nếu quá 15 s.
>
> **Không chọn:**
> - **Dựng ELK / Loki trong lab**: tốn vài GB RAM, không chứng minh thêm điều gì cho bài message broker; định dạng log đã sẵn sàng để đẩy vào sau.
> - **OpenTelemetry + Jaeger**: trace phân tán đẹp nhưng cần thêm collector; `correlation_id` đã đủ để nối log ba thành phần.
> - **winston / pino**: thêm dependency cho vài loại sự kiện; hàm log 10 dòng là đủ.
> - **Worker mở cổng HTTP health**: thêm cổng chỉ để báo còn sống.
>
> **Đánh đổi chấp nhận:** chưa có dashboard log tập trung; chưa có metric (Prometheus) cho độ dài queue và số lần retry.
>
> **Ở đâu / bằng chứng:** `shared/log.js`, `GET /health`; `npm run logs`.

## 5. Bảng tóm tắt lựa chọn

| # | Hạng mục | Lựa chọn | Phương án đã loại | Lý do chính | Bằng chứng |
| --- | --- | --- | --- | --- | --- |
| 1 | Cách xử lý | Queue + 202 + `status_url` | Đồng bộ, RPC qua broker, webhook | Client không chờ thời gian xử lý | B0, H0 |
| 2 | Broker | RabbitMQ 4.1 classic durable | Kafka, SQS, Redis/BullMQ, quorum queue | Có sẵn confirm, ack, redelivered, TTL + DLX | F6 |
| 3 | Stack | Node.js 22 + Express 5 | Spring AMQP, NestJS, Celery, TypeScript | Thấy rõ cơ chế; dùng chung code | test |
| 4 | Cơ sở dữ liệu | PostgreSQL 17 | MySQL, SQLite, MongoDB | Transaction, UNIQUE, advisory lock, mã lỗi | F5 |
| 5 | Thư viện AMQP | amqplib + nối lại tự viết | amqp-connection-manager, rascal | Không đệm message trong RAM | F6 |
| 6 | Điều kiện 202 | Ghi job → persistent → confirm ≤ 5 s | Publish trước, không confirm, outbox | 202 có căn cứ; khoảng hở 1 nhìn thấy được | H0, F6 |
| 7 | Ack | Sau commit; idempotent theo trạng thái + UNIQUE | Auto-ack, cờ redelivered, bảng chống trùng | Không mất việc, không làm lặp | F1, F5 |
| 8 | Nhật ký lần xử lý | Transaction riêng; CRASHED khi giao lại | Gộp bước 6, chỉ log | Process chết vẫn có dấu vết | F1, F8 |
| 9 | Phân loại lỗi | Theo mã; lỗi lạ = tạm thời | Dò chữ, retry hết, DLQ hết | Ổn định qua phiên bản | F3, unit |
| 10 | Retry | 3 queue TTL cố định + DLX | nack requeue, TTL theo message, plugin, setTimeout | Không dồn request, không chặn đầu hàng | F2, F4 |
| 11 | Đếm lượt | DB theo `message_id`, trần từ lần replay | RAM, header, x-delivery-count | Sống qua worker sập; replay chạy được | F4 |
| 12 | DLQ + replay | Header lỗi; replay giữ `message_id` | Move/shovel, message mới | Đủ thông tin; lịch sử liền mạch | F3, F4 |
| 13 | Nhiều worker | 2 worker, prefetch 1 | Prefetch lớn, 1 worker | Chia đều; sập chỉ 1 message | H1 |
| 14 | Thứ tự | Kiểm tra version | Key về một worker, Kafka partition | Giữ song song | F7 |
| 15 | LLM giả | mock-llm riêng, luật lỗi, bộ đếm | Stub trong process, LLM thật, WireMock | Worker không có nhánh test | F2, F8 |
| 16 | Tắt process | `PAUSE_AT` + `docker compose kill` | Exception, `process.exit`, `docker stop` | SIGKILL thật, có lệnh để ghi | F1, F5, F8 |
| 17 | Triển khai | Docker Compose, loopback, healthcheck | Chạy trực tiếp, Kubernetes | Một lệnh, giống nhau mọi máy | compose |
| 18 | Kiểm thử | node:test, stack thật, snapshot, rabbitmqctl | Management API, Testcontainers, Jest | Kiểm trên dữ liệu chính xác | evidence/ |
| 19 | Tài liệu API | OpenAPI 3.1 + Swagger UI, có test khóa | swagger-jsdoc, Postman, Redoc, AsyncAPI | Chuẩn mở, thử được, khớp code | unit |
| 20 | Logging | JSON Lines + `correlation_id`; nhịp tim DB | ELK/Loki trong lab, OpenTelemetry, winston | Nối log cả hành trình; sẵn cho ELK | logs |

## 6. Tám quy tắc: ở đâu trong code, kiểm bằng ca nào

| # | Quy tắc | Ở đâu | Bỏ quy tắc thì | Ca |
| --- | --- | --- | --- | --- |
| 1 | 202 sau publisher confirm; queue durable, message persistent; không confirm → 503 | `POST /summaries`; `publishConfirm` (`shared/amqp.js`); `shared/topology.js` | Broker khởi động lại làm mất message, client đã nhận 202 | F6 |
| 2 | Tắt auto-ack; ack sau commit | `noAck: false`; `ch.ack` sau `processMessage` | Worker sập giữa chừng thì mất việc | F1 |
| 3 | Chỉ xử lý khi job còn QUEUED; `UNIQUE(job_id)`; nhận lại → DUPLICATE rồi ack | `processMessage`; `db/001_schema.sql` | Giao lại sau commit gọi LLM lần nữa, bản tóm tắt thứ hai | F5, H1 |
| 4 | Lỗi tạm thời chờ 1, 3, 9 s; không nack requeue | `onFailure`; `assertTopology` | Gọi dồn vào nhà cung cấp đang trả 429 | F2 |
| 5 | Đếm lượt trong `processing_attempts`, tối đa 4 | `openAttempt` | Bộ đếm RAM về 0, message làm sập worker bị giao lại mãi | F4 |
| 6 | Vĩnh viễn hoặc hết lượt → DEAD_LETTERED + DLQ kèm loại lỗi, số lần, `correlation_id` | `deadLetter` | Thử lại lỗi không tự hết; client thấy QUEUED mãi | F3, F4 |
| 7 | Replay giữ nguyên `message_id` | `services/api/replay.js` | Lịch sử tách đôi, đếm lượt lại từ đầu | F4 |
| 8 | Chỉ cập nhật bản hiện tại khi version mới hơn | bước 6 của `processMessage` | Yêu cầu cũ xong sau ghi đè bản mới | F7 |

## 7. Quá trình V0 → V3

| Bản | Nội dung | Ca kiểm | Quyết định chính |
| --- | --- | --- | --- |
| V0 | Bản đồng bộ `POST /v0/summaries` để so sánh; mock-llm có độ trễ và bộ đếm | B0 | Giữ V0 thành route riêng để đo lại bất cứ lúc nào trên cùng bản build (§4.1) |
| V1 | Queue, 202/503 sau confirm, ack sau commit, ghi lần xử lý, 2 worker, kiểm tra version, GET trạng thái, health | H0, H1, F7 | §4.5–4.8, 4.13, 4.14 |
| V2 | Phân loại lỗi, 3 queue retry, đếm lượt trong DB, DLQ có header, replay giữ `message_id` | F2, F3, F4 | §4.9–4.12 |
| V3 | Marker + kill thật, API/worker tự nối lại sau khi broker khởi động lại, ghi nhận khoảng hở | F1, F5, F6, F8 | §4.16, 4.5 |
| Hoàn thiện | OpenAPI + Swagger UI, log JSON có `correlation_id`, unit test, evidence tự động, slide và REPORT.html lấy số liệu thật | — | §4.18–4.20 |

## 8. Kiểm thử và evidence

**Cách chạy.** `npm run up` rồi `npm run evidence:all` (khoảng 3 phút). Kết quả: [evidence/SUMMARY.md](evidence/SUMMARY.md), [evidence/test-output.txt](evidence/test-output.txt), `evidence/<ca>/latest.md`. Gói ZIP đã được giải nén ra thư mục sạch, cài bằng `npm ci`, dựng lại toàn bộ stack từ volume trống và chạy lại đủ 11 ca trước khi nộp.

**Unit test (không cần Docker, `npm run test:unit`).** `openapi.test.js` (tài liệu khớp route và message), `errors.test.js` (phân loại lỗi theo mã), `topology.test.js` (5 queue durable, TTL và dead-letter của queue retry, cấu hình mặc định, ba marker).

**11 tình huống: mong đợi của đề và thực tế.**

| Ca | Tình huống | Loại | Mong đợi (đề) | Thực tế |
| --- | --- | --- | --- | --- |
| B0 | Bản đồng bộ để so sánh | Đo | Thời gian phản hồi hai bản; thời điểm DONE ở bản queue | V0 ≈ 2 031 ms/request; queue ≈ 13 ms; tạo → DONE 2,0 · 2,0 · 4,0 · 4,0 · 6,0 s |
| H0 | Chạy bình thường | Test tự động | 202 trước khi xong; DONE, 1 bản, 1 SUCCEEDED, LLM 1, queue trống | Đúng như mong đợi; hỏi ngay sau 202 vẫn QUEUED |
| H1 | 20 job, hai worker | Demo | 20 DONE, 20 bản, cả hai worker, không job nào 2 SUCCEEDED, LLM 20 | W1 10, W2 10; ≈ 10,3 s; LLM 20 |
| F1 | Kill tại `before_llm_call` | Demo, kill thật | Khi tắt: QUEUED, chờ giao lại, LLM 0. Sau: redelivered, DONE, 1 bản, LLM 1 | Khi tắt: QUEUED, `summaries` 1/0, LLM 0. Sau: [CRASHED, SUCCEEDED ↻], 1 bản, LLM 1 |
| F2 | LLM 429 hai lần đầu | Test tự động | 2 TRANSIENT + 1 SUCCEEDED, đúng policy, 1 bản, LLM 3 | Chờ ≈ 1,01 / 3,02 s; LLM 3 |
| F3 | V9 không có âm thanh | Test tự động | 1 PERMANENT, không thử lại, LLM 0, DEAD_LETTERED, DLQ đủ trường | Đúng; header DLQ đủ `message_id`, loại lỗi, số lần, `correlation_id` |
| F4 | 503 kéo dài, rồi replay | Test tự động | 4 TRANSIENT, DEAD_LETTERED, DLQ; replay cùng `message_id` → DONE, 1 bản, DLQ trống | Chờ ≈ 1 / 3 / 9 s; `x-attempts=4`, `MAX_ATTEMPTS`; lần 5 SUCCEEDED; LLM 5 |
| F5 | Kill tại `after_commit_before_ack` | Demo, kill thật | Đã có bản tóm tắt; sau: giao lại, DUPLICATE, 1 bản, LLM 1, đã ack | Khi tắt: DONE, 1 bản, `summaries` 1/0. Sau: [SUCCEEDED, DUPLICATE ↻], LLM 1, queue trống |
| F6 | Broker dừng rồi chạy lại | Demo | 503 khi broker dừng; ghi nhận job QUEUED không có message; 5 job trước đó DONE | 503 sau ≈ 11 ms; job 6 QUEUED, 0 lần xử lý; 5 message còn sau khởi động lại; 5 DONE |
| F7 | Hai yêu cầu cùng V7 | Test tự động | v1 xong sau v2; cả hai DONE; bản hiện tại v2 | Đúng; khớp truy vấn "version lớn nhất đã DONE"; LLM 2 |
| F8 | Kill tại `after_llm_before_commit` | Demo, kill thật | Giao lại, DONE, 1 bản, LLM 2 (khoảng hở 3) | [CRASHED, SUCCEEDED], 1 bản, **LLM 2** |

**Bằng chứng nộp cho mọi tình huống** (đúng danh sách của đề): snapshot các bảng `jobs`, `summaries`, `processing_attempts`; số message ready và unacked ở từng queue; số lần mock-llm được gọi; marker, lệnh tắt và bật process, thời điểm xảy ra.

## 9. Phân tích lỗi và khoảng hở

### 9.1 Ba khoảng hở còn lại

Tám quy tắc không chặn được mọi thứ. Cả ba khoảng hở có chung một gốc: **phải ghi vào hai hệ thống mà không có transaction chung**; process có thể chết đúng giữa hai lần ghi.

| # | Ghi lần 1 | Ghi lần 2 | Sập ở giữa thì | Bằng chứng | Hướng xử lý |
| --- | --- | --- | --- | --- | --- |
| 1 | Job vào DB | Message vào broker | Job QUEUED không có message, không ai xử lý | F6: job 6 QUEUED, 0 lần xử lý | Transactional outbox (Block 9) |
| 2 | Job DEAD_LETTERED vào DB | Message vào DLQ | DB nói đã dừng, DLQ không có message | (không có ca riêng) | Outbox, hoặc đối soát định kỳ DB ↔ DLQ |
| 3 | Gọi LLM (ra ngoài) | Commit vào DB | LLM bị gọi lại, tính tiền 2 lần | F8: mock-llm đếm 2 | Idempotency key phía nhà cung cấp |

Đề yêu cầu **ghi nhận** các khoảng hở bằng dữ liệu. Nhóm không xóa job khi publish lỗi, không thử lại trong RAM, không "sửa" con số 2 ở F8.

### 9.2 Khe nhỏ cùng họ

Worker sập giữa lúc publish bản sao sang queue retry và lúc ack bản gốc thì có hai bản cùng `message_id` (một ở retry, một được giao lại). Lớp chặn ở §4.7 (trạng thái job + `UNIQUE(job_id)`) đảm bảo không có bản tóm tắt thứ hai; tối đa thêm một lời gọi LLM.

### 9.3 Lỗi hạ tầng ở bước 1

Nếu chính DB không ghi được dòng lần xử lý (DB sập), worker chưa đếm được lượt nên không thể quyết định retry hay DLQ. Riêng trường hợp hạ tầng này, worker chờ 2 s rồi trả message về queue (`nack` có requeue). Đây là ngoại lệ duy nhất có requeue ngay và không áp dụng cho lỗi từ LLM; lỗi LLM luôn đi qua queue retry.

### 9.4 Lỗi nhóm đã gặp và sửa trong quá trình làm

| Lỗi | Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- | --- |
| Đếm message sai | F2, F3, F4 rớt: queue đã trống mà vẫn báo còn 1 message (và ngược lại) | Số liệu của management HTTP API với queue đang rảnh không được cập nhật kịp, dù đã đặt `collect_statistics_interval = 1000` | Đếm bằng `rabbitmqctl list_queues` (hỏi thẳng các queue process) |
| Đo khoảng chờ | (phòng tránh từ đầu) | `now()` trong transaction trả về giờ bắt đầu transaction | Mọi mốc thời gian dùng `clock_timestamp()` |
| Ảnh chụp lúc đang chạy ở H1 | Ở chế độ trình bày, người demo chờ lâu thì 20 job đã xong trước khi chụp | Bước chụp nằm sau một lần nhấn Enter | Chụp ngay trong cùng bước gửi 20 yêu cầu |
| RabbitMQ không khởi động trên bản giải nén sạch | Lần chạy thử gói ZIP ở thư mục mới: container `rabbitmq` thoát với lỗi `eacces` khi đọc `/var/lib/rabbitmq/.erlang.cookie` | Healthcheck chạy `rabbitmq-diagnostics` bằng root; khi máy chậm (vừa build image), lệnh này chạy trước lúc broker kịp tạo cookie nên tạo ra cookie thuộc root, broker chạy bằng user `rabbitmq` không đọc được | Healthcheck chạy bằng `gosu rabbitmq`; lệnh `rabbitmqctl` trong test chạy với `-u rabbitmq`. Chạy lại gói sạch: 11/11 đạt |
| Bằng chứng F5 bị ghi đè | Thử chế độ trình bày bằng stdin dạng pipe làm script dừng giữa chừng | `readline` đóng khi stdin hết dữ liệu | Hàng chờ dòng cho stdin không phải terminal; chạy lại F5 |

## 10. Giới hạn và hướng phát triển

- Ba khoảng hở ở §9.1; Block 9 xử lý khoảng hở 1 (và 2) bằng transactional outbox; khoảng hở 3 cần idempotency key phía nhà cung cấp LLM.
- RabbitMQ và PostgreSQL chạy một node, không có HA.
- Không có xác thực ở API và các route `/admin` (replay DLQ); tài khoản `app/app` chỉ dùng trong lab. Bù lại mọi cổng chỉ mở trên 127.0.0.1.
- Chưa có metric (độ dài queue, số lần retry) và dashboard log tập trung; log đã ở dạng JSON Lines để đẩy vào ELK/Loki về sau.
- Kiểu kiểm tĩnh: chưa dùng TypeScript.

### 10.1 Các trường hợp chưa kiểm bằng ca riêng

| Trường hợp | Tình trạng |
| --- | --- |
| Fault `timeout` của mock-llm | Có sẵn trong mock-llm; phân loại `LLM_TIMEOUT` có unit test; chưa có ca tích hợp riêng |
| Khoảng hở 2 | Chưa tái hiện (cần một marker giữa ghi DEAD_LETTERED và publish DLQ) |
| Message hỏng / thiếu `job_id` | Có xử lý (`INVALID_MESSAGE` → DLQ) và unit test phân loại; chưa có ca tích hợp |
| Tải lớn, nhiều video đồng thời | Chưa đo |
| Mất kết nối DB giữa chừng | Có đường xử lý (§9.3); chưa có ca tái hiện |

## 11. Trả lời câu hỏi kết thúc

Tám câu hỏi kết thúc của bài giảng (slide 21), trả lời bằng chính hệ thống của nhóm.

1. **Worker bật auto-ack và sập khi đang xử lý: message ở đâu, job ở trạng thái nào?** Broker đã xóa message vì coi như xong. Job kẹt ở `QUEUED`, không còn message nào để giao lại. Vì vậy nhóm tắt auto-ack (§4.7).
2. **Worker commit xong thì sập, chưa ack: broker làm gì, dữ liệu nào chặn gọi LLM lần hai?** Broker giao lại message (F5). Worker đọc job thấy `DONE` nên ghi `DUPLICATE`, ack, không gọi LLM; `UNIQUE(job_id)` chặn bản tóm tắt thứ hai. Ack không chứng minh nghiệp vụ đã đúng.
3. **Worker gọi LLM xong thì sập, chưa commit: LLM bị gọi mấy lần, UNIQUE có chặn được không?** Hai lần (F8: mock-llm đếm 2). `UNIQUE` chỉ chặn bản tóm tắt thứ hai trong DB, không chặn lời gọi đã gửi ra ngoài. Đây là khoảng hở 3.
4. **Vì sao lỗi video không có âm thanh không nên thử lại?** Đó là lỗi vĩnh viễn: thử lại bao nhiêu lần video vẫn không có âm thanh. Thử lại chỉ làm chậm việc đưa vào DLQ và tốn tài nguyên (F3: 1 lần, LLM 0).
5. **LLM đang trả 429 mà worker nack để trả message về queue ngay: chuyện gì xảy ra?** Message được giao lại gần như tức thì, mỗi lần là thêm một request tới nhà cung cấp đang giới hạn tần suất, nên tiếp tục nhận 429. Nhóm dùng queue retry có TTL (§4.10).
6. **Hai yêu cầu tóm tắt V7 với tùy chọn khác nhau, hai worker xử lý: bản hiện tại có chắc là của yêu cầu sau?** Không: thứ tự giao khác thứ tự commit. Nhóm chỉ cập nhật bản hiện tại khi version mới hơn (F7: bản hiện tại vẫn là version 2).
7. **Broker quảng cáo exactly-once: lời gọi LLM có chắc chỉ bị tính tiền một lần?** Không. Cam kết đó chỉ đúng trong phạm vi broker tự định nghĩa; lời gọi ra bên ngoài nằm ngoài phạm vi.
8. **API ghi job rồi sập trước khi publish: job ở trạng thái nào, ai xử lý tiếp?** Job ở `QUEUED` nhưng không có message nên không worker nào nhận. Đây là dual-write, khoảng hở 1 (F6, job 6); Block 9 xử lý bằng outbox.

## 12. Kết luận

Nhóm chuyển việc tóm tắt video từ xử lý đồng bộ sang giao việc qua RabbitMQ: client nhận `202` sau khoảng mười mili giây thay vì chờ hết thời gian gọi LLM. Tám quy tắc của đề được hiện thực và chứng minh trên dữ liệu thật qua 11 tình huống (11/11, 109/109 phép kiểm), kể cả khi worker bị SIGKILL ở ba điểm khác nhau và khi broker dừng rồi chạy lại. Công thức xuyên suốt là **at-least-once + worker idempotent**: không mất việc, lần làm lặp thì vô hại. Ba khoảng hở còn lại đều xuất phát từ việc ghi vào hai hệ thống không có transaction chung; nhóm ghi nhận chúng bằng bằng chứng (F6, F8) để xử lý tiếp ở Block 9.

## Phụ lục A: Thư viện và phiên bản

| Thành phần | Phiên bản | Dùng cho |
| --- | --- | --- |
| Node.js / npm | 22.16.0 / 11.7.0 | Runtime (yêu cầu ≥ 22) |
| Docker / Docker Compose | 29.5.2 / 5.1.4 | Chạy 6 service |
| RabbitMQ (image `rabbitmq:4.1-management`) | 4.1 | Message broker, giao diện quản trị |
| PostgreSQL (image `postgres:17`) | 17 | Cơ sở dữ liệu |
| Node image (`node:22-slim`) | 22 | Image chung cho api, worker, mock-llm |
| express | 5.3.0 | HTTP server (API, mock-llm) |
| amqplib | 0.10.9 | Client AMQP 0-9-1, ConfirmChannel |
| pg | 8.23.1 | Client PostgreSQL |
| swagger-ui-express | 5.0.1 | Swagger UI tại `/docs` |
| yaml | 2.9.1 | Đọc `docs/openapi*.yaml` (API và unit test) |

Không có devDependency: test dùng `node:test` và `node:assert` có sẵn.

## Phụ lục B: Lệnh chấm nhanh

```bash
npm ci
npm run test:unit          # 16 unit test, không cần Docker
npm run up                 # build và chạy 6 service, chờ healthy
npm run evidence:all       # 11 ca + test, ghi evidence/, cập nhật slide và REPORT.html (~3 phút)
# http://127.0.0.1:3000/docs     Swagger UI (API + mock-llm)
# http://127.0.0.1:3000/health   Health
# http://127.0.0.1:15672         RabbitMQ (app / app)
npm run demo:f5            # chạy một demo ở chế độ trình bày (Enter từng bước)
npm run down               # tắt
```

## Phụ lục C: Tài liệu liên quan

| Tài liệu | Nội dung |
| --- | --- |
| [README.md](README.md) | Hướng dẫn triển khai |
| [REPORT.html](REPORT.html) | Báo cáo dạng slide: slide thuyết trình + phần bổ sung lựa chọn, chế độ đọc tài liệu |
| [AUDIT.md](AUDIT.md) | Đối chiếu yêu cầu đề ↔ hiện thực ↔ bằng chứng |
| [SUBMISSION.md](SUBMISSION.md) | Thông tin gói nộp |
| [data/README.md](data/README.md) | Dữ liệu mẫu |
| [docs/openapi.yaml](docs/openapi.yaml), [docs/openapi-mock-llm.yaml](docs/openapi-mock-llm.yaml) | Đặc tả OpenAPI 3.1 |
| [docs/SPEC.md](docs/SPEC.md), [docs/CONFIG.md](docs/CONFIG.md) | Contract, 7 bước worker, bảng cấu hình |
| [docs/NGUYEN-LY-VA-LUA-CHON.md](docs/NGUYEN-LY-VA-LUA-CHON.md) | Nguyên lý hoạt động |
| [docs/slides.html](docs/slides.html), [docs/KICH-BAN-THUYET-TRINH.md](docs/KICH-BAN-THUYET-TRINH.md), [docs/HUONG-DAN-DEMO.md](docs/HUONG-DAN-DEMO.md) | Slide thuyết trình, kịch bản, hướng dẫn demo |
| [evidence/](evidence/) | Bằng chứng 11 tình huống, kết quả test |
