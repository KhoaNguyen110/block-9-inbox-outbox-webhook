# Dữ liệu

## Dữ liệu ban đầu: `seed.sql`

9 video người dùng đã tải lên từ trước, nạp vào bảng `videos`:

| Video | Tiêu đề | Có âm thanh | Dùng cho |
| --- | --- | --- | --- |
| V1 | Giới thiệu message broker | có | H0, F1, F2, F4, F5, F8, B0 |
| V2 | Ack và giao lại message | có | B0, H1, F6 |
| V3 | Retry có khoảng chờ | có | B0, H1, F6 |
| V4 | Dead letter queue | có | B0, H1, F6 |
| V5 | Competing consumers | có | B0, H1, F6 |
| V6 | Thứ tự xử lý | có | H1, F6 (yêu cầu thứ 6 khi broker dừng) |
| V7 | Buổi seminar kiến trúc hệ thống | có | F7 (hai yêu cầu tóm tắt lại), H1 |
| V8 | Tổng kết block 8 | có | H1 |
| **V9** | Video quay màn hình không tiếng | **không** | **F3** (lỗi vĩnh viễn `NO_AUDIO`) |

- Bước "tách âm thanh" và "chuyển giọng nói thành văn bản" được giả lập bằng hai cột `has_audio` và `transcript`; bài không chấm xử lý media.
- `last_version`, `current_version`, `current_job_id` bắt đầu từ 0 / NULL; API và worker cập nhật khi chạy.

## Khi nào dữ liệu được nạp

- **Lần đầu chạy** (`npm run up` khi volume còn trống): PostgreSQL tự chạy `db/001_schema.sql` rồi `data/seed.sql` (gắn vào `/docker-entrypoint-initdb.d/`, xem `docker-compose.yml`).
- **Đầu mỗi tình huống** (test và demo): hàm `reset()` trong `tests/helpers/stack.js` chạy `TRUNCATE … RESTART IDENTITY` rồi nạp lại `seed.sql`, nên mọi ca chạy trên dữ liệu mới và `job_id` luôn bắt đầu từ 1.
- **Làm lại từ đầu hoàn toàn:** `npm run clean` rồi `npm run up`.

## Dữ liệu đo được

Kết quả của 11 tình huống nằm ở [`../evidence/`](../evidence/): mỗi ca có `latest.md` (bảng, người đọc) và `latest.json` (đầy đủ, máy đọc); tổng hợp ở `evidence/SUMMARY.md`; kết quả test ở `evidence/test-output.txt`.
