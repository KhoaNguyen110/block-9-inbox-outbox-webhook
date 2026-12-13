# Webhook: H0 và F1–F10

Mỗi ca reset fixture riêng. Snapshot hai DB độc lập; không có distributed transaction.

| Ca | Tình huống | Expected/observed | Kết quả | Bằng chứng |
|---|---|---|---|---|
| F2 | Kill sender sau commit, trước response | 7/7 | ĐẠT | [F2.md](F2.md) |
