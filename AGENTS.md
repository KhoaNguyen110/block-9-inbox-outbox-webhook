# Quy tắc cho coding agent

Đọc `docs/SPEC.md` trước khi sửa code trong `services/api` hoặc `services/worker`.

## Bất biến: không được phá, kể cả khi test đang rớt

- Không bao giờ dùng `noAck: true`. Chỉ `ack` SAU khi transaction đã commit, hoặc sau khi bản sao đã được broker xác nhận ở queue retry hay DLQ.
- Không dùng `nack(requeue=true)` cho lỗi tạm thời. Retry phải đi qua `summaries.retry.{1s,3s,9s}`.
- Đếm lượt bằng bảng `processing_attempts` theo `message_id`. Không đếm trong RAM.
- API chỉ trả 202 sau publisher confirm. Không có confirm thì 503. Không đệm hay thử lại publish trong RAM.
- Không xóa job khi publish lỗi: khoảng hở 1 phải nhìn thấy được trong DB (F6).
- Ở F8, LLM được gọi 2 lần là kết quả ĐÚNG mong đợi (khoảng hở 3). Không "sửa" nó.
- Không thêm nhánh `if (test)` vào logic nghiệp vụ. Lỗi giả nằm ở `services/mock-llm`, marker nằm ở `services/worker/markers.js`.
- Không bọc `try/catch` quanh marker: process phải bị kill từ ngoài.
- Thời gian trong DB dùng `clock_timestamp()`, không dùng `now()`.
- Transaction chạy trên một client từ `pool.connect()` (hàm `tx` trong `shared/db.js`).

## Cách kiểm tra sau mỗi thay đổi

```bash
npm run up
npm run evidence:all
```

Cả 11 ca trong `evidence/SUMMARY.md` phải ĐẠT.
