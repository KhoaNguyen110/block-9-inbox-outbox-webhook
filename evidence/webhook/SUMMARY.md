# Webhook: H0 và F1–F10

Mỗi ca reset fixture riêng. Snapshot hai DB độc lập; không có distributed transaction.

| Ca | Tình huống | Expected/observed | Kết quả | Bằng chứng |
|---|---|---|---|---|
| H0 | Hoàn tất J42, không fault | 9/9 | ĐẠT | [H0.md](H0.md) |
| F1 | Kill sender trước INSERT outbox | 8/8 | ĐẠT | [F1.md](F1.md) |
| F2 | Kill sender sau commit, trước response | 7/7 | ĐẠT | [F2.md](F2.md) |
| F3 | Kill relay sau 2xx, trước DELIVERED | 8/8 | ĐẠT | [F3.md](F3.md) |
| F4 | Receiver đóng kết nối sau commit inbox | 7/7 | ĐẠT | [F4.md](F4.md) |
| F5 | Payload sửa, chữ ký sai, timestamp lệch và sai schema | 21/21 | ĐẠT | [F5.md](F5.md) |
| F6 | 5 bản sao đồng thời; cùng ID khác body | 7/7 | ĐẠT | [F6.md](F6.md) |
| F7 | Kill worker trước commit projection | 8/8 | ĐẠT | [F7.md](F7.md) |
| F8 | 503 cả 4 lần, rồi replay | 16/16 | ĐẠT | [F8.md](F8.md) |
| F9 | E43 version 2 đến trước E42 version 1 | 3/3 | ĐẠT | [F9.md](F9.md) |
| F10 | Worker tắt, hoàn tất J42 | 7/7 | ĐẠT | [F10.md](F10.md) |
