# Bảng cấu hình

Giá trị đặt trong `docker-compose.yml` (biến môi trường) và `rabbitmq/90-block8.conf`, đọc ở `shared/config.js`.

| Tham số | Giá trị | Lý do |
|---|---|---|
| `PREFETCH` | **1** | Việc dài và tốn tiền: chia đều cho 2 worker (H1 chia đúng 10/10), khi worker sập chỉ 1 message bị giao lại |
| `RETRY_DELAYS_MS` | 1000, 3000, 9000 | Policy của đề; khoảng chờ tăng dần cho dịch vụ quá tải hồi phục |
| `MAX_ATTEMPTS` | 4, tính từ lần replay gần nhất | Quy tắc 5; tính cả lần CRASHED để message làm worker sập cũng bị dừng |
| `CONFIRM_TIMEOUT_MS` | 5000 | Đủ lâu cho broker ghi đĩa, đủ ngắn để client không chờ lâu khi broker có vấn đề |
| `LLM_TIMEOUT_MS` | 10000 | Lâu hơn hẳn độ trễ giả lập dài nhất (3 s ở F7) |
| `LATENCY_MS` (mock-llm) | 300 mặc định; 1000 ở H1; 2000 ở B0 | Test chạy nhanh; H1 và B0 cần thấy rõ chênh lệch thời gian |
| Nhịp tim worker / ngưỡng chết | 5 s / 15 s | Health của worker |
| Kết nối lại broker | 1 s, 2 s, 4 s…, tối đa 10 s | Tự nối lại sau khi broker khởi động lại (F6) |
| Queue durable / message persistent | có / có | Quy tắc 1 |
| Kiểu queue | classic | Chạy 1 node; quorum queue có delivery limit riêng, chồng lên bộ đếm của nhóm |
| `collect_statistics_interval` | 1000 ms | Giao diện quản trị cập nhật nhanh hơn khi demo |
| Cổng | chỉ `127.0.0.1` | Ràng buộc "chỉ mở cổng loopback" |

## Topology

| Queue | Tham số | Ai đọc |
|---|---|---|
| `summaries` | durable | W1, W2 |
| `summaries.retry.1s` | durable, `x-message-ttl=1000`, DLX `""` → `summaries` | không ai |
| `summaries.retry.3s` | durable, `x-message-ttl=3000`, DLX `""` → `summaries` | không ai |
| `summaries.retry.9s` | durable, `x-message-ttl=9000`, DLX `""` → `summaries` | không ai |
| `summaries.dlq` | durable | endpoint replay |

Ba queue retry cùng đóng vai `summaries.retry` của đề. Tách ba queue có TTL cố định vì RabbitMQ chỉ loại message hết hạn khi nó ở đầu queue: dùng chung một queue với TTL riêng từng message thì message chờ 9 s đứng đầu sẽ chặn message chờ 1 s phía sau.
