# Webhook: H0 và F1–F10

Mỗi ca reset fixture riêng. Snapshot hai DB độc lập; không có distributed transaction.

| Ca | Tình huống | Expected/observed | Kết quả | Bằng chứng |
|---|---|---|---|---|
| F5 | Payload sửa, chữ ký sai, timestamp lệch và sai schema | 21/21 | ĐẠT | [F5.md](F5.md) |
