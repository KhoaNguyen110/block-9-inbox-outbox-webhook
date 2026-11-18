# Hướng dẫn demo trước thầy

Tài liệu này lo phần **kỹ thuật** của buổi demo: chuẩn bị máy, bố trí màn hình, lệnh nào chạy lúc nào, màn hình sẽ hiện gì, gặp sự cố thì làm gì. Lời nói từng đoạn nằm trong [KICH-BAN-THUYET-TRINH.md](KICH-BAN-THUYET-TRINH.md); slide trình chiếu là [slides.html](slides.html).

- Thời lượng bản đầy đủ: khoảng **25 phút** (20 đoạn, 19 slide, 10 lần chạy lệnh).
- Bản rút gọn 10 phút: xem cuối file kịch bản (Phụ lục B).

---

## 1. Hôm trước buổi demo

Làm một lần, trên đúng máy sẽ mang đi demo.

1. Mở **Docker Desktop**, chờ biểu tượng con cá voi báo "running".
2. Mở PowerShell tại thư mục repo `block8-video-summary`, chạy lần lượt:

```bash
npm install
```

```bash
npm run up
```

```bash
npm run evidence:all
```

3. Kết quả cuối của `evidence:all` phải là **11 dòng ✔** và dòng `Đã chèn số liệu vào docs/slides.html`. Mất khoảng 3 đến 4 phút.
4. Mở `docs/slides.html` bằng Chrome hoặc Edge. Slide 1 phải hiện **11/11** và **109/109** (hoặc số phép kiểm tương ứng). Slide 16 phải toàn dấu ✔.
5. Tập một lượt theo kịch bản, bấm giờ.

> Số liệu trên slide là của lần chạy `evidence:all` gần nhất. Khi demo trực tiếp, số mili giây sẽ lệch một chút so với slide; các con số đếm (số lần gọi LLM, số bản tóm tắt, số message) thì luôn giống.

---

## 2. Mười lăm phút trước giờ

1. Docker Desktop đang chạy. Nếu đã tắt máy từ hôm trước, chạy lại:

```bash
npm run up
```

2. Kiểm tra nhanh: mở trình duyệt vào `http://127.0.0.1:3000/health`. Phải thấy `"status":"ok"`, `broker`, `db`, `mock_llm` đều `ok`, và hai worker `W1`, `W2` đều `ok`.
3. Chạy thử một test để "làm nóng" Docker (lần đầu sau khi khởi động hơi chậm):

```bash
npm run test:h0
```

4. Mở sẵn các cửa sổ:

| Cửa sổ | Nội dung | Ghi chú |
|---|---|---|
| Trình duyệt, tab 1 | `docs/slides.html` | Nhấn **F** để toàn màn hình. Chuyển slide bằng **→ / ←** |
| Trình duyệt, tab 2 | `http://127.0.0.1:15672` | Đăng nhập `app` / `app`, mở tab **Queues and Streams** |
| Trình duyệt, tab 3 | `http://127.0.0.1:3000/health` | Dùng ở đoạn 4 và đoạn 16 |
| Trình duyệt, tab 4 | `http://127.0.0.1:3000/docs` | Swagger UI, mở khi thầy hỏi về tài liệu API (câu 17 của phụ lục A) |
| Trình duyệt, tab 5 | `REPORT.html` ở gốc repo | Bản báo cáo dạng slide (gồm cả 19 slide thuyết trình + phần lựa chọn); mở khi thầy hỏi vì sao chọn một công nghệ |
| Terminal A (PowerShell) | `cd` vào thư mục repo | Nơi chạy mọi lệnh demo. Phóng chữ to: **Ctrl + +** vài lần |
| Terminal B (tùy chọn) | `npm run logs` | Log api và hai worker chạy liên tục; mở khi thầy muốn xem log |

5. Tắt thông báo của Windows (Focus Assist), đóng các ứng dụng không cần thiết.

---

## 3. Cách chạy script demo

Mọi script `npm run demo:*` và `npm run b0` mặc định chạy ở **chế độ trình bày**:

```
━━ Bước 3: Gửi yêu cầu: POST /summaries {video_id: "V1"}
   (Enter để chạy)
```

Script **dừng trước mỗi bước** và chờ bạn nhấn **Enter**. Bạn nói xong lời dẫn của bước đó rồi mới nhấn Enter. Sau mỗi bước, script in snapshot (bảng jobs, processing_attempts, số message từng queue, số lần gọi LLM) và các dòng `✓` hoặc `✗`. Cuối cùng in `✔ ĐẠT F5: 11/11 phép kiểm` và ghi bằng chứng vào `evidence/<CA>/latest.md`.

Muốn chạy liền không dừng (ví dụ khi thầy bảo "chạy nhanh"): thêm `-- --auto`, ví dụ `npm run demo:f5 -- --auto`.

Cách đọc dòng snapshot hàng đợi:

```
│ queue (ready/unacked): S 1/0  S.retry.1s 0/0  S.retry.3s 0/0  S.retry.9s 0/0  S.dlq 0/0
```

`S` là queue `summaries`. `1/0` nghĩa là 1 message đang chờ giao (ready), 0 message đang ở worker (unacked).

---

## 4. Thứ tự demo và kết quả mong đợi

| Đoạn | Slide | Lệnh | Mất khoảng | Màn hình phải hiện |
|---|---|---|---|---|
| 2 | 2 | `npm run b0` | 25 s | V0: 5 request, mỗi cái khoảng **2 000 ms**. Queue: mỗi cái khoảng **10–20 ms**. Bảng so sánh; `✔ ĐẠT B0` |
| 4 | 4 | `docker compose ps` | 2 s | 6 service `Up`, cổng đều bắt đầu bằng `127.0.0.1:` |
| 7 | 7 | `npm run test:h0` | 8 s | Các dòng `✓`, cuối cùng `# pass 1` |
| 9 | 9 | `npm run demo:f1` | 40 s (9 lần Enter) | Lúc W1 tắt: job QUEUED, `S 1/0`, LLM **0**. Cuối: `CRASHED` → `SUCCEEDED giao lại`, LLM **1** |
| 10 | 9 | `npm run demo:f5` | 40 s | Lúc W1 tắt: job **DONE**, 1 bản, `S 1/0`. Cuối: `SUCCEEDED` → `DUPLICATE`, LLM **1** |
| 11 | 9 | `npm run demo:f8` | 40 s | Lúc W1 tắt: job QUEUED, 0 bản, LLM **1**. Cuối: `CRASHED` → `SUCCEEDED`, LLM **2** |
| 12 | 10 | `npm run test:retry` | 50 s | F2, F3, F4 lần lượt in `✓`; cuối `# pass 3` |
| 14 | 13 | `npm run demo:h1` | 25 s | Ngay sau khi gửi: `S …/2` (đúng 2 unacked). Xong sau khoảng **10 s**, chia `{"W1":10,"W2":10}` |
| 15 | 14 | `npm run test:f7` | 8 s | `✓ Version 1 commit SAU version 2`, `✓ GET /videos/V7/summary trả version 2` |
| 16 | 15 | `npm run demo:f6` | 60 s | 5 × 202, `S 5/0`; broker dừng → **503** sau khoảng 10–20 ms; broker chạy lại → vẫn `S 5/0`; cuối 5 job DONE, job 6 QUEUED |

Trong lúc chạy F1, F5, F8, F6 có thể chuyển sang tab RabbitMQ (tab 2) cho thầy thấy cột **Ready** và **Unacked** của queue `summaries` thay đổi. Giao diện này cập nhật mỗi vài giây nên có thể trễ hơn terminal một chút; số chính xác là số trong terminal (lấy từ `rabbitmqctl list_queues`).

---

## 5. Chi tiết từng demo

### B0 · `npm run b0`

| Bước | Script làm | Chỉ cho thầy |
|---|---|---|
| 1 | Reset, mock-llm trả lời sau 2 s | |
| 2 | 5 request `POST /v0/summaries` | Mỗi dòng `HTTP 200 sau ~2020 ms`: client phải chờ hết thời gian gọi LLM |
| 3 | 5 request `POST /summaries` | Mỗi dòng `HTTP 202` sau khoảng 10–20 ms |
| 4 | Chờ 5 job DONE, in bảng | Cột cuối: 2,0 s · 2,0 s · 4,0 s · 4,0 s · 6,0 s (hai worker làm song song từng cặp) |
| 5 | Trả độ trễ về mặc định | |

### F1 · F5 · F8 · `npm run demo:f1` (f5, f8 giống hệt, chỉ khác marker)

| Bước | Script làm | Chỉ cho thầy |
|---|---|---|
| 1 | Reset, `docker compose stop worker2` | Dừng W2 để message chắc chắn tới W1 |
| 2 | `W1_PAUSE_AT=<marker> docker compose up -d --no-deps worker1` | Chạy lại W1 với marker |
| 3 | `POST /summaries` V1 | `HTTP 202` |
| 4 | Chờ dòng `MARKER_REACHED` trong log W1, chụp snapshot | Snapshot: `S 0/1` (W1 đang giữ message, chưa ack) |
| 5 | `docker compose kill worker1` | Dòng lệnh màu vàng kèm giờ: SIGKILL thật |
| 6 | Chờ broker đưa message về ready, chụp snapshot | `S 1/0`. F1: QUEUED, LLM 0. F5: DONE, 1 bản, LLM 1. F8: QUEUED, 0 bản, LLM 1 |
| 7 | `docker compose start worker1` | Marker chỉ dừng ở lần đầu nên lần giao lại chạy thẳng |
| 8 | Snapshot cuối | F1: `CRASHED`, `SUCCEEDED giao lại`, LLM 1. F5: `SUCCEEDED`, `DUPLICATE giao lại`, LLM 1. F8: `CRASHED`, `SUCCEEDED`, LLM **2** |
| 9 | Bỏ marker, bật lại W2 | |

### H1 · `npm run demo:h1`

| Bước | Script làm | Chỉ cho thầy |
|---|---|---|
| 1 | Reset, mock-llm trả lời sau 1 s | |
| 2 | 20 lần `POST /summaries`, chụp ngay | `20 lần 202, trung bình vài chục ms`; `S …/2`: đúng 2 unacked, mỗi worker giữ 1 message (prefetch 1), phần còn lại ready |
| 3 | Chờ 20 job DONE | `Xong 20 job sau ~10 200 ms (một worker sẽ cần ít nhất 20 000 ms)` |
| 4 | Snapshot cuối | Bảng attempts có cả W1 và W2; `Chia việc: {"W1":10,"W2":10}` |
| 5 | Trả độ trễ về mặc định | |

### F6 · `npm run demo:f6`

| Bước | Script làm | Chỉ cho thầy |
|---|---|---|
| 1 | Reset, `docker compose stop worker1 worker2` | |
| 2 | 5 lần `POST /summaries` (V1…V5) | 5 dòng `HTTP 202`; snapshot `S 5/0` |
| 3 | `docker compose stop rabbitmq` | `GET /health: broker = down` |
| 4 | `POST /summaries` V6 | `HTTP 503` sau khoảng 10–20 ms kèm `job_id: 6` và ghi chú khoảng hở 1; snapshot: queue "không đọc được, broker đang dừng", job 6 QUEUED |
| 5 | `docker compose start rabbitmq` (mất 10 đến 20 s) | `GET /health: broker = ok (API tự nối lại)`; snapshot `S 5/0`: 5 message vẫn còn |
| 6 | `docker compose start worker1 worker2` | |
| 7 | Snapshot cuối | Job 1 đến 5 DONE, LLM 5; job 6 vẫn QUEUED, 0 lần xử lý |

Trong lúc bước 5 chờ broker khởi động, nói lời dẫn của bước 5 (đã soạn đủ dài trong kịch bản).

---

## 6. Mở bằng chứng sau mỗi demo (nếu thầy hỏi)

Mỗi ca ghi ra `evidence/<CA>/latest.md`. Mở bằng VS Code (Ctrl + Shift + V để xem dạng bảng):

```bash
code evidence/F5/latest.md
```

Tổng hợp cả 11 ca: `evidence/SUMMARY.md`. File JSON đầy đủ: `evidence/<CA>/latest.json`. Mỗi lần chạy còn giữ một bản `run-<giờ>.json`.

---

## 7. Gặp sự cố thì làm gì

| Triệu chứng | Làm ngay | Nói với thầy |
|---|---|---|
| `failed to connect to the docker API` | Mở Docker Desktop, chờ 30 s, chạy lại lệnh | "Docker Desktop chưa khởi động xong, em chạy lại ạ." |
| Một script demo báo `✗` hoặc `Lỗi:` | Chạy lại đúng lệnh đó; bước 1 của mọi script tự reset dữ liệu | "Em chạy lại ca này trên dữ liệu mới ạ." |
| Lần chạy lại vẫn lỗi | Chuyển sang slide tương ứng (số liệu thật của lần chạy trước) và mở `evidence/<CA>/latest.md` | "Đây là bằng chứng của lần chạy hôm trước, cùng script, cùng phép kiểm ạ." |
| F6 chờ broker quá lâu (hơn 60 s) | Chờ thêm; nếu script báo hết giờ, chạy `docker compose up -d --wait` rồi chạy lại `npm run demo:f6` | |
| `/health` báo worker `down` | `docker compose up -d --no-deps worker1 worker2` | |
| Cổng 3000/4000/5672/15672/55432 bị chiếm | Tắt chương trình chiếm cổng (thường là một bản Postgres/RabbitMQ cài sẵn) | |
| Muốn làm lại từ đầu sạch hoàn toàn | `npm run clean`, rồi `npm run up` | |

---

## 8. Tra nhanh

| Mục đích | Lệnh |
|---|---|
| Bật hệ thống | `npm run up` |
| Xem trạng thái container | `docker compose ps` |
| Xem log | `npm run logs` |
| Đếm message chính xác | `docker compose exec -u rabbitmq rabbitmq rabbitmqctl list_queues name messages_ready messages_unacknowledged consumers` |
| Gửi một yêu cầu bằng PowerShell | `Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3000/summaries -ContentType 'application/json' -Body '{"video_id":"V1"}'` |
| Xem trạng thái job 1 | `Invoke-RestMethod http://127.0.0.1:3000/summaries/1` |
| Xem các lần xử lý của job 1 | `Invoke-RestMethod http://127.0.0.1:3000/summaries/1/attempts` |
| Xem DLQ | `Invoke-RestMethod http://127.0.0.1:3000/admin/dlq` |
| Số lần mock-llm được gọi | `Invoke-RestMethod http://127.0.0.1:4000/admin/calls` |
| Chạy lại cả 11 ca và cập nhật slide | `npm run evidence:all` |
| Tắt hệ thống sau buổi demo | `npm run down` |
