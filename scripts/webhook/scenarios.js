export const scenarios = [
  { id: 'H0', title: 'Hoàn tất J42', fault: 'Không tạo lỗi.', expected: 'DONE → DELIVERED → PROCESSED; V7 version 1, applied_count = 1.' },
  { id: 'F1', title: 'Sender sập trước khi ghi Outbox', fault: 'Kill sau UPDATE job, trước INSERT Outbox.', expected: 'Rollback: J42 READY, chưa có E42; gọi lại rồi hoàn tất một lần.' },
  { id: 'F2', title: 'Sender sập sau commit', fault: 'Kill sau commit, trước response cho client.', expected: 'J42 DONE và E42 còn bền vững; gọi lại nhận cùng event ID.' },
  { id: 'F3', title: 'Relay sập sau khi nhận 202', fault: 'Kill sau HTTP 2xx, trước khi ghi DELIVERED.', expected: 'STARTED → UNKNOWN; gửi lại E42, nhận bản sao; applied_count cuối = 1.' },
  { id: 'F4', title: 'Mất response sau commit Inbox', fault: 'Receiver đóng kết nối sau commit Inbox.', expected: 'Relay retry; chỉ một Inbox và một lần áp dụng.' },
  { id: 'F5', title: 'Từ chối webhook không hợp lệ', fault: 'Sửa payload, sai chữ ký, timestamp lệch và sai schema.', expected: '401 hoặc 400 tương ứng; không có Inbox hay projection.' },
  { id: 'F6', title: 'Năm bản sao đến đồng thời', fault: '5 bản sao cùng ID/body; thêm một body khác có chữ ký hợp lệ.', expected: '5 × 202, chỉ một Inbox; body xung đột trả 409.' },
  { id: 'F7', title: 'Worker sập trước commit', fault: 'Kill sau ghi projection, trước COMMIT.', expected: 'Rollback projection, Inbox vẫn RECEIVED; restart áp dụng một lần.' },
  { id: 'F8', title: 'Hết bốn lần retry rồi replay', fault: 'Receiver endpoint trả 503 trước lưu Inbox, đủ 4 lần.', expected: '4 attempts → DEAD; replay vòng 2 giữ ID/body rồi thành công.' },
  { id: 'F9', title: 'Version mới đến trước', fault: 'Giao E43 version 2 trước E42 version 1.', expected: 'Hai event PROCESSED; giữ version 2, applied_count = 1.' },
  { id: 'F10', title: 'Nhận webhook khi worker tắt', fault: 'Dừng worker trong lúc hoàn tất J42.', expected: 'DELIVERED nhưng Inbox RECEIVED; bật worker mới PROCESSED.' },
];
