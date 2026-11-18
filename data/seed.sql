-- Dữ liệu mẫu: 9 video đã được người dùng tải lên từ trước.
-- V7 dùng cho F7 (hai yêu cầu tóm tắt lại), V9 không có âm thanh (F3).
INSERT INTO videos (id, title, has_audio, transcript) VALUES
  ('V1', 'Giới thiệu message broker',        true,  'Bài giảng giới thiệu message broker, hàng đợi, publisher và consumer, cùng lý do tách xử lý nặng ra khỏi request HTTP.'),
  ('V2', 'Ack và giao lại message',          true,  'Video giải thích ack, auto-ack, vì sao ack sau khi commit và cách worker tránh làm một việc hai lần.'),
  ('V3', 'Retry có khoảng chờ',              true,  'Nội dung về lỗi tạm thời, lỗi vĩnh viễn, thử lại sau 1, 3, 9 giây và giới hạn số lần thử.'),
  ('V4', 'Dead letter queue',                true,  'Hướng dẫn dùng dead letter queue để giữ message không xử lý được và replay sau khi sửa nguyên nhân.'),
  ('V5', 'Competing consumers',              true,  'Nhiều worker cùng đọc một queue, mỗi message chỉ giao cho một worker, ý nghĩa của prefetch.'),
  ('V6', 'Thứ tự xử lý',                     true,  'Thứ tự giao khác thứ tự commit; giữ thứ tự bằng key hoặc kiểm tra version khi ghi.'),
  ('V7', 'Buổi seminar kiến trúc hệ thống',  true,  'Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đúng bằng dữ liệu.'),
  ('V8', 'Tổng kết block 8',                 true,  'Tổng kết tám quy tắc và ba khoảng hở còn lại của bài message broker.'),
  ('V9', 'Video quay màn hình không tiếng',  false, '');
