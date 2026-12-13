# Webhook: H0 và F1–F10

Mỗi ca reset fixture riêng. Snapshot hai DB độc lập; không có distributed transaction.

| Ca | Tình huống | Expected/observed | Kết quả | Bằng chứng |
|---|---|---|---|---|
| F3 | Kill relay sau 2xx, trước DELIVERED | 10/10 | ĐẠT | [F3.md](F3.md) |
