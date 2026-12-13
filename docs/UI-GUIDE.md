# Giao diện tóm tắt và demo service

Mở **http://127.0.0.1:3100**. Sau cập nhật nhấn Ctrl+F5.

## Tóm tắt video

1. Dán link, chọn **Mock** hoặc **LLM thật**, rồi bấm **Tóm tắt video**. Đổi mode, xem version hoặc mở trang không tự tạo tác vụ.
2. Chọn video trong thư viện, chọn v1/v2/... để xem nội dung và trạng thái từng job đọc từ DB. **Tóm tắt lại** tạo thêm đúng một version khi bấm.
3. Khi job DONE, bấm **Giao qua webhook**. Trạng thái giao và Inbox được cập nhật ở version tương ứng. Hoàn tất tóm tắt và giao webhook là hai thao tác riêng.

Mock chỉ mô phỏng nội dung. LLM thật cần cấu hình `.env` theo `.env.example`, sau đó `npm run up`. Gemini hỗ trợ link YouTube công khai trực tiếp; nguồn khác hoặc OpenAI-compatible cần bản chép lời. Không tự chuyển sang Mock nếu real lỗi. API key ở server, không có trong response hay frontend. Chưa có key thì UI giải thích và API trả 503 trước tạo job/version.

## Phòng demo / Thủ công

Các nút chỉ điều khiển **bốn process demo riêng** ở :3110/:3210, dùng DB `webhook_demo_sender` và `webhook_demo_receiver`. Controller :3100 sống độc lập nên Kill Sender demo không làm mất màn hình. Thư viện video và DB webhook :3100/:3200 được giữ nguyên.

Một kịch bản dễ quan sát:

1. Chọn **Phòng demo → Điều khiển thủ công → Đặt lại fixture demo**. Bốn process chạy, J42/J43 READY.
2. **Kill Relay** và **Kill receiver-worker**. Bấm **Hoàn tất J42**: job DONE, Outbox PENDING, chưa có Inbox.
3. **Kill sender-api**: Outbox vẫn còn trong DB. Gửi J43 lúc này nhận lỗi kết nối, không làm mất màn hình.
4. **Start sender-api**, **Start Relay**: Outbox DELIVERED, Inbox RECEIVED; chưa có bản tóm tắt vì Worker còn tắt.
5. **Start receiver-worker**: Inbox PROCESSED, V7 v1, applied_count 1.
6. Có thể Kill Receiver API rồi gửi J43 để thấy Relay RETRYABLE; Start Receiver API trước khi hết lượt để quan sát phục hồi. Retry vẫn tối đa bốn lượt mỗi vòng.

**Chuẩn bị demo** tiếp tục dữ liệu hiện có, không reset các event DONE. Muốn quan sát từ đầu dùng **Đặt lại fixture demo**. Nút này chỉ xóa/nạp lại dữ liệu test của hai DB demo đã kiểm tra tên và role. Start/Kill chỉ nhận whitelist bốn service; kiểm tra command line của PID trước khi điều khiển để tránh PID cũ thuộc ứng dụng khác.

## Phòng demo / Tự động

Chọn H0 hoặc F1–F10 rồi bấm **Chạy tình huống**. Khi đang chạy, nút chạy lại và điều khiển thủ công bị khóa ở cả UI lẫn backend. Xem được timeline, response, attempts, assertion và snapshot trung gian. Reload trang khôi phục lượt gần nhất.

Màu của bước xử lý dựa trên DB/HTTP đã quan sát. Process sống/chết được trình bày riêng. PASS không tự tô xanh bước chưa có bằng chứng; F5 PASS vẫn giữ request bị từ chối màu đỏ, worker/projection chưa chạy màu xám. F3 giữ sự kiện crash đỏ và lần phục hồi riêng trong lịch sử. Timeline sắp theo timestamp thực tế; không dùng timer để tạo kết quả giả.

## Kiểm tra đã thực hiện

- 27 unit test backend (URL, mode, adapter LLM, Swagger, lỗi và topology).
- 11 unit test webhook/facade/view-model; kiểm tra riêng F5, F10 và thứ tự crash/recovery.
- 32 test + 11 ca RabbitMQ chạy bằng `npm run up` / `npm run evidence:all` trên bản sao stack, cổng và volume độc lập.
- Acceptance HTTP/DB tại `evidence/ui/acceptance.json`: Start/Kill cả bốn role, Sender chết vẫn giữ Outbox; Receiver tắt tạo network retry; Worker tắt giữ Inbox RECEIVED; hai version thư viện và giao lại idempotent; real thiếu key không tạo version; 11 ca H0–F10 đều PASS qua cùng API mà UI gọi.
- HTML có ID duy nhất và tất cả selector tĩnh tồn tại; JS qua syntax check; CSS parse không lỗi.

Chưa kiểm thử trực quan/click trong trình duyệt: browser host không khả dụng, yêu cầu đọc cửa sổ native bị hết thời gian chờ cấp quyền. Không coi kiểm tra HTTP/DB là bằng chứng bố cục đã được nhìn trực tiếp. LLM thật được kiểm tra hợp đồng bằng HTTP giả; chưa gọi provider tính phí vì server chưa có API key.

## Các vị trí quan trọng

| Phần | File |
|---|---|
| Form, version, polling, khóa nút | `webhook/ui/app.js` |
| Trạng thái bước từ bằng chứng | `webhook/ui/view-model.js` |
| Start/Kill, PID guard, snapshot DB demo | `webhook/manual-api.js` |
| Khóa chung run/thủ công, provision DB | `scripts/webhook/demo-runner.js` |
| Marker, assertion và snapshots H0–F10 | `scripts/webhook/evidence.js` |
| Timeline từ log process/DB | `scripts/webhook/live-evidence.js` |
| Sender job DONE + Outbox cùng transaction | `webhook/sender-api.js` / `completeJob` |
| HMAC, Inbox trước 202 | `webhook/receiver-api.js`, `webhook/shared/security.js` |
| Projection + PROCESSED cùng commit | `webhook/receiver-worker.js` |
| Thư viện và version DB | `services/api/library.js`, `db/002_video_library.sql` |
| Chọn mode, đóng băng input mỗi job | `services/api/index.js`, `services/worker/index.js` |
| Mock / Gemini / OpenAI-compatible | `shared/llm.js` |

Skill thiết kế đã tham khảo: [frontend-design của Anthropic](https://skills.sh/anthropics/skills/frontend-design), nguồn chính thức có khoảng 1,1 triệu lượt cài/197 nghìn GitHub stars khi tra cứu. Có thể cài bằng `npx skills add anthropics/skills@frontend-design`; dự án chạy được mà không cần cài skill. Form và bảng tuân theo hướng dẫn `forms` và `responsive-table` của modern-web-guidance.
