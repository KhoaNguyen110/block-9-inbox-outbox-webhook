# Chạy và demo bài webhook

Giao diện mới có hai phần **Tóm tắt video** và **Phòng demo**, gồm nút Start/Kill service thủ công. Xem [UI-GUIDE.md](UI-GUIDE.md) để chạy từng bước trên màn hình; các nút điều khiển dùng hai DB demo riêng và không reset thư viện video.

Yêu cầu Node.js >=22 và Docker Desktop đang chạy. Mọi lệnh chạy từ thư mục repository. Bốn process ứng dụng chạy bằng Node trên host; Docker chỉ chạy PostgreSQL cho bài webhook. Cách này cho phép dừng từng PID thật trên Windows và giữ route quản trị hoàn toàn trên loopback.

## Khởi động

```bash
npm ci
npm run webhook:up
```

Mở **http://127.0.0.1:3100**. Dashboard có nút hoàn tất J42/J43, outbox, inbox, projection V7, lịch sử gửi và bằng chứng H0–F10. Bảng lịch sử dùng header semantic, sticky và container query để chuyển sang dạng thẻ trên màn hình hẹp. Dữ liệu lấy từ API thật, không phải mock trên frontend.

`webhook:up` tạo PostgreSQL tại :55433, tạo hai DB/role độc lập, chạy migration và fixture, sinh secret ngẫu nhiên nếu chưa có, rồi khởi động bốn PID. Không xóa dữ liệu đã có. Cổng :3000/:4000/:55432/:5672 của bài RabbitMQ không bị thay đổi.

## Kiểm chứng và tạo bài nộp

```bash
npm run webhook:test
npm run webhook:test:contract
npm run webhook:evidence
```

Chạy tuần tự: các phép thử DB/HTTP cùng dùng fixture webhook và dừng/start các process. `webhook:test` không cần Docker. `webhook:test:contract` kiểm tra relay thật với HTTP fault server: redirect, 401, 429/Retry-After, timeout, mất kết nối; kiểm tra complete/replay đồng thời, raw body bất biến và ranh giới quyền DB/loopback. Kết quả bổ sung ở `evidence/webhook/CONTRACT.json`.

`webhook:evidence` chạy H0 rồi F1–F10, mỗi ca reset riêng, tự kill/restart process, tạo `evidence/webhook/SUMMARY.md` cùng file JSON/Markdown từng ca. Cuối cùng khởi động lại bốn process để tiếp tục demo. Bấm **Làm mới** trên dashboard để đọc bộ bằng chứng mới.

Kiểm tra hồi quy bài trước theo AGENTS.md:

```bash
npm run up
npm run evidence:all
```

Kết quả bài trước nằm ở `evidence/SUMMARY.md`, không ghi đè bộ H0–F10 webhook.

## Dừng và chạy từng process

```bash
npm run webhook:status
npm run webhook:stop -- sender-api
npm run webhook:start -- sender-api
npm run webhook:stop -- relay
npm run webhook:start -- relay
npm run webhook:stop -- receiver-api
npm run webhook:start -- receiver-api
npm run webhook:stop -- receiver-worker
npm run webhook:start -- receiver-worker
```

Không có tên role thì `webhook:start`/`webhook:stop` áp dụng cả bốn process. Script chỉ quản lý các PID do launcher này tạo, lưu trong `.runtime/webhook/`; log mỗi process cũng ở đó. `webhook:down` dừng cả bốn và container DB, giữ volume. `webhook:migrate` chỉ chạy migration/fixture, không reset.

## Demo ngắn: DELIVERED chưa phải PROCESSED

### Tóm tắt trước, rồi dùng chính kết quả đó để demo webhook

Khởi động cả hai phần (`npm run up`, `npm run webhook:up`), mở dashboard http://127.0.0.1:3100 rồi chạy trong terminal:

```bash
npm run demo:pipeline
```

Script mặc định dùng V7, gọi `POST :3000/summaries`, chờ job DONE, nhập đúng summary/video/version đã commit vào job READY của sender, rồi gọi complete. Script dừng ở hai chặng để bạn bấm **Làm mới** trên dashboard và quan sát:

1. Relay tắt: outbox PENDING, chưa có inbox của event mới.
2. Relay chạy, worker tắt: outbox DELIVERED, inbox RECEIVED, bản hiện tại chưa đổi.
3. Worker chạy: inbox PROCESSED, version/nội dung receiver bằng kết quả tóm tắt từ API cũ.

Nhấn Enter ở terminal để sang chặng tiếp theo. Chạy liên tục bằng `npm run demo:pipeline -- --auto`; chọn video khác bằng `npm run demo:pipeline -- V1 --auto`. Kết quả vẫn do mock-llm của bài cũ tạo ra. Bằng chứng cả ba chặng nằm ở `evidence/webhook/PIPELINE.md` và `PIPELINE.json`.

Đây là adapter demo tường minh: nhập kết quả đã commit từ API cũ vào DB sender, không tự động gửi mọi job RabbitMQ. Giữa nguồn cũ và bước nhập chưa có transaction chung. Mỗi lượt chạy dùng message_id nguồn làm định danh sender job, giữ nguyên version nguồn. Nếu fixture webhook đã dùng version 1/2, script tạo lượt tóm tắt tiếp qua API nguồn tới version mới hơn (tối đa 8 lượt), không tự sửa số version hay reset DB. Trong khi trình bày, không chạy các harness reset fixture.

### Dùng fixture J42/J43

1. Sau `webhook:up` lần đầu, dừng worker bằng `npm run webhook:stop -- receiver-worker`.
2. Mở dashboard, bấm **Hoàn tất J42 · v1**. Outbox chuyển DELIVERED, inbox dừng ở RECEIVED, chưa có projection.
3. Chạy `npm run webhook:start -- receiver-worker`. Inbox chuyển PROCESSED; V7 hiện version 1, applied_count 1.
4. Bấm lại J42: nhận cùng E42; không tạo event mới, count không tăng.
5. Hoàn tất J43: V7 chuyển version 2, count 2 nếu trước đó đã áp dụng version 1.

Nếu fixture đã được xử lý từ lần trước, xem các snapshot F10 và F9 trong dashboard hoặc chạy lại `webhook:evidence` để reset và tái tạo tình huống tự động.

## Kịch bản trình bày F3

- **Vấn đề:** relay nhận 202 rồi chết trước khi ghi DELIVERED; trạng thái local không đủ để biết receiver đã nhận hay chưa.
- **Giải pháp:** outbox và attempt bền vững; khởi động lại đánh UNKNOWN và gửi lại cùng event ID/body; receiver deduplicate theo `(source,event_id)`.
- **Demo:** chọn F3 trong dashboard. Mở snapshot trước kill: outbox PENDING, attempt STARTED, receiver đã PROCESSED. Mở bản ghi kill và restart PID.
- **Bằng chứng:** snapshot cuối có UNKNOWN → ACKNOWLEDGED, một inbox và applied_count 1; hash raw bytes bằng nhau giữa hai attempts.
- **Đánh đổi:** có thể gửi HTTP nhiều lần. Chỉ hiệu ứng trong DB receiver chống lặp; không suy rộng thành exactly-once cho tác dụng phụ ngoài transaction.

## Cấu hình

Các biến được mô tả trong `.env.example`. Đặt bằng môi trường shell trước khi chạy launcher (launcher không tự load file `.env`). Ví dụ PowerShell:

```powershell
$env:WEBHOOK_SENDER_PORT = '3100'
$env:WEBHOOK_RECEIVER_PORT = '3200'
npm run webhook:up
```

Mật khẩu DB mặc định là giá trị chỉ dùng cho lab local. Secret HMAC thực được sinh ở runtime; không copy secret vào README, browser hay bài nộp. Không chạy hai harness webhook đồng thời.

## Kết quả kiểm tra giao diện

Đã kiểm tra tài nguyên HTML/CSS/JS và các API qua HTTP. Công cụ kiểm tra Chrome tự dừng vì không xác định được URL hiện tại đủ tin cậy; chưa xác minh trực quan bố cục hay thao tác trong trình duyệt. Đây là giới hạn kiểm tra giao diện, không thay cho kết quả kiểm thử backend/DB.

## Skill giao diện đã tham khảo

`find-skills` tìm được [frontend-design của Anthropic](https://skills.sh/anthropics/skills/frontend-design), khoảng 1,1 triệu lượt cài; repo nguồn khoảng 197 nghìn sao tại lúc tra cứu. Có thể cài riêng bằng:

```bash
npx skills add anthropics/skills@frontend-design
```

Không cần cài skill để chạy dự án. Giao diện dùng HTML/CSS/JS không thêm dependency frontend. Hướng thiết kế: xanh navy #1d2941, xanh dương #254b9b, teal #176b60, nền #f8fafd; Segoe UI cho nội dung, Consolas cho định danh; bố cục đặt luồng bốn process lên trước, dữ liệu hai phía bên dưới và bằng chứng ở phần sau. Chỉ dùng màu trạng thái cho ý nghĩa kỹ thuật, không tạo hiệu ứng chuyển động liên tục.
