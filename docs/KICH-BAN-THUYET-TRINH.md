# Kịch bản thuyết trình và demo · Block 8

Kịch bản đọc nguyên văn được. Mỗi đoạn ghi rõ: **slide nào** đang chiếu, **lệnh nào** cần chạy, **lời dẫn** nói gì, nhấn Enter ở đâu, chỉ vào chỗ nào trên màn hình, và làm gì nếu có trục trặc.

- Slide: [slides.html](slides.html). Chân mỗi slide ghi "Kịch bản: Đoạn N" khớp với tài liệu này.
- Chuẩn bị máy và cửa sổ: [HUONG-DAN-DEMO.md](HUONG-DAN-DEMO.md), mục 1 và 2. Làm xong trước giờ trình bày.
- Thời lượng bản đầy đủ: khoảng **25 phút**. Bản rút gọn 10 phút: Phụ lục B.
- Quy ước: **[→]** là chuyển sang slide kế tiếp. **[Enter]** là nhấn Enter trong terminal để script chạy bước tiếp theo. Chữ trong khung `>` là lời nói.

## Bảng điều phối

| Đoạn | Slide | Nội dung | Lệnh | Thời lượng |
|---|---|---|---|---|
| 1 | 1 | Mở đầu | | 0:40 |
| 2 | 2 | Bài toán, đo B0 | `npm run b0` | 2:00 |
| 3 | 3 | Mục tiêu, 8 quy tắc | | 1:00 |
| 4 | 4 | Kiến trúc | `docker compose ps` | 1:30 |
| 5 | 5 | Lựa chọn công nghệ | | 1:30 |
| 6 | 6 | Cách kiểm thử | | 1:00 |
| 7 | 7 | Phần A: 202 và H0 | `npm run test:h0` | 1:15 |
| 8 | 8 | Worker 7 bước | | 1:00 |
| 9 | 9 | F1: tắt trước khi gọi LLM | `npm run demo:f1` | 1:45 |
| 10 | 9 | F5: tắt sau commit | `npm run demo:f5` | 1:30 |
| 11 | 9 | F8: tắt sau gọi LLM | `npm run demo:f8` | 1:30 |
| 12 | 10 | Phần C: retry, DLQ | `npm run test:retry` | 1:45 |
| 13 | 11, 12 | Kết quả F2, F4, F3 | | 1:15 |
| 14 | 13 | Phần D: H1 | `npm run demo:h1` | 1:30 |
| 15 | 14 | F7: thứ tự | `npm run test:f7` | 0:50 |
| 16 | 15 | F6: broker dừng | `npm run demo:f6` | 2:15 |
| 17 | 16 | Tổng hợp 11/11 | | 0:40 |
| 18 | 17 | Ba khoảng hở | | 1:00 |
| 19 | 18 | Bài học | | 0:45 |
| 20 | 19 | Kết thúc, hỏi đáp | | 0:30 |

---

## Đoạn 1 · Mở đầu

**Slide 1** · khoảng 40 giây · không chạy lệnh.

> Em chào thầy. Em xin trình bày bài thực hành Block 8 của nhóm em: dịch vụ tóm tắt video bằng LLM, chạy qua message queue.
>
> Bài làm có sáu thành phần: API, hai worker, RabbitMQ, PostgreSQL và một LLM giả tên mock-llm, tất cả chạy bằng Docker Compose, chỉ mở cổng trên 127.0.0.1, và không gọi LLM thật.
>
> Như trên slide, nhóm em chạy đủ 11 tình huống thầy yêu cầu, tất cả đều đạt, với hơn một trăm phép kiểm trên dữ liệu thật. Mọi con số trên các slide sau đều lấy từ lần chạy đó, không gõ tay.
>
> Bài trình bày gồm ba phần: thứ nhất là bài toán và các lựa chọn của nhóm; thứ hai là demo trực tiếp từng tình huống, kể cả tắt worker và tắt broker thật; cuối cùng là ba khoảng hở mà nhóm ghi nhận được.

**[→]**

---

## Đoạn 2 · Bài toán và số đo B0

**Slide 2** · khoảng 2 phút · lệnh `npm run b0`.

> Trước hết là bài toán. Ở bản đồng bộ, API làm hết mọi việc ngay trong request: tách âm thanh, chuyển giọng nói thành văn bản, gọi LLM rồi lưu kết quả. Video dài thì mất khoảng 2 phút. Client thường chỉ chờ 60 giây rồi báo lỗi, nhưng server vẫn chạy tiếp và LLM vẫn tính tiền. Người dùng bấm gửi lại thì LLM bị gọi thêm một lần nữa. Tăng thời gian chờ cũng chỉ dời ngưỡng lỗi.
>
> Nhóm em giữ lại bản đồng bộ ở route `/v0/summaries` để đo so sánh. Em chạy phép đo B0 ngay bây giờ. Ở phép đo này, LLM giả được chỉnh trả lời sau 2 giây.

**Thao tác:** chuyển sang Terminal A, gõ `npm run b0`, Enter.

- Màn hình hiện "Bước 1: Chuẩn bị…".

> Bước 1 là đưa hệ thống về dữ liệu mới và chỉnh LLM giả trả lời sau 2 giây.

**[Enter]** (bước 1 chạy khoảng 3 giây). Màn hình hiện "Bước 2".

> Bước 2: gửi 5 request vào bản đồng bộ.

**[Enter]** · 5 dòng `HTTP 200 sau 20xx ms` lần lượt hiện ra, mỗi dòng cách nhau 2 giây.

> Thầy thấy mỗi request phải chờ khoảng 2 giây, đúng bằng thời gian gọi LLM. Video thật mất 2 phút thì client cũng phải chờ 2 phút.
>
> Bước 3: gửi 5 request y như vậy vào bản dùng queue.

**[Enter]** · 5 dòng `HTTP 202` sau khoảng 10 đến 20 ms.

> Bản dùng queue trả `202 Accepted` chỉ sau khoảng mười mấy mili giây: API ghi job, đưa message vào RabbitMQ, chờ RabbitMQ xác nhận rồi trả lời ngay, kèm đường dẫn để client hỏi lại trạng thái.
>
> Bước 4: chờ worker làm xong và đo thời gian từ lúc tạo job đến lúc job xong.

**[Enter]** · bảng 4 cột hiện ra.

> Cột cuối là thời gian thật của công việc: 2 giây, 2 giây, 4, 4, 6 giây, vì hai worker làm song song từng cặp. Việc vẫn tốn chừng ấy thời gian, nhưng client không còn phải đứng chờ.

**[Enter]** (bước 5, trả độ trễ về mặc định) · dòng `✔ ĐẠT B0`.

**Thao tác:** quay lại trình duyệt, slide 2.

> Đây là số đo của lần chạy chính thức: bản đồng bộ trung bình khoảng 2 nghìn mili giây, bản dùng queue khoảng mười mấy mili giây, nhanh hơn hơn một trăm lần ở phía client (con số chính xác ghi ở ô dưới biểu đồ). Đổi lại, client phải hiểu thêm trạng thái QUEUED và tự hỏi lại kết quả.

**Nếu trục trặc:** không cần chạy lại; nói "em xin dùng số đo của lần chạy chính thức trên slide" và tiếp tục.

**[→]**

---

## Đoạn 3 · Mục tiêu và tám quy tắc

**Slide 3** · khoảng 1 phút.

> Dùng queue thì nảy sinh ba nguy cơ: việc có thể mất, việc có thể bị làm hai lần, và job có thể kẹt mãi ở trạng thái chờ. Thầy yêu cầu tám quy tắc để chặn các nguy cơ đó, và mỗi quy tắc được kiểm bằng ít nhất một tình huống. Bảng này là tám quy tắc, cột cuối là kết quả kiểm tra thật: tất cả đều đạt.
>
> Em nói nhanh ý chính: quy tắc 1 là chỉ trả 202 khi broker đã lưu message. Quy tắc 2 và 3 là ack sau commit và worker không làm lặp. Quy tắc 4 đến 7 là retry có khoảng chờ, đếm số lần trong DB, dead letter queue và replay. Quy tắc 8 là giữ đúng thứ tự theo video.
>
> Năm ca H0, F2, F3, F4, F7 là test tự động. Năm ca H1, F1, F5, F6, F8 là demo. B0 là phép đo em vừa chạy.

**[→]**

---

## Đoạn 4 · Kiến trúc

**Slide 4** · khoảng 1 phút 30 · lệnh `docker compose ps`.

> Đây là kiến trúc. Client gọi API. API ghi job vào PostgreSQL rồi publish message vào RabbitMQ. RabbitMQ có năm queue: queue chính `summaries` mà hai worker cùng đọc; ba queue retry với thời gian chờ 1, 3 và 9 giây; và queue `summaries.dlq` chứa message không xử lý được. Worker gọi mock-llm, rồi commit kết quả vào PostgreSQL.
>
> Có một điểm em muốn nhấn mạnh ở ô bên phải: job và message là hai thứ khác nhau. Job nằm trong DB, là thứ client nhìn thấy. Message nằm trong broker, chỉ là phiếu giao việc. Hai nơi này không có transaction chung, và gần như mọi rắc rối của bài đều đến từ chỗ hai nơi lệch nhau.

**Thao tác:** Terminal A, gõ `docker compose ps`, Enter.

> Đây là sáu container đang chạy. Thầy để ý cột cổng: tất cả đều bắt đầu bằng `127.0.0.1`, đúng yêu cầu chỉ mở cổng loopback.

**Thao tác (tùy chọn, 15 giây):** chuyển sang tab 3 `http://127.0.0.1:3000/health`.

> Endpoint health báo API, DB, broker, mock-llm đều ổn, và hai worker W1, W2 còn sống. Worker không mở cổng HTTP nên mỗi worker tự ghi nhịp tim vào DB 5 giây một lần; API đọc nhịp tim đó.

**[→]**

---

## Đoạn 5 · Lựa chọn công nghệ

**Slide 5** · khoảng 1 phút 30.

> Sáu lựa chọn chính của nhóm em, mỗi lựa chọn có lý do.
>
> Một, RabbitMQ, vì nó có sẵn đúng các khái niệm của bài: publisher confirm, ack từng message, cờ redelivered, TTL kết hợp dead-letter. Nhóm em không chọn Kafka vì Kafka không ack từng message, retry và DLQ phải tự dựng, và phải nộp thêm bảng đối chiếu.
>
> Hai, Node.js với Express, vì một ngôn ngữ dùng cho cả API, worker, mock-llm và test, nên code topology, phân loại lỗi và truy cập DB dùng chung được. Nhóm em tự viết lớp kết nối lại cho RabbitMQ và cố ý không đệm message trong RAM khi mất kết nối.
>
> Ba, PostgreSQL, vì cần transaction, ràng buộc UNIQUE và mã lỗi chuẩn để phân loại lỗi. Mọi mốc thời gian dùng `clock_timestamp()` chứ không dùng `now()`; em sẽ giải thích ở phần retry.
>
> Bốn, Docker Compose: một lệnh chạy cả hệ thống, và lệnh `docker compose kill` gửi tín hiệu SIGKILL thật, đúng thứ thầy yêu cầu ghi làm bằng chứng khi tắt worker.
>
> Năm, mock-llm là một service riêng. Mọi lỗi giả như 429, 503 đều do mock-llm tạo ra, nên code gọi LLM trong worker không có nhánh nào dành riêng cho test.
>
> Sáu, prefetch bằng 1 và ba queue retry riêng; hai điểm này em sẽ chứng minh bằng demo ở phần sau.

**[→]**

---

## Đoạn 6 · Cách kiểm thử và lấy bằng chứng

**Slide 6** · khoảng 1 phút.

> Mỗi tình huống đều đi qua bốn bước. Một, reset: dữ liệu mới, xóa sạch các queue, đưa worker và mock-llm về cấu hình chuẩn. Hai, hành động: gọi API, cài lỗi vào mock-llm, hoặc tắt và bật container. Ba, chụp snapshot: đọc ba bảng jobs, summaries, processing_attempts; đếm message ready và unacked ở từng queue bằng `rabbitmqctl`; và đọc số lần mock-llm được gọi. Bốn, ghi bằng chứng ra thư mục `evidence`, gồm các bước, các lệnh đã chạy kèm giờ, các phép kiểm và mọi snapshot.
>
> Một hàm snapshot dùng chung cho cả việc kiểm tra lẫn việc xuất bằng chứng, nên thứ nhóm em nộp đúng là thứ đã được kiểm. Toàn bộ 11 ca chạy bằng một lệnh `npm run evidence:all`.

**[→]**

---

## Đoạn 7 · Phần A: 202 là lời hứa · test H0

**Slide 7** · khoảng 1 phút 15 · lệnh `npm run test:h0`.

> Phần A. Mã 202 là lời hứa với client rằng yêu cầu sẽ được xử lý, nên API chỉ được trả 202 khi message không thể mất nữa. Cần đủ ba điều kiện như bảng bên phải: queue durable, message persistent, và chờ broker xác nhận, tức publisher confirm.
>
> Luồng bên trái: API ghi job QUEUED trước, publish message, chờ xác nhận tối đa 5 giây rồi mới trả 202. Nếu không có xác nhận thì trả 503. Khi đó job vẫn nằm trong DB ở trạng thái QUEUED mà không có message. Đây là khoảng hở 1; nhóm em cố ý không xóa job và không thử lại trong RAM, vì ca F6 yêu cầu chỉ ra được khoảng hở này.
>
> Em chạy test H0, ca chạy bình thường.

**Thao tác:** Terminal A, `npm run test:h0`, Enter. Chạy khoảng 8 giây.

> Các dòng dấu tích: API trả 202; hỏi ngay sau đó thì job vẫn QUEUED, tức client không phải chờ xử lý; sau đó job DONE, đúng một bản tóm tắt, một lần xử lý SUCCEEDED, LLM được gọi đúng một lần, và mọi queue đều trống.

**Thao tác:** quay lại slide 7, chỉ ô "H0".

> Số của lần chạy chính thức nằm ở ô dưới: 202 sau vài chục mili giây, job xong sau khoảng 300 mili giây vì LLM giả mặc định trả lời sau 300 mili giây.

**[→]**

---

## Đoạn 8 · Worker bảy bước

**Slide 8** · khoảng 1 phút.

> Phần B là trái tim của worker. Worker xử lý một message theo bảy bước như dòng trên cùng. Có ba điểm em muốn thầy chú ý.
>
> Thứ nhất, ack nằm ở bước cuối, sau commit. Nếu ack trước, tức auto-ack, thì worker sập giữa chừng là việc mất trong im lặng. Ack sau commit thì việc được giao lại; lỗi nhìn thấy được và chặn được. Mức bảo đảm này gọi là at-least-once.
>
> Thứ hai, vì message có thể đến nhiều lần nên bước 3 kiểm tra trạng thái job trong DB: job không còn QUEUED thì ghi DUPLICATE, ack và dừng, không gọi LLM. Nhóm em không dựa vào cờ redelivered của broker, lát nữa demo sẽ cho thấy vì sao. Lớp chặn cuối cùng là ràng buộc UNIQUE trên job_id.
>
> Thứ ba, ba ô đỏ là ba marker để tắt worker. Thầy yêu cầu tắt process thật chứ không ném exception. Nhóm em làm thế này: chạy worker với biến `PAUSE_AT`, worker tới marker thì in một dòng log rồi đứng chờ; script thấy dòng log đó thì chạy `docker compose kill worker1`, gửi SIGKILL. Process chết ngay, không chạy được dòng code nào nữa, giống hệt mất điện.

**[→]**

---

## Đoạn 9 · Demo F1: tắt worker trước khi gọi LLM

**Slide 9** · khoảng 1 phút 45 · lệnh `npm run demo:f1`.

> Bây giờ em demo ba lần tắt worker. Bảng trên slide là kết quả của lần chạy chính thức; em chạy lại trực tiếp để thầy xem. Lần đầu, F1: tắt worker ngay trước khi gọi LLM.

**Thao tác:** Terminal A, `npm run demo:f1`, Enter. Màn hình hiện "Bước 1".

> Bước 1: reset dữ liệu và dừng worker 2, để message chắc chắn đến worker 1.

**[Enter]**

> Bước 2: chạy lại worker 1 với marker `before_llm_call`.

**[Enter]** · dòng lệnh màu vàng `W1_PAUSE_AT=before_llm_call docker compose up -d --no-deps worker1`.

> Bước 3: gửi một yêu cầu tóm tắt video V1.

**[Enter]** · `HTTP 202`.

> Bước 4: chờ worker 1 chạy tới marker.

**[Enter]** · dòng log JSON có `"event":"MARKER_REACHED","marker":"before_llm_call"` và snapshot.

> Worker 1 đang đứng ở marker. Thầy nhìn dòng queue: `S 0/1`, tức message đang ở trạng thái unacked, worker 1 đang giữ nó và chưa ack. Lần xử lý số 1 đang chạy, LLM chưa được gọi.
>
> Bước 5: tắt worker 1 thật bằng `docker compose kill`.

**[Enter]** · dòng lệnh vàng `docker compose kill worker1` kèm giờ.

> Bước 6: chụp snapshot lúc worker 1 đang tắt.

**[Enter]** · snapshot.

> Kết nối của worker 1 đã đứt, nên chính RabbitMQ đưa message về trạng thái ready: `S 1/0`. Job vẫn QUEUED, LLM chưa được gọi lần nào. Việc không mất, vì nhóm em ack sau commit.
>
> Bước 7: bật lại worker 1, vẫn giữ nguyên marker. Marker chỉ dừng ở lần xử lý đầu tiên, nên lần giao lại sẽ chạy thẳng.

**[Enter]**

> Bước 8: snapshot cuối cùng.

**[Enter]**

> Bảng processing_attempts có hai dòng. Lần 1 được đánh dấu CRASHED: process đã chết thì không tự ghi được chữ CRASHED, nên khi message được giao lại, worker thấy lần trước còn dở và đánh dấu nó. Lần 2 có chữ "giao lại", tức cờ redelivered, và SUCCEEDED. Job DONE, một bản tóm tắt, LLM được gọi đúng một lần.

**[Enter]** (bước 9, đưa hệ thống về chuẩn) · `✔ ĐẠT F1`.

**Nếu trục trặc:** chạy lại `npm run demo:f1 -- --auto`; nếu vẫn lỗi, chỉ vào dòng F1 trên slide 9 và mở `evidence/F1/latest.md`.

---

## Đoạn 10 · Demo F5: tắt worker sau commit, trước ack

**Slide 9** (giữ nguyên) · khoảng 1 phút 30 · lệnh `npm run demo:f5`.

> Ca thứ hai, F5: tắt worker sau khi đã commit nhưng chưa kịp ack. Đây là ca kiểm tra worker có làm lặp hay không.

**Thao tác:** `npm run demo:f5`, Enter. Nhấn **[Enter]** qua bước 1, 2, 3 (nói ngắn: "reset, chạy worker 1 với marker `after_commit_before_ack`, gửi yêu cầu").

**[Enter]** bước 4 · snapshot tại marker.

> Lúc này worker 1 đã commit xong: job DONE, đã có một bản tóm tắt, LLM được gọi một lần. Nhưng message vẫn unacked, `S 0/1`.

**[Enter]** bước 5 (kill) · **[Enter]** bước 6 · snapshot.

> Worker chết trước khi ack, nên broker đưa message về ready: `S 1/0`. Broker không biết việc đã xong, vì broker không đọc được DB của worker.

**[Enter]** bước 7 (bật lại) · **[Enter]** bước 8 · snapshot cuối.

> Message được giao lại, lần 2 có cờ redelivered. Nhưng worker đọc job trong DB, thấy job đã DONE, nên ghi DUPLICATE và ack, không gọi LLM. Kết quả: vẫn một bản tóm tắt, LLM vẫn chỉ một lần, queue trống.
>
> Thầy so với F1: ở F1 lần giao lại cũng có cờ redelivered nhưng phải làm lại từ đầu; ở F5 cũng có cờ đó nhưng phải bỏ qua. Cờ giống nhau mà cách xử lý khác nhau, nên chỉ trạng thái job trong DB mới quyết định được. Đó là lý do nhóm em không dựa vào cờ redelivered.

**[Enter]** bước 9 · `✔ ĐẠT F5`.

---

## Đoạn 11 · Demo F8: tắt worker sau khi gọi LLM, trước commit

**Slide 9** (giữ nguyên) · khoảng 1 phút 30 · lệnh `npm run demo:f8`.

> Ca thứ ba, F8: tắt worker sau khi đã gọi LLM nhưng chưa commit. Ca này thầy yêu cầu ghi nhận, không phải sửa.

**Thao tác:** `npm run demo:f8`, Enter. **[Enter]** qua bước 1, 2, 3. **[Enter]** bước 4.

> Worker 1 đứng sau lời gọi LLM: bộ đếm mock-llm đã là 1, nhưng DB chưa có gì, job vẫn QUEUED.

**[Enter]** bước 5 (kill) · **[Enter]** bước 6.

> Worker chết. Job QUEUED, không có bản tóm tắt, message về ready. Nhưng lời gọi LLM đã đi ra ngoài và đã bị tính tiền.

**[Enter]** bước 7 · **[Enter]** bước 8 · snapshot cuối.

> Message giao lại, worker làm lại từ đầu vì job vẫn QUEUED. Kết quả trong DB đúng: job DONE, đúng một bản tóm tắt nhờ UNIQUE. Nhưng bộ đếm mock-llm là 2: LLM bị gọi hai lần. Đây là khoảng hở 3. DB không thể rút lại một lời gọi đã gửi ra ngoài. Nhóm em ghi nhận con số 2 này làm bằng chứng, không che nó đi.

**[Enter]** bước 9 · `✔ ĐẠT F8`.

**Thao tác:** quay lại slide 9.

> Tóm lại bảng này: tắt ở hai điểm đầu thì an toàn, LLM chỉ một lần; tắt ở điểm giữa thì DB vẫn đúng nhưng LLM bị gọi hai lần.

**[→]**

---

## Đoạn 12 · Phần C: retry, DLQ, replay · chạy test F2, F3, F4

**Slide 10** · khoảng 1 phút 45 · lệnh `npm run test:retry`.

> Phần C xử lý trường hợp worker vẫn sống nhưng lần xử lý bị lỗi. Em bắt đầu chạy ba test F2, F3, F4 trước vì mất khoảng 50 giây, trong lúc đó em giải thích thiết kế.

**Thao tác:** Terminal A, `npm run test:retry`, Enter. Quay lại slide 10 ngay.

> Việc đầu tiên là phân loại lỗi, theo mã lỗi chứ không theo nội dung thông báo. Lỗi tạm thời như LLM trả 429, 503, timeout, deadlock thì chờ rồi thử lại. Lỗi vĩnh viễn như video không có âm thanh, message thiếu job_id thì đưa thẳng vào dead letter queue.
>
> Tại sao không dùng `nack` để trả message về queue ngay? Vì khi LLM đang trả 429, message quay lại tức thì, worker gọi tiếp vào đúng nhà cung cấp đang quá tải, lặp hàng trăm lần mỗi giây. Lỗi tạm thời cần thời gian để tự hết.
>
> Cách tạo khoảng chờ: queue `summaries.retry.1s` có TTL 1 giây và dead-letter về queue chính. Không worker nào đọc queue retry; message nằm đó đúng 1 giây rồi broker tự đẩy về. Nhóm em tách ba queue cho 1, 3, 9 giây thay vì một queue chung, vì RabbitMQ chỉ loại message hết hạn khi nó ở đầu queue: chung một queue thì message chờ 9 giây đứng đầu sẽ chặn message chờ 1 giây phía sau.
>
> Số lần thử được đếm trong bảng processing_attempts theo message_id, tối đa 4 lần, tính cả những lần worker sập. Bộ đếm trong RAM sẽ về 0 mỗi khi worker khởi động lại. Thứ tự khi lỗi là: ghi DB, đưa bản sao sang queue retry và chờ broker xác nhận, rồi mới ack bản gốc, nên việc không bao giờ mất.
>
> Replay: sau khi sửa xong nguyên nhân, người vận hành gọi endpoint replay theo message_id. API lấy đúng message đó ra khỏi DLQ, đưa job về QUEUED, ghi một dòng vào bảng replays và đưa message về queue chính với nguyên message_id cũ. Giữ nguyên message_id để lịch sử xử lý liền một mạch.

**Thao tác:** liếc Terminal A. Khi thấy `# pass 3`:

> Ba test đã chạy xong và đều đạt. Em mở kết quả.

**[→]**

---

## Đoạn 13 · Kết quả F2, F4 và F3

**Slide 11** · khoảng 45 giây.

> F2: LLM trả 429 hai lần đầu. Biểu đồ là thời gian thật lấy từ bảng processing_attempts: lần 1 lỗi, chờ khoảng 1,01 giây; lần 2 lỗi, chờ khoảng 3,01 giây; lần 3 thành công. LLM được gọi 3 lần, vì mỗi lần thử là một lời gọi.
>
> F4: LLM trả 503 liên tục. Bốn lần lỗi với khoảng chờ 1, 3 và 9 giây, rồi hết lượt, job thành DEAD_LETTERED, message vào DLQ. Sau đó test gỡ lỗi ở mock-llm và gọi replay: lần thứ 5 thành công, cùng một message_id, DLQ trống, bảng replays có một dòng. Đề nói tối đa 4 lần nhưng lại cần lần thứ 5 sau replay, nên nhóm em hiểu là tối đa 4 lần kể từ lần replay gần nhất, và đã ghi rõ trong tài liệu.
>
> Khoảng chờ đo được chính xác là nhờ dùng `clock_timestamp()`. Nếu dùng `now()` thì trong một transaction nó trả về giờ bắt đầu transaction, và khoảng chờ đo ra sai.

**[→]** **Slide 12** · khoảng 30 giây.

> F3: video V9 không có âm thanh. Chỉ một lần xử lý, PERMANENT_ERROR, không thử lại, LLM không được gọi, job DEAD_LETTERED. Bên trái là header của message trong DLQ: loại lỗi, mã lỗi NO_AUDIO, số lần xử lý, correlation_id, worker nào, lúc nào. Đủ thông tin để người vận hành biết vì sao message nằm đó.

**[→]**

---

## Đoạn 14 · Phần D: nhiều worker · demo H1

**Slide 13** · khoảng 1 phút 30 · lệnh `npm run demo:h1`.

> Phần D là nhiều worker. Hai worker cùng đọc một queue, mỗi message chỉ giao cho một worker. Nhóm em đặt prefetch bằng 1: mỗi worker chỉ giữ tối đa một message chưa ack. Việc dài và tốn tiền, nên chia đều quan trọng hơn; và khi một worker sập thì chỉ một message bị giao lại.
>
> Em chạy H1: 20 job, LLM giả mỗi lời gọi mất 1 giây.

**Thao tác:** Terminal A, `npm run demo:h1`, Enter. **[Enter]** bước 1 (reset).

**[Enter]** bước 2 · 20 dòng gửi xong và một snapshot.

> 20 request đều được nhận trong chưa tới một giây. Snapshot chụp ngay sau đó: số sau dấu gạch chéo ở queue S là 2, tức đúng 2 message đang ở hai worker, mỗi worker một cái; số đứng trước là các message còn chờ. Đó chính là prefetch bằng 1.

**[Enter]** bước 3 · dòng "Xong 20 job sau khoảng 10 200 ms".

> Xong 20 job sau khoảng 10 giây. Một worker thì cần ít nhất 20 giây.

**[Enter]** bước 4 · snapshot cuối và dòng "Chia việc".

> Chia việc: worker 1 mười job, worker 2 mười job. Không job nào có hai lần SUCCEEDED, LLM được gọi đúng 20 lần.

**[Enter]** bước 5 · `✔ ĐẠT H1`.

**Thao tác:** quay lại slide 13.

> Biểu đồ trên slide vẽ từ bảng processing_attempts của lần chạy chính thức: hai làn chạy song song, mỗi ô là một job.

**[→]**

---

## Đoạn 15 · Thứ tự xử lý · test F7

**Slide 14** · khoảng 50 giây · lệnh `npm run test:f7`.

> Có nhiều worker thì thứ tự hoàn tất có thể khác thứ tự gửi. F7: người dùng yêu cầu tóm tắt video V7, rồi đổi tùy chọn và yêu cầu lại. Version 1 được giao trước nhưng LLM trả lời chậm 3 giây; version 2 chỉ mất 1 giây nên commit trước. Không kiểm soát thì version 1 commit sau sẽ ghi đè bản mới bằng bản cũ.

**Thao tác:** Terminal A, `npm run test:f7`, Enter (khoảng 8 giây).

> Test xác nhận: hai worker xử lý song song; version 1 commit sau version 2; nhưng bản tóm tắt hiện tại của V7 vẫn là version 2.
>
> Cách giữ đúng là câu SQL bên trái: chỉ cập nhật bản hiện tại khi version mới lớn hơn version trong DB. Version 1 đến sau vẫn lưu bản tóm tắt cho job của nó, nhưng câu UPDATE này không đổi dòng nào. Nhóm em chọn cách này vì vẫn giữ được hai worker song song, đúng như bài giảng gợi ý.

**[→]**

---

## Đoạn 16 · Demo F6: broker dừng rồi chạy lại

**Slide 15** · khoảng 2 phút 15 · lệnh `npm run demo:f6`.

> Ca cuối cùng kiểm quy tắc 1 khi chính broker gặp sự cố: F6, dừng broker rồi chạy lại.

**Thao tác:** Terminal A, `npm run demo:f6`, Enter.

> Bước 1: reset và tắt cả hai worker, để message nằm chờ trong queue.

**[Enter]**

> Bước 2: gửi 5 yêu cầu khi worker đang tắt.

**[Enter]** · 5 dòng `HTTP 202`, snapshot `S 5/0`.

> Năm lần 202, và queue summaries đang có 5 message ready. Mỗi lần 202 là một lần broker đã xác nhận ghi message xuống đĩa.
>
> Bước 3: dừng RabbitMQ.

**[Enter]** · lệnh `docker compose stop rabbitmq`, dòng `GET /health: broker = down`.

> Broker đã dừng, API thấy ngay là mất kết nối.
>
> Bước 4: gửi yêu cầu thứ 6 trong lúc broker đang dừng.

**[Enter]** · `HTTP 503` sau khoảng 10 đến 20 ms.

> API trả 503 ngay lập tức, không treo chờ, và không hứa điều nó không chắc chắn. Nhưng thầy để ý: job 6 đã được ghi vào DB ở trạng thái QUEUED trước khi publish thất bại. Snapshot cho thấy job 6 QUEUED mà không có message nào. Đó là khoảng hở 1, và nhóm em giữ nguyên nó làm bằng chứng.
>
> Bước 5: chạy lại RabbitMQ. Bước này mất khoảng 10 đến 20 giây vì broker phải khởi động và đọc lại dữ liệu từ đĩa.

**[Enter]** · trong lúc chờ:

> Trong lúc chờ, em nói thêm: lớp kết nối của API thử nối lại theo nhịp 1, 2, 4 giây, tối đa 10 giây. Khi chưa nối lại được, mọi request đều nhận 503 ngay. Nhóm em không dùng thư viện có sẵn vì thư viện đó mặc định giữ message trong RAM khi mất kết nối rồi gửi sau, như vậy API sẽ hứa dựa trên RAM.

Khi màn hình hiện `GET /health: broker = ok (API tự nối lại)` và snapshot `S 5/0`:

> Broker đã chạy lại, API tự nối lại, và queue vẫn còn đủ 5 message. Nhờ queue durable và message persistent, khởi động lại broker không làm mất message nào.
>
> Bước 6: bật lại hai worker.

**[Enter]**

> Bước 7: snapshot cuối.

**[Enter]**

> Năm job nhận trước khi broker dừng đều DONE, LLM 5 lần, queue trống. Còn job 6 vẫn QUEUED và không có lần xử lý nào, vì message của nó chưa bao giờ vào broker. Đây là khoảng hở 1; Block 9 sẽ xử lý bằng transactional outbox.

`✔ ĐẠT F6`. **Thao tác:** quay lại slide 15.

> Slide tóm lại lần chạy chính thức: 503 sau chưa tới 20 mili giây, 5 message còn nguyên sau khi broker khởi động lại, 5 trên 5 job DONE.

**Nếu trục trặc:** nếu bước 5 chờ quá 60 giây, nói "broker khởi động chậm hơn thường lệ, em xin dùng kết quả lần chạy chính thức trên slide" và chuyển slide.

**[→]**

---

## Đoạn 17 · Tổng hợp

**Slide 16** · khoảng 40 giây.

> Đây là tổng hợp cả 11 tình huống của lần chạy chính thức, cột cuối là số phép kiểm đạt trên tổng số. Tất cả đều đạt. Bằng chứng chi tiết của từng ca nằm trong thư mục `evidence`: mỗi ca có một file Markdown để đọc và một file JSON đầy đủ, ghi cả lệnh tắt, lệnh bật và thời điểm. Toàn bộ chạy lại được bằng một lệnh `npm run evidence:all`, mất khoảng 3 phút.

**[→]**

---

## Đoạn 18 · Ba khoảng hở

**Slide 17** · khoảng 1 phút.

> Tám quy tắc không chặn được mọi thứ. Nhóm em ghi nhận ba khoảng hở, và cả ba có chung một gốc: phải ghi vào hai nơi mà không có transaction chung, nên process có thể chết đúng giữa hai lần ghi.
>
> Khoảng hở 1: ghi job vào DB rồi mới publish; sập ở giữa thì job QUEUED không có message. Bằng chứng là job 6 ở F6. Hướng xử lý là transactional outbox ở Block 9.
>
> Khoảng hở 2: ghi DEAD_LETTERED vào DB rồi mới đưa message vào DLQ; sập ở giữa thì DB nói đã dừng nhưng DLQ trống.
>
> Khoảng hở 3: gọi LLM rồi mới commit; sập ở giữa thì LLM bị gọi lại. Bằng chứng là bộ đếm 2 ở F8.
>
> Thầy yêu cầu ghi nhận các khoảng hở bằng dữ liệu, nên nhóm em không xóa job lỗi, không thử lại trong RAM, và không sửa con số 2 ở F8.

**[→]**

---

## Đoạn 19 · Bài học

**Slide 18** · khoảng 45 giây.

> Bốn điều nhóm em rút ra. Một, công cụ đo cũng phải được kiểm chứng: bản đầu nhóm em đếm message bằng HTTP API của giao diện quản trị, và ba test rớt vì số liệu của queue đang rảnh bị cũ; đổi sang `rabbitmqctl` hỏi thẳng queue thì đúng. Hai, `now()` trong transaction không phải giờ chạy lệnh. Ba, ack chỉ nói với broker là không cần giao lại, không chứng minh nghiệp vụ đúng; bằng chứng thật nằm trong DB. Bốn, at-least-once cộng worker idempotent là công thức thực dụng: không mất việc, và lần làm lặp thì vô hại, trừ các lời gọi ra bên ngoài.

**[→]**

---

## Đoạn 20 · Kết thúc

**Slide 19** · khoảng 30 giây.

> Phần trình bày của nhóm em đến đây là hết. Mã nguồn, tài liệu giải thích lựa chọn, bằng chứng của 11 tình huống và slide này đều nằm trong repo. Em cảm ơn thầy đã lắng nghe, mời thầy đặt câu hỏi ạ.

---

## Phụ lục A · Câu hỏi thầy có thể hỏi

**1. Vì sao không dùng Kafka?**
> Dạ, bài này là giao việc cho worker, cần ack từng message, giao lại khi worker chết, retry có khoảng chờ và DLQ. RabbitMQ có sẵn đủ các thứ đó. Kafka không ack từng message mà commit offset theo partition; retry và DLQ phải tự dựng bằng topic riêng, và nhóm em sẽ phải nộp thêm bảng đối chiếu. Kafka hợp hơn với luồng sự kiện lớn cần đọc lại lịch sử.

**2. Tại sao không dựa vào cờ redelivered để biết message đã xử lý chưa?**
> Dạ, cờ đó chỉ cho biết message từng được giao, không cho biết lần trước đã xong chưa. Ở F1 và F5 lần giao lại đều có cờ redelivered, nhưng F1 phải làm lại còn F5 phải bỏ qua. Chỉ trạng thái job trong DB phân biệt được, nên nhóm em ghi cờ đó vào bảng attempts làm bằng chứng thôi.

**3. Hệ thống có đảm bảo exactly-once không?**
> Dạ không. Nhóm em làm at-least-once cộng worker idempotent: trong DB, mỗi job chỉ có một bản tóm tắt. Nhưng lời gọi LLM nằm ngoài DB, nên như F8 cho thấy, nó có thể bị gọi hai lần. Exactly-once mà các broker quảng cáo chỉ đúng trong phạm vi của chính broker đó.

**4. Vì sao prefetch bằng 1? Khi nào nên tăng?**
> Dạ, mỗi việc dài và tốn tiền, nên chia đều và giảm số message bị giao lại khi worker sập quan trọng hơn. H1 chia đúng 10 và 10. Nếu việc rất ngắn và rất nhiều thì nên tăng prefetch để worker không phải chờ broker giao message kế tiếp.

**5. Làm sao chứng minh khoảng chờ đúng 1, 3, 9 giây?**
> Dạ, bảng processing_attempts ghi giờ bắt đầu và kết thúc của từng lần bằng `clock_timestamp()`. Test lấy giờ kết thúc lần trước trừ giờ bắt đầu lần sau, được khoảng 1,01 giây, 3,01 giây và 9,02 giây, rồi kiểm tra nằm trong khoảng cho phép.

**6. Sao lại cần ba queue retry?**
> Dạ, RabbitMQ chỉ loại message hết hạn khi nó ở đầu queue. Nếu dùng một queue với TTL riêng từng message, message chờ 9 giây đứng đầu sẽ chặn message chờ 1 giây phía sau. Ba queue, mỗi queue một TTL cố định, thì thứ tự hết hạn đúng bằng thứ tự vào.

**7. Đề nói tối đa 4 lần, vậy sao F4 có lần thứ 5?**
> Dạ, đề vừa yêu cầu tối đa 4 lần vừa yêu cầu replay chạy được. Nhóm em hiểu là tối đa 4 lần kể từ lần replay gần nhất; số thứ tự lần xử lý vẫn đánh liên tục để lịch sử liền mạch. Mỗi lần replay đều được ghi vào bảng replays, và quyết định này có ghi trong tài liệu.

**8. Nếu một message làm worker chết liên tục thì sao?**
> Dạ, mỗi lần worker chết, lần xử lý đó được đánh dấu CRASHED khi message được giao lại, và CRASHED cũng được tính vào số lượt. Đủ 4 lần thì worker chuyển thẳng message vào DLQ với lý do ATTEMPTS_EXHAUSTED mà không xử lý nữa. Bộ đếm nằm trong DB nên worker khởi động lại cũng không mất.

**9. Hai worker có thể cùng tính ra một số thứ tự lần xử lý không?**
> Dạ không. Bước mở lần xử lý dùng `pg_advisory_xact_lock` theo message_id, và bảng có ràng buộc UNIQUE trên cặp message_id và attempt_no.

**10. Nếu DB sập thì worker làm gì?**
> Dạ, khi không ghi được lần xử lý vào DB thì worker chưa đếm được lượt, nên không thể quyết định retry hay DLQ. Trường hợp hạ tầng này, worker chờ 2 giây rồi trả message về queue. Đây là ngoại lệ duy nhất có trả về queue ngay, và chỉ áp dụng cho lỗi hạ tầng, không áp dụng cho lỗi từ LLM.

**11. Khoảng hở 1 sửa thế nào?**
> Dạ, dùng transactional outbox: API ghi job và một dòng "message cần gửi" vào bảng outbox trong cùng một transaction; một tiến trình riêng đọc bảng outbox và publish, publish được thì đánh dấu đã gửi. Như vậy hai việc ghi trở thành một transaction. Phần này thuộc Block 9.

**12. Khoảng hở 3 sửa thế nào?**
> Dạ, cần nhà cung cấp LLM hỗ trợ idempotency key: worker gửi kèm một khóa cố định theo job, nhà cung cấp thấy khóa đã dùng thì trả lại kết quả cũ và không tính tiền lần hai. Hoặc lưu kết quả LLM vào DB ngay khi nhận được, trước các bước khác. DB một mình không chặn được.

**13. Ném exception với kill process khác nhau thế nào mà phải kill thật?**
> Dạ, exception vẫn được code bắt lại: worker còn sống, còn ghi được kết quả, còn tự quyết định retry. Kill bằng SIGKILL thì process chết ngay, không chạy catch hay finally nào, kết nối đứt và chính broker đưa message về ready. Hai trường hợp đi qua hai đường code khác nhau, test đường này không chứng minh được đường kia.

**14. Replay một message không có trong DLQ thì sao?**
> Dạ, API trả 404 `not_in_dlq`. Các message khác đã lấy ra để tìm đều được trả lại DLQ, không mất message nào.

**15. Nhóm dùng coding agent thế nào mà vẫn đảm bảo đúng quy tắc?**
> Dạ, nhóm em đặt file AGENTS.md ở gốc repo, ghi các bất biến không được phá như không auto-ack, không nack requeue cho lỗi tạm thời, không đếm lượt trong RAM, và F8 gọi LLM 2 lần là đúng. Sau mỗi thay đổi, nhóm chạy lại cả 11 ca bằng `npm run evidence:all` và rà code theo tám quy tắc.

**16. Vì sao API không kiểm tra video có âm thanh luôn cho nhanh?**
> Dạ, vì kiểm tra âm thanh là một phần của việc xử lý, có thể tốn thời gian với video thật, và ca F3 yêu cầu chính worker phát hiện lỗi vĩnh viễn rồi đưa vào DLQ. API chỉ kiểm tra video có tồn tại, không tồn tại thì trả 404.

**17. Nhóm làm tài liệu API thế nào, vì sao không dùng công cụ khác?**
> Dạ, nhóm viết tay đặc tả OpenAPI 3.1 cho API và cho mock-llm, phục vụ bằng Swagger UI tại địa chỉ 127.0.0.1:3000/docs, thử request được ngay. Đặc tả mô tả cả message SummarizeVideo đi qua RabbitMQ. Có unit test đọc route trực tiếp từ code rồi so với đặc tả, thêm route mà quên tài liệu thì test đỏ. Nhóm không dùng swagger-jsdoc vì đặc tả rải trong comment khó đọc, không dùng Postman vì không phải chuẩn mở, không dùng Redoc vì không thử được request.

**18. Logging làm thế nào, sao không dùng ELK?**
> Dạ, mỗi service ghi log dạng JSON Lines ra stdout, mỗi sự kiện một dòng, và dòng nào liên quan tới một yêu cầu cũng có correlation_id, đi từ header của request, theo message, vào log của worker và vào header khi message rơi vào DLQ. Định dạng này đẩy vào ELK hay Loki được mà không phải đổi code. Nhóm không dựng ELK trong lab vì tốn vài GB RAM mà không chứng minh thêm gì cho bài message broker; bằng chứng nghiệp vụ thì nằm trong bảng processing_attempts, truy vấn bằng SQL được.

---

## Phụ lục B · Bản rút gọn 10 phút

Dùng khi thầy giới hạn thời gian. Chạy 3 demo trực tiếp, phần còn lại nói trên slide.

| Phút | Đoạn | Slide | Làm gì |
|---|---|---|---|
| 0:00 | 1 | 1 | Mở đầu, nói ngắn 2 câu đầu |
| 0:30 | 2 | 2 | **Không chạy** `b0`; đọc số trên slide: khoảng 2 nghìn mili giây so với mười mấy mili giây |
| 1:15 | 4 | 4 | Kiến trúc, câu job và message |
| 2:00 | 8 | 8 | Worker 7 bước, ack sau commit, cách tắt process thật |
| 3:00 | 10 | 9 | **Demo F5** `npm run demo:f5 -- --auto`, chỉ snapshot cuối: DUPLICATE, LLM 1 |
| 4:00 | 11 | 9 | **Demo F8** `npm run demo:f8 -- --auto`, chỉ snapshot cuối: LLM 2, khoảng hở 3 |
| 5:00 | 12, 13 | 10, 11 | Retry 1-3-9, ba queue TTL, đọc biểu đồ F2, F4 trên slide 11 |
| 6:30 | 14, 15 | 13, 14 | Prefetch 1 (H1: 10 và 10), version (F7) trên slide |
| 7:30 | 16 | 15 | **Demo F6** `npm run demo:f6 -- --auto` trong lúc giải thích slide 15 |
| 9:00 | 17, 18 | 16, 17 | 11/11 đạt; ba khoảng hở |
| 9:45 | 20 | 19 | Cảm ơn, mời hỏi |

Ở chế độ `--auto` script chạy liền không dừng; đọc lời dẫn của đoạn tương ứng trong lúc script chạy, rồi chỉ vào snapshot cuối.
