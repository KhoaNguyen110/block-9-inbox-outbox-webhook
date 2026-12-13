# Webhook: H0 và F1–F10

Mỗi ca reset fixture riêng. Snapshot hai DB độc lập; không có distributed transaction.

| Ca | Tình huống | Expected/observed | Kết quả | Bằng chứng |
|---|---|---|---|---|
| F10 | Worker tắt, hoàn tất J42 | 7/7 | ĐẠT | [F10.md](F10.md) |
