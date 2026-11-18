# Nguyên lý hoạt động và lý do lựa chọn

Tài liệu này giải thích hệ thống của nhóm **chạy thế nào** và **vì sao làm như vậy**. Mỗi khái niệm có ba phần: nguyên lý, cách bài làm áp dụng (kèm vị trí trong code), và lý do chọn cách này thay cho các cách khác. Đọc từ trên xuống dưới; phần sau dựa vào phần trước.

Số liệu trích dẫn lấy từ lần chạy `npm run evidence:all` gần nhất, xem chi tiết trong [evidence/SUMMARY.md](../evidence/SUMMARY.md).

---

## Mục lục

1. [Bài toán: vì sao phải xử lý bất đồng bộ](#1-bài-toán-vì-sao-phải-xử-lý-bất-đồng-bộ)
2. [Bức tranh tổng thể](#2-bức-tranh-tổng-thể)
3. [Hành trình của một yêu cầu](#3-hành-trình-của-một-yêu-cầu)
4. [Phần A: 202 chỉ sau khi broker xác nhận](#4-phần-a-202-chỉ-sau-khi-broker-xác-nhận)
5. [Phần B: ack sau commit và worker không làm lặp](#5-phần-b-ack-sau-commit-và-worker-không-làm-lặp)
6. [Phần C: retry có chờ, DLQ, replay](#6-phần-c-retry-có-chờ-dlq-replay)
7. [Phần D: nhiều worker và thứ tự](#7-phần-d-nhiều-worker-và-thứ-tự)
8. [Lựa chọn công nghệ](#8-lựa-chọn-công-nghệ)
9. [Cách kiểm thử và chứng minh bằng dữ liệu](#9-cách-kiểm-thử-và-chứng-minh-bằng-dữ-liệu)
10. [Tám quy tắc: ở đâu trong code, kiểm bằng ca nào](#10-tám-quy-tắc-ở-đâu-trong-code-kiểm-bằng-ca-nào)
11. [Ba khoảng hở còn lại](#11-ba-khoảng-hở-còn-lại)
12. [Những điều học được khi làm](#12-những-điều-học-được-khi-làm)

---

## 1. Bài toán: vì sao phải xử lý bất đồng bộ

**Nguyên lý.** Tóm tắt một video gồm tách âm thanh, chuyển giọng nói thành văn bản, gọi LLM. Với video dài, việc này mất cỡ 2 phút. Nếu API làm hết trong request (xử lý đồng bộ), client phải giữ kết nối suốt thời gian đó. Client thường chỉ chờ 30 đến 60 giây rồi báo lỗi, trong khi server vẫn chạy tiếp và LLM vẫn tính tiền. Người dùng bấm gửi lại thì LLM bị gọi và tính tiền thêm lần nữa. Tăng thời gian chờ không giải quyết được gì, vì video dài hơn thì lại vượt ngưỡng.

**Cách giải.** API chỉ ghi nhận yêu cầu (một dòng trong bảng `jobs`) rồi đưa một "phiếu giao việc" (message) vào hàng đợi, trả `202 Accepted` kèm `status_url`. Worker chạy nền lấy message ra làm. Client hỏi lại trạng thái bằng `GET /summaries/:job_id`.

**Bằng chứng (B0).** Cùng một LLM giả trả lời sau 2 giây:

| | Bản đồng bộ `POST /v0/summaries` | Bản dùng queue `POST /summaries` |
|---|---|---|
| Client chờ | khoảng **2 000 ms** mỗi request | khoảng **10–20 ms** mỗi request |
| Việc thật | xong khi response trả về | xong sau 2 đến 6 giây, client hỏi lại để biết |

Thời gian chờ của client không còn phụ thuộc thời gian xử lý. Đổi lại, client phải hiểu thêm trạng thái `QUEUED` và tự hỏi lại kết quả.

**Hai khái niệm phải tách bạch.**

| | Job | Message |
|---|---|---|
| Nằm ở | PostgreSQL, bảng `jobs` | RabbitMQ, queue `summaries` |
| Là gì | Sự thật nghiệp vụ mà client nhìn thấy | Phiếu giao việc tạm thời |
| Sống bao lâu | Mãi mãi | Đến khi worker ack |

Hai thứ nằm ở hai hệ thống, không có transaction chung. Gần như mọi rắc rối của bài (mất việc, làm lặp, job kẹt) đều sinh ra khi hai nơi này lệch nhau.

---

## 2. Bức tranh tổng thể

```
        ┌──────────── Docker Compose · mọi cổng chỉ mở trên 127.0.0.1 ────────────┐
        │                                                                          │
client ─┼─▶ api :3000 ──publish + confirm──▶ RabbitMQ                              │
        │      │                              ├─ summaries        (W1, W2 đọc)     │
        │      │                              ├─ summaries.retry.1s ┐ không ai đọc, │
        │      │                              ├─ summaries.retry.3s ├ hết TTL thì   │
        │      │                              ├─ summaries.retry.9s ┘ về summaries  │
        │      │                              └─ summaries.dlq    (replay lấy ra)  │
        │      ▼                                      │                            │
        │  PostgreSQL :55432  ◀────commit──── worker1, worker2 ──gọi──▶ mock-llm :4000 │
        └──────────────────────────────────────────────────────────────────────────┘
tests/ + scripts/ (chạy trên máy): reset · gọi API · đọc DB · đếm message · đếm lời gọi LLM · kill/start container
```

| Thành phần | Vai trò | File chính |
|---|---|---|
| `api` | Nhận yêu cầu, trả 202/503, đọc trạng thái, replay, health | `services/api/index.js`, `services/api/replay.js` |
| `worker1`, `worker2` | Xử lý message theo 7 bước, retry, DLQ | `services/worker/index.js`, `services/worker/markers.js` |
| `mock-llm` | LLM giả: độ trễ, luật lỗi, bộ đếm | `services/mock-llm/index.js` |
| RabbitMQ | Giữ và phát message | `shared/topology.js`, `rabbitmq/90-block8.conf` |
| PostgreSQL | `videos`, `jobs`, `summaries`, `processing_attempts`, `replays`, `worker_heartbeats` | `db/001_schema.sql`, `data/seed.sql` |
| Dùng chung | Kết nối lại broker + publisher confirm, transaction, phân loại lỗi | `shared/amqp.js`, `shared/db.js`, `shared/errors.js` |

---

## 3. Hành trình của một yêu cầu

1. Client gửi `POST /summaries {"video_id":"V1"}`.
2. API mở transaction: tăng `videos.last_version` (được `version = 1`), insert job `QUEUED` với `message_id` mới (UUID). Commit.
3. API publish message `SummarizeVideo` vào queue `summaries`, `persistent: true`, trên ConfirmChannel, rồi chờ broker xác nhận.
4. RabbitMQ ghi message xuống đĩa, gửi confirm. API trả `202 {job_id, message_id, status_url}`.
5. RabbitMQ giao message cho một worker đang rảnh (prefetch 1). Message chuyển sang trạng thái `unacked`.
6. Worker mở một dòng trong `processing_attempts` (commit ngay), đọc job, kiểm tra âm thanh, gọi mock-llm.
7. Worker commit trong một transaction: bản tóm tắt, job `DONE`, bản hiện tại của video, lần xử lý `SUCCEEDED`.
8. Worker ack. RabbitMQ xóa message.
9. Client gọi `GET /summaries/1` và nhận `DONE` kèm bản tóm tắt.

Message luôn ở đúng một trạng thái trong broker: `ready` (chờ giao), `unacked` (worker đang giữ), nằm trong retry hoặc DLQ, hoặc đã bị xóa sau ack. Khi gỡ lỗi, câu hỏi đầu tiên luôn là "message đang ở đâu".

---

## 4. Phần A: 202 chỉ sau khi broker xác nhận

### Nguyên lý

Mã `202` là một lời hứa: "đã nhận, sẽ xử lý". Lời hứa chỉ có căn cứ khi message không thể mất nữa. Phải có đủ ba điều kiện:

| Điều kiện | Nghĩa là | Thiếu thì |
|---|---|---|
| Queue **durable** | Broker lưu định nghĩa queue xuống đĩa | Broker khởi động lại thì queue biến mất cùng mọi message |
| Message **persistent** | Broker ghi nội dung message xuống đĩa | Message chỉ nằm trong RAM, mất khi broker khởi động lại |
| **Publisher confirm** | Broker gửi xác nhận khi đã lưu message | API không biết message đã tới chưa mà vẫn trả 202 |

### Áp dụng

- `shared/topology.js`: mọi queue `durable: true`.
- `shared/amqp.js`: kênh tạo bằng `createConfirmChannel()`; hàm `publishConfirm` gửi `persistent: true` rồi chờ callback xác nhận, quá 5 s thì reject.
- `services/api/index.js`, route `POST /summaries`: ghi job → publish → chờ confirm → `202`. Lỗi bất kỳ ở bước publish → `503`.

### Vì sao ghi job trước rồi mới publish

- Client cần `job_id` để hỏi trạng thái ngay sau 202, kể cả khi worker chưa nhận việc.
- Nếu publish trước, worker có thể nhận message của một job chưa tồn tại.
- Khi publish thất bại, job `QUEUED` không có message vẫn nằm trong DB. Đó là **khoảng hở 1** (dual-write), và đề yêu cầu ghi nhận nó ở F6 chứ không che. Vì vậy API **không** xóa job và **không** thử publish lại trong RAM.

### Vì sao tự viết lớp kết nối lại

amqplib không tự kết nối lại khi broker khởi động lại. Lớp `Broker` trong `shared/amqp.js` nối lại theo nhịp 1, 2, 4… tối đa 10 giây. Trong lúc mất kết nối, `broker.ready` là `false` và API trả `503` ngay lập tức (F6 đo được khoảng 11 ms), không xếp message vào hàng chờ trong RAM.

Không dùng thư viện `amqp-connection-manager` vì mặc định nó giữ message trong RAM khi mất kết nối rồi gửi sau. Như vậy API sẽ "hứa" dựa trên RAM, đúng điều quy tắc 1 cấm.

---

## 5. Phần B: ack sau commit và worker không làm lặp

### Nguyên lý ack

Broker không đọc được DB của worker. Cách duy nhất để broker biết việc đã xong là tín hiệu **ack** từ worker. Nhận ack, broker xóa message. Worker chết khi chưa ack (kết nối đứt), broker đưa message về `ready` và giao lại, kèm cờ `redelivered`.

**Đặt ack ở đâu** quyết định mọi thứ:

| | Worker sập trước commit | Worker sập sau commit, trước ack |
|---|---|---|
| **Auto-ack** (broker xóa ngay khi giao) | Message đã mất, job kẹt `QUEUED` mãi mãi, không ai biết | Không ảnh hưởng |
| **Ack sau commit** (bài làm chọn) | Message được giao lại, worker làm lại | Message được giao lại dù việc đã xong; worker phải nhận ra |

Nhóm chọn hàng dưới vì lỗi ở hàng trên **mất trong im lặng**, còn lỗi ở hàng dưới **nhìn thấy được và chặn được**. Mức bảo đảm này gọi là **at-least-once**: không mất việc, nhưng một message có thể đến nhiều lần.

### Nguyên lý idempotent

Một thao tác idempotent cho cùng kết quả dù làm một hay nhiều lần. Vì message có thể đến nhiều lần, worker phải được viết sao cho lần sau vô hại. Bài làm dùng hai lớp chặn:

1. **Kiểm tra trạng thái job trước khi làm** (bước 3 của worker). Job không còn `QUEUED` thì ghi `DUPLICATE`, ack, không gọi LLM.
2. **Ràng buộc trong DB.** `UNIQUE(job_id)` trên bảng `summaries`, và lệnh `UPDATE jobs SET status='DONE' WHERE id=$1 AND status='QUEUED'`. Hai bản sao chạy song song thì bản đến sau không đổi được dòng nào, hoặc vi phạm UNIQUE (mã `23505`), và được ghi là `DUPLICATE`.

**Không dựa vào cờ `redelivered`.** Ở F1 và F5, message giao lại đều có cờ này, nhưng F1 phải làm lại còn F5 phải bỏ qua. Chỉ trạng thái job trong DB phân biệt được. Cờ `redelivered` chỉ được ghi vào bảng attempts làm bằng chứng.

### Bảy bước của worker

Hàm `handle` và `processMessage` trong `services/worker/index.js`:

| Bước | Việc | Ghi chú |
|---|---|---|
| 1 | Mở lần xử lý, **commit riêng ngay** | Nếu sập sau đó vẫn còn dấu vết; message có cờ redelivered thì đánh dấu `CRASHED` cho lần dở trước |
| 2 | Kiểm tra lượt | Đủ 4 lần kể từ lần replay gần nhất → thẳng DLQ |
| 3 | Job không còn `QUEUED` → `DUPLICATE`, ack | Quy tắc 3 |
| 4 | Kiểm tra dữ liệu, "tách âm thanh" | V9 không có âm thanh → lỗi vĩnh viễn `NO_AUDIO` |
| 5 | ⟨`before_llm_call`⟩ gọi mock-llm ⟨`after_llm_before_commit`⟩ | |
| 6 | Một transaction: tóm tắt + job DONE + bản hiện tại + attempt SUCCEEDED ⟨`after_commit_before_ack`⟩ | DB không bao giờ ở trạng thái nửa vời |
| 7 | Ack, trên đúng channel đã nhận message | Quy tắc 2 |

Vì sao bước 1 phải commit riêng: một process đã chết thì không tự ghi được chữ `CRASHED`. Lần giao lại sau đó nhìn thấy dòng còn dở (`outcome IS NULL`) và đánh dấu nó. Nếu gộp bước 1 vào transaction ở bước 6, worker chết sẽ không để lại gì.

### Ba điểm sập (marker) và kết quả đo được

| Tắt worker tại | Lúc worker tắt | Sau khi bật lại | Ca |
|---|---|---|---|
| `before_llm_call` | job QUEUED, message về ready, LLM 0 lần | [CRASHED, SUCCEEDED], 1 bản, **LLM 1 lần** | F1 |
| `after_commit_before_ack` | job DONE, 1 bản, message về ready | [SUCCEEDED, DUPLICATE], vẫn 1 bản, **LLM 1 lần** | F5 |
| `after_llm_before_commit` | job QUEUED, 0 bản, LLM đã 1 lần | [CRASHED, SUCCEEDED], 1 bản, **LLM 2 lần** | F8 |

F8 là **khoảng hở 3**: lời gọi LLM đã đi ra ngoài, DB không thể "rút lại". UNIQUE chặn được bản tóm tắt thứ hai trong DB, nhưng không chặn được tiền token đã tính.

### Tắt process thật như thế nào

Đề yêu cầu tắt process thật, ném exception thì không tính. Lý do: exception vẫn được code bắt lại, worker còn sống, còn ghi được kết quả, còn tự quyết định retry. Process bị giết thì không chạy được dòng code nào nữa; kết nối TCP đứt, và **chính broker** đưa message về ready. Hai đường đi này qua hai đoạn code khác nhau.

Cách làm (`services/worker/markers.js`): biến môi trường `PAUSE_AT=<marker>`. Tới marker ở **lần xử lý đầu tiên**, worker in dòng `MARKER_REACHED` rồi đứng chờ mãi. Script demo đọc log, thấy dòng đó thì chạy `docker compose kill worker1`. Lệnh này mặc định gửi SIGKILL: process chết ngay, không chạy catch hay finally nào, giống hệt mất điện. Chỉ dừng ở lần đầu nên `docker compose start worker1` với nguyên cấu hình thì lần giao lại chạy thẳng qua.

---

## 6. Phần C: retry có chờ, DLQ, replay

### Phân loại lỗi

`shared/errors.js`, hàm `classify`. Phân loại theo **mã lỗi**, không theo nội dung thông báo, vì thông báo thay đổi theo phiên bản thư viện còn mã thì ổn định.

| Tạm thời (để yên một lúc có thể tự hết) | Vĩnh viễn (thử lại vẫn lỗi) |
|---|---|
| HTTP 429, 502, 503, 504 từ LLM; timeout; lỗi mạng; Postgres deadlock `40P01`, serialization `40001`; lỗi không nhận ra | `NO_AUDIO`; message thiếu `job_id`; job không tồn tại; HTTP 400, 422 |

Lỗi không nhận ra được xếp vào tạm thời vì đã có trần 4 lần: cùng lắm nó cũng vào DLQ, và sau khi sửa bug thì replay được.

Trường hợp "nhận lại message của job đã DONE" **không phải lỗi**: ghi DUPLICATE và ack. Đưa vào DLQ chỉ tạo thêm việc cho người vận hành.

### Vì sao phải chờ, không trả message về queue ngay

RabbitMQ có `nack(requeue=true)`: từ chối message và đưa nó về queue ngay. Khi LLM đang trả 429 (vượt hạn mức), message quay lại gần như tức thì, worker lại gọi LLM, lại nhận 429. Worker quay vòng hàng trăm lần mỗi giây, càng làm nhà cung cấp quá tải. Lỗi tạm thời cần **thời gian** để tự hết.

### Cơ chế chờ: TTL + dead-letter exchange

RabbitMQ không có lệnh "giao lại sau N giây". Bài làm ghép hai tính năng:

- **TTL**: message hết hạn sau một thời gian.
- **Dead-letter exchange**: message hết hạn được chuyển sang nơi khác thay vì bị xóa.

Queue `summaries.retry.1s` có `x-message-ttl = 1000` và dead-letter về `summaries`. **Không worker nào đọc queue này.** Message nằm đó đúng 1 giây, hết hạn, broker tự đẩy về queue chính.

### Vì sao tách ba queue retry thay vì một

RabbitMQ chỉ loại message hết hạn **khi message đó lên tới đầu queue**. Nếu dùng chung một queue với TTL riêng cho từng message, một message chờ 9 giây đứng đầu sẽ chặn message chờ 1 giây phía sau: message sau phải chờ 9 giây. Ba queue, mỗi queue một TTL cố định, thì mọi message trong cùng queue có cùng thời hạn, thứ tự hết hạn đúng bằng thứ tự vào. Ba queue này cùng đóng vai `summaries.retry` trong đề.

Không chọn plugin delayed-message-exchange vì image mặc định không có sẵn, phải cài thêm, và không có trong bài giảng.

### Thứ tự các bước khi lỗi

**Lỗi tạm thời, còn lượt** (hàm `onFailure`): ghi attempt `TRANSIENT_ERROR` → publish **bản sao** sang queue retry đúng mức, chờ confirm → ack bản gốc. Bản gốc chỉ rời queue chính sau khi bản sao đã nằm an toàn ở queue retry, nên việc không bao giờ mất.

**Lỗi vĩnh viễn hoặc hết lượt** (hàm `deadLetter`): một transaction (attempt + job `DEAD_LETTERED`) → publish sang `summaries.dlq` kèm header lỗi, chờ confirm → ack. Thứ tự này đúng như bài giảng mô tả khoảng hở 2.

Kết quả đo được: F2 chờ khoảng **1,01 s** rồi **3,02 s**; F4 chờ khoảng **1,02 s, 3,05 s, 9,02 s** (đo từ lúc lần trước kết thúc đến lúc lần sau bắt đầu, lấy từ `processing_attempts`; mỗi lần chạy lệch nhau vài phần trăm giây).

### Đếm lượt trong DB

Bộ đếm trong RAM về 0 mỗi khi worker khởi động lại. Một message làm worker sập mỗi lần xử lý sẽ bị giao lại mãi mãi. Bài làm đếm theo `message_id` trong bảng `processing_attempts` (hàm `openAttempt`), có khóa `pg_advisory_xact_lock` để hai worker không cùng tính ra một số thứ tự. Lần `CRASHED` cũng được tính.

### Replay và lý do giữ nguyên message_id

Message trong DLQ không bị vứt đi. Khi nguyên nhân đã được sửa, người vận hành gọi `POST /admin/dlq/:message_id/replay` (`services/api/replay.js`):

1. Mở channel riêng, lấy lần lượt từng message trong DLQ (giữ chưa ack) đến khi gặp đúng `message_id`. RabbitMQ không có lệnh lấy message theo id.
2. Transaction: job về `QUEUED`, thêm một dòng vào `replays`.
3. Publish nguyên nội dung và `message_id` vào `summaries`, chờ confirm.
4. Ack message đó trong DLQ; các message khác đã lấy ra thì trả lại (`nack` có requeue).

Giữ nguyên `message_id` để bảng attempts kể trọn câu chuyện: 4 lần lỗi, một lần replay, lần thứ 5 thành công, cùng một id. Tạo message mới sẽ tách lịch sử làm hai và đếm lượt lại từ đầu.

**Một điểm đề để ngỏ**: "tối đa 4 lần" nhưng F4 cần lần thứ 5 sau replay. Bài làm chọn: **trần 4 lần tính từ lần replay gần nhất**, số thứ tự lần xử lý vẫn đánh liên tục (lần 5).

---

## 7. Phần D: nhiều worker và thứ tự

### Competing consumers và prefetch

Hai worker cùng đọc queue `summaries`; RabbitMQ giao mỗi message cho đúng một worker. **Prefetch** là số message tối đa broker giao trước cho một worker khi worker đó chưa ack.

Bài làm chọn **prefetch = 1**:

- Việc dài và tốn tiền, nên chia đều quan trọng hơn việc worker phải chờ broker giao message kế tiếp vài mili giây.
- H1 (20 job, mỗi lời gọi LLM 1 s): chia đúng **10 / 10**, xong sau khoảng **10,3 s** (một worker cần ít nhất 20 s). Lúc đang chạy, queue chỉ có 2 message unacked (2 worker × 1).
- Khi một worker sập, chỉ 1 message bị giao lại. Prefetch 20 thì worker kết nối trước ôm cả 20, worker kia ngồi không, và khi sập cả 20 bị giao lại.

### Thứ tự giao khác thứ tự commit

Queue giao đúng thứ tự, nhưng worker nào xử lý nhanh hơn thì commit trước. F7: người dùng yêu cầu tóm tắt V7 (version 1), rồi đổi tùy chọn và yêu cầu lại (version 2). LLM giả trả version 1 sau 3 s, version 2 sau 1 s. Version 2 commit trước, version 1 commit sau. Không kiểm soát thì bản cũ ghi đè bản mới.

**Cách giữ đúng (quy tắc 8):** chỉ cập nhật bản hiện tại khi version mới hơn, ngay trong transaction ở bước 6:

```sql
UPDATE videos SET current_version = $1, current_job_id = $2
 WHERE id = $3 AND current_version < $1;
```

Version 1 commit sau vẫn lưu bản tóm tắt cho job của nó, nhưng lệnh này không đổi dòng nào vì DB đã có version 2. `GET /videos/V7/summary` trả version 2.

Version được cấp trong transaction tạo job bằng `UPDATE videos SET last_version = last_version + 1 … RETURNING`, có `UNIQUE(video_id, version)` làm lớp chặn cuối, nên hai request đồng thời không thể nhận trùng version.

**Không chọn** cách "cùng key thì một worker" (chia queue theo hash `video_id`): thêm topology, mất khả năng hai worker chia việc tự do, trong khi bài giảng và F7 chỉ đích danh cách kiểm tra version.

---

## 8. Lựa chọn công nghệ

| Lựa chọn | Vì sao | Không chọn và lý do |
|---|---|---|
| **RabbitMQ 4.1**, classic queue durable | Khớp một-một với mọi khái niệm trong bài: publisher confirm, ack từng message, cờ redelivered, TTL + dead-letter. Không phải nộp bảng đối chiếu. Có giao diện quản trị để demo | **Kafka**: không ack từng message, retry/DLQ phải tự dựng, phải nộp bảng đối chiếu. **Quorum queue**: chạy 1 node không bền hơn; từ 4.0 có delivery limit riêng, chồng lên bộ đếm của nhóm |
| **Node.js 22** + Express 5 + `amqplib` + `pg` | Máy đã có Node 22, môn Web dùng JavaScript. Một ngôn ngữ cho API, worker, mock-llm và test nên dùng chung code. `amqplib` có ConfirmChannel. Express 5 tự chuyển lỗi của hàm async sang middleware lỗi | TypeScript: thêm bước build mà không đổi thiết kế |
| **PostgreSQL 17** | Transaction, `UNIQUE`, khóa dòng, advisory lock, mã lỗi chuẩn (`23505`, `40P01`) để phân loại | |
| **Docker Compose** cho cả 6 service | Một lệnh chạy được ở mọi máy. Lệnh tắt/bật process giống nhau (`docker compose kill/start`), chính là lệnh đề bắt ghi làm bằng chứng. Cổng khai báo `127.0.0.1:` đáp ứng "chỉ mở loopback" | Chạy Node trực tiếp trên Windows: phải `taskkill` theo PID, khác nhau giữa các máy |
| **mock-llm** là service HTTP riêng | Lỗi giả nằm ngoài worker, nên đường gọi LLM trong worker không có nhánh code dành cho test. Luật lỗi khớp theo video/version để test cài trước khi biết `job_id`. Đếm cả lời gọi bị lỗi (F2 = 3, F4 = 5) | |
| `node:test` + script Node | Có sẵn trong Node 22. Script Node chạy giống nhau trên Windows và macOS, không vướng cú pháp shell và CRLF | Jest/Vitest: thêm dependency mà không cần cho test tích hợp |
| Đếm message bằng `rabbitmqctl list_queues` | Hỏi thẳng các queue process, số liệu tức thời | Management HTTP API: với queue đang rảnh, số liệu có thể cũ hàng chục giây (xem mục 12) |
| `clock_timestamp()` trong SQL | Giờ thật lúc chạy lệnh | `now()` là giờ bắt đầu transaction, khoảng cách retry sẽ đo sai |
| **OpenAPI 3.1** viết tay + **Swagger UI** tại `/docs` | Chuẩn mở, thử request ngay trên trình duyệt; mô tả cả message `SummarizeVideo`; unit test so route trong code với đặc tả | swagger-jsdoc (đặc tả rải trong comment), Postman (không phải chuẩn mở), Redoc (không thử được request) |
| Log **JSON Lines** ra stdout + `correlation_id` | Mỗi sự kiện một dòng JSON; `correlation_id` nối log API → worker → DLQ; ELK/Loki gom được mà không đổi code | Dựng ELK/Loki trong lab (nặng, không thêm giá trị cho bài queue), winston/pino (thêm dependency) |

Lý do đầy đủ của từng lựa chọn, kèm phương án đã loại và đánh đổi, nằm ở [REPORT.md](../REPORT.md) mục 4.

---

## 9. Cách kiểm thử và chứng minh bằng dữ liệu

- **Mỗi ca chạy trên dữ liệu mới.** Hàm `reset` (`tests/helpers/stack.js`): đưa worker về cấu hình chuẩn, xóa sạch 5 queue, `TRUNCATE … RESTART IDENTITY` rồi seed lại, reset mock-llm, chờ đủ consumer và mọi queue trống.
- **Một hàm `snapshot` dùng cho cả kiểm tra lẫn bằng chứng.** Đọc `jobs`, `summaries`, `processing_attempts`, `replays`, `videos`; số `ready`/`unacked`/`consumers` từng queue; số lời gọi mock-llm theo job.
- **Bằng chứng tự động** (`tests/helpers/evidence.js`): mỗi ca ghi các bước, lệnh đã chạy kèm giờ, số đo, từng phép kiểm (thực tế so với mong đợi) và mọi snapshot vào `evidence/<CA>/latest.json` và `latest.md`.
- **Test tự động** (`tests/*.test.js`): H0, F2, F3, F4, F7. **Demo** (`scripts/demo/*.js`): H1, F1, F5, F6, F8, chạy tay (Enter từng bước) hoặc `--auto`.
- `npm run evidence:all` chạy trọn 11 ca, ghi `evidence/SUMMARY.md` và cập nhật số liệu cho slide.

---

## 10. Tám quy tắc: ở đâu trong code, kiểm bằng ca nào

| # | Quy tắc | Ở đâu | Bỏ quy tắc thì | Ca |
|---|---|---|---|---|
| 1 | 202 sau confirm; durable + persistent; không confirm → 503 | `POST /summaries`, `shared/amqp.js`, `shared/topology.js` | Broker khởi động lại làm mất message, client đã nhận 202 | F6 |
| 2 | Tắt auto-ack; ack sau commit | `noAck: false`, `handle` | Worker sập giữa chừng thì mất việc | F1 |
| 3 | Chỉ xử lý khi job QUEUED; UNIQUE(job_id); nhận lại → DUPLICATE | `processMessage`, `db/001_schema.sql` | Giao lại sau commit gọi LLM lần nữa, bản tóm tắt thứ hai | F5, H1 |
| 4 | Lỗi tạm thời chờ 1, 3, 9 s; không nack requeue | `onFailure`, `shared/topology.js` | Gọi dồn dập vào nhà cung cấp đang trả 429 | F2 |
| 5 | Đếm lượt trong DB, tối đa 4 | `openAttempt` | Message làm worker sập bị giao lại mãi | F4 |
| 6 | Vĩnh viễn / hết lượt → DEAD_LETTERED + DLQ kèm header | `deadLetter` | Thử lại lỗi không thể tự hết; client thấy QUEUED mãi | F3, F4 |
| 7 | Replay giữ nguyên message_id | `services/api/replay.js` | Lịch sử tách đôi, đếm lượt lại từ đầu | F4 |
| 8 | Chỉ cập nhật bản hiện tại khi version mới hơn | bước 6 của `processMessage` | Bản cũ xong sau ghi đè bản mới | F7 |

---

## 11. Ba khoảng hở còn lại

Tám quy tắc không chặn được mọi thứ. Cả ba khoảng hở cùng một dạng: **phải ghi vào hai hệ thống mà không có transaction chung**; process có thể chết đúng giữa hai lần ghi.

| Khoảng hở | Ghi lần 1 | Ghi lần 2 | Sập ở giữa thì | Bằng chứng | Hướng xử lý |
|---|---|---|---|---|---|
| 1 | Job vào DB | Message vào broker | Job QUEUED không có message, không ai xử lý | F6: job 6 vẫn QUEUED, 0 lần xử lý | Block 9: transactional outbox |
| 2 | Job DEAD_LETTERED vào DB | Message vào DLQ | DB nói đã dừng, DLQ không có message | (không có ca) | Outbox, hoặc đối soát định kỳ |
| 3 | Gọi LLM (ra ngoài) | Commit vào DB | LLM bị gọi lại, tính tiền 2 lần | F8: mock-llm đếm 2 | Idempotency key phía nhà cung cấp, Block 9 |

Thêm một khe nhỏ cùng họ với khoảng hở 2: worker sập giữa lúc publish bản sao sang retry và lúc ack bản gốc thì có hai bản cùng `message_id`. Lớp chặn ở mục 5 (trạng thái job + UNIQUE) đảm bảo không có bản tóm tắt thứ hai.

Đề yêu cầu **ghi nhận** các khoảng hở này bằng dữ liệu, không che bằng cách thử lại trong RAM.

---

## 12. Những điều học được khi làm

- **Số liệu của management API có thể cũ.** Bản đầu dùng HTTP API của giao diện quản trị để đếm message; test F2, F3, F4 rớt vì queue đã trống mà API vẫn báo còn 1 message (và ngược lại). Queue đang rảnh không gửi thống kê thường xuyên. Đổi sang `rabbitmqctl list_queues` (hỏi thẳng queue process) thì đúng ngay. Bài học: công cụ đo cũng phải được kiểm chứng.
- **`now()` trong transaction là giờ bắt đầu transaction**, không phải giờ chạy lệnh. Dùng `clock_timestamp()` cho mọi mốc thời gian.
- **Ack không chứng minh nghiệp vụ đúng.** Ack chỉ nói với broker "không cần giao lại". Bằng chứng thật nằm trong DB và bộ đếm của mock-llm.
- **At-least-once + idempotent** là công thức thực dụng: nhìn từ ngoài, mỗi việc như được làm đúng một lần, trừ các lời gọi ra ngoài (khoảng hở 3).
