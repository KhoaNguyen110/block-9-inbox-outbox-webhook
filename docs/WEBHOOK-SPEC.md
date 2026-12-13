# Bài thực hành tiếp theo: giao kết quả qua webhook

Đặc tả này chép lại hợp đồng trong các ảnh đề bài. `docs/SPEC.md` vẫn là đặc tả của bài RabbitMQ trước đó; mã trong `services/api` và `services/worker` giữ nguyên.

## Phạm vi và ánh xạ

Bài cũ là luồng tạo yêu cầu tóm tắt qua RabbitMQ, chưa phải sender/outbox của bài này. Bài webhook dùng fixture đã có kết quả J42 (V7, version 1), J43 (V7, version 2); không gọi LLM. Hiện thực bổ sung nằm trong `webhook/`, không đưa broker, CDC hay distributed transaction vào luồng webhook.

| Thành phần đề bài | Mã hiện thực | Tiến trình |
|---|---|---|
| Sender API | `webhook/sender-api.js` | `sender-api`, loopback :3100 |
| Relay | `webhook/relay.js` | `relay`, một instance, advisory lock |
| Receiver API | `webhook/receiver-api.js` | `receiver-api`, loopback :3200 |
| Receiver worker | `webhook/receiver-worker.js` | `receiver-worker` |
| DB sender | `webhook_sender` / role `webhook_sender` | PostgreSQL :55433 |
| DB receiver | `webhook_receiver` / role `webhook_receiver` | Cùng server, khác database và quyền CONNECT |
| Harness | `scripts/webhook/evidence.js` | Chờ marker, đọc hai DB, kill PID thật |

Tên bảng và sáu route dùng đúng tên trong đề; không cần đổi tên để né xung đột với bài cũ vì chạy DB và cổng riêng.

```mermaid
flowchart LR
  C[Client / dashboard local] --> S[Sender API :3100]
  S -->|Một transaction: DONE + outbox| SD[(DB sender)]
  SD --> R[Relay]
  R -->|POST raw bytes + HMAC| A[Receiver API :3200]
  A -->|INSERT inbox rồi COMMIT| RD[(DB receiver)]
  A -->|202 chỉ sau COMMIT| R
  R -->|Transaction: attempt + DELIVERED| SD
  RD --> W[Receiver worker]
  W -->|Một transaction: projection + PROCESSED| RD
```

## API bắt buộc

| Route | Contract |
|---|---|
| Sender `POST /jobs/:job_id/complete` | Lock job bằng `FOR UPDATE`. Một transaction đổi READY thành DONE và INSERT `summary.completed` vào outbox. 200 `{job_id,event_id}` sau commit. Gọi lại job DONE trả event cũ, không tạo event mới. Job không tồn tại: 404. |
| Sender `GET /events/:event_id` | Outbox, raw body, vòng replay, tất cả attempts (ID, lượt trong vòng, bắt đầu/kết thúc, HTTP status, outcome), audit replay. Không có: 404. |
| Sender `POST /events/:event_id/replay` | Chỉ DEAD; lock outbox, giữ ID/raw body, mở vòng mới có tối đa 4 lần gửi và ghi `event_replays`. Event chưa DEAD: 409. Không có: 404. |
| Receiver `POST /webhooks/summaries` | Xác thực HMAC trên raw bytes trước parse/schema. INSERT inbox rồi commit trước 202. Bản sao cùng source/ID và **cùng raw bytes**: 202. ID cũ khác body: 409. Chữ ký/timestamp sai: 401. JSON/schema sai: 400. |
| Receiver `GET /inbox/:event_id` | Source cấu hình, RECEIVED/PROCESSED, received_at, processed_at, body SHA256. Không có: 404. |
| Receiver `GET /videos/:video_id/summary` | Version hiện tại, summary, applied_count và event tạo ra projection. Chưa có: 404. |

`GET /health` ở mỗi API kiểm tra DB của chính phía đó. Dashboard và `/admin/snapshot`, `/admin/evidence` là phần trình bày bổ sung, chỉ mở loopback; sender lấy trạng thái receiver qua HTTP, không mở transaction xuyên hai DB. Snapshot mỗi DB dùng transaction READ ONLY REPEATABLE READ riêng; hai snapshot không cam kết cùng một thời điểm toàn cục.

## Schema và transaction

Migration ở `webhook/db/sender.sql`, `receiver.sql`; fixture ở `fixture.sql`. Chạy lại migration an toàn, không reset dữ liệu. Reset chỉ có trong harness với các bảng thuộc hai DB webhook.

- Sender `jobs`: job_id, video_id, version, summary, READY/DONE, completed_at. UNIQUE(video_id,version).
- Sender `outbox`: event_id PK, job_id UNIQUE, raw_body BYTEA, PENDING/DELIVERED/DEAD, replay_round (bắt đầu 1), next_attempt_at, created_at, delivered_at. Trigger cấm thay raw body và định danh.
- Sender `delivery_attempts`: UUID attempt_id, event_id, replay_round, attempt_no (1–4), started_at, finished_at, http_status, request_timestamp, body_sha256, outcome, detail. UNIQUE(event_id,replay_round,attempt_no).
- Sender `event_replays`: event_id, vòng mới, thời điểm và reason thao tác.
- Receiver `inbox`: PK(source,event_id), raw_body, hash, payload JSONB, RECEIVED/PROCESSED, received_at, processed_at.
- Receiver `video_summaries`: video_id PK, version, summary, applied_count, source/event_id và updated_at.

Version lưu BIGINT, schema nhận số nguyên dương an toàn trong JavaScript. Lượt gửi đếm từ `delivery_attempts` trong DB; không dùng biến RAM. Mọi thời điểm lưu trong DB dùng `clock_timestamp()`. Transaction dùng duy nhất một client từ `pool.connect()` trong `webhook/shared/db.js`.

Worker lock inbox RECEIVED, upsert projection với điều kiện `EXCLUDED.version > video_summaries.version`, rồi đánh PROCESSED trong cùng transaction. `applied_count` chỉ tăng khi thực sự áp dụng version mới. Event bằng/cũ hơn vẫn PROCESSED nhưng không đổi nội dung hay count.

## Chữ ký và ranh giới bảo mật

```text
X-Webhook-Timestamp: <Unix seconds, integer>
X-Webhook-Signature: <64 hex characters>
X-Delivery-Attempt: <attempt UUID, chỉ để đối chiếu>

signed_bytes = UTF8(timestamp + ".") || raw_body_bytes
signature = hex(HMAC_SHA256(secret, signed_bytes))
```

Raw body chỉ serialize một lần lúc INSERT outbox; retry/replay đọc lại đúng BYTEA. Timestamp và chữ ký được tạo mới cho mỗi lần gửi, không sửa body. Receiver dùng `timingSafeEqual` sau khi kiểm tra định dạng/độ dài, chỉ chấp nhận timestamp lệch tối đa 300 giây cả quá khứ lẫn tương lai. `occurred_at` là thời gian tạo sự kiện, có thể cũ khi replay; không dùng nó để thay timestamp xác thực.

`source` lấy từ cấu hình gắn với shared secret, không tin header X-Webhook-Source. Schema kiểm tra object, trường bắt buộc, kiểu chuỗi/number, type, schema_version, ISO UTC hợp lệ và version nguyên dương. Một source/secret cố định phù hợp giới hạn một sender/một endpoint của bài.

Launcher sinh secret ngẫu nhiên 32 byte, giữ ở `.runtime/webhook/secret` đã gitignore; không gửi secret xuống browser hay ghi nó vào evidence. `.env.example` chỉ chứa placeholder. Có thể đặt `WEBHOOK_SECRET` qua biến môi trường để thay secret. Không tự nạp `.env.example` làm cấu hình.

Hai HTTP API bind `127.0.0.1`; Host ngoài loopback và mutation từ origin khác bị từ chối. HMAC xác thực nguồn/nội dung, không mã hóa nội dung; khi đưa ra mạng thực cần HTTPS và quản lý/luân phiên secret. Với bài local này, HMAC phù hợp hơn thêm OAuth/mTLS vì chỉ có một cặp dịch vụ.

## Relay, retry và phục hồi

Một relay giữ advisory lock suốt phiên. Claim event và INSERT attempt STARTED trong transaction, commit trước HTTP. Gọi endpoint cố định `/webhooks/summaries`, timeout 2 giây, `redirect: manual`.

| Kết quả | Xử lý |
|---|---|
| 2xx | Attempt ACKNOWLEDGED và outbox DELIVERED cùng commit |
| Timeout/lỗi kết nối/429/5xx | Attempt RETRYABLE; nếu còn lượt, next_attempt_at sau 1/3/9 giây; hết 4 lượt: DEAD |
| 429 có Retry-After hợp lệ | Chờ ít nhất max(backoff, Retry-After); hỗ trợ giây và HTTP-date |
| 3xx và 4xx khác | Attempt REJECTED, outbox DEAD; không theo redirect |
| Relay chết với STARTED | Lần khởi động sau đổi thành UNKNOWN, ghi finished_at. Không suy đoán receiver chưa nhận; gửi lại cùng event/raw body nếu còn lượt |

Attempt UNKNOWN vẫn tiêu thụ một lượt của vòng để retry hữu hạn cả khi crash lặp lại. HTTP 2xx chỉ chứng minh phía nhận đã chấp nhận bền vững theo contract, không chứng minh worker xử lý xong. Không có cam kết exactly-once đầu cuối; chống lặp và cập nhật đơn điệu chỉ ở DB receiver. Manual replay mở vòng mới tối đa bốn attempts, không áp giới hạn tổng số vòng vì đề không chỉ định giới hạn này.

## Marker và fault

| Ca | Process / marker | Bằng chứng bắt buộc |
|---|---|---|
| H0 | Không fault | DONE, DELIVERED, PROCESSED, V7 v1, count 1 |
| F1 | sender / `after_job_update_before_outbox` | Kill thật: rollback job và chưa có outbox; retry hoàn tất |
| F2 | sender / `after_sender_commit_before_response` | Client mất response nhưng DONE/outbox còn; gọi lại cùng event |
| F3 | relay / `after_http_2xx_before_delivery_commit` | STARTED/PENDING trước kill; UNKNOWN rồi ACKNOWLEDGED; projection chỉ áp dụng một lần |
| F4 | receiver / `after_inbox_commit_before_response` | Hook đóng socket sau commit, retry không tạo inbox thứ hai |
| F5 | Request đã sửa/chữ ký sai/timestamp lệch/schema sai | Không có inbox/projection |
| F6 | Năm bản sao đồng thời, cùng ID khác body | 5 × 202, 1 inbox; body xung đột 409 |
| F7 | worker / `after_projection_write_before_commit` | Kill thật: projection chưa commit và inbox vẫn RECEIVED; restart xử lý một lần |
| F8 | HTTP fault server ngoài nghiệp vụ: 503 trước inbox | 4 attempts, DEAD, inbox rỗng; replay cùng ID/body, vòng 2 thành công |
| F9 | E43 v2 trước E42 v1 | Cả hai PROCESSED, projection vẫn v2, count 1 |
| F10 | Dừng worker | DELIVERED, inbox RECEIVED, summary 404; bật worker mới PROCESSED |

Marker chỉ log rồi chờ; harness `process.kill(pid, 'SIGKILL')` từ process khác. Không thêm nhánh test trong nghiệp vụ và không tự throw để giả crash. Trên Windows, Node thực hiện SIGKILL bằng chấm dứt process cưỡng bức. F8 dùng HTTP server giả ở đúng endpoint khi receiver API tắt, thay vì thêm điều kiện fault vào logic lưu inbox.

Mỗi ca có JSON/Markdown trong `evidence/webhook/`: expected/observed, responses, snapshot cả hai DB, marker/PID/lệnh kill/thời gian và các lần start process. `SUMMARY.md` tổng hợp 11 ca; harness trả exit code khác 0 nếu có ca chưa đạt. Bài cũ giữ bằng chứng riêng ở `evidence/SUMMARY.md`.
