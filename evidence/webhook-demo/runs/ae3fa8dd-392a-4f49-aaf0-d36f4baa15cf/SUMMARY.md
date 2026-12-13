# Webhook: H0 và F1–F10

Mỗi ca reset fixture riêng. Snapshot hai DB độc lập; không có distributed transaction.

| Ca | Tình huống | Expected/observed | Kết quả | Bằng chứng |
|---|---|---|---|---|
| F4 | Receiver đóng kết nối sau commit inbox | 7/7 | ĐẠT | [F4.md](F4.md) |
