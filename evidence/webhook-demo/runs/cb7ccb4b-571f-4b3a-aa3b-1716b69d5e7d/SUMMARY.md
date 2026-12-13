# Webhook: H0 và F1–F10

Mỗi ca reset fixture riêng. Snapshot hai DB độc lập; không có distributed transaction.

| Ca | Tình huống | Expected/observed | Kết quả | Bằng chứng |
|---|---|---|---|---|
| F6 | 5 bản sao đồng thời; cùng ID khác body | 7/7 | ĐẠT | [F6.md](F6.md) |
