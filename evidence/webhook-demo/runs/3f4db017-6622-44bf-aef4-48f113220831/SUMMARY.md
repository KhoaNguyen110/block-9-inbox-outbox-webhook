# Webhook: H0 và F1–F10

Mỗi ca reset fixture riêng. Snapshot hai DB độc lập; không có distributed transaction.

| Ca | Tình huống | Expected/observed | Kết quả | Bằng chứng |
|---|---|---|---|---|
| F8 | 503 cả 4 lần, rồi replay | 16/16 | ĐẠT | [F8.md](F8.md) |
