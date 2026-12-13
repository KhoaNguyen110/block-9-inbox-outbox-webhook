# Tổng hợp bằng chứng 11 tình huống

Chạy lúc 2026-11-19T04:01:32.705Z, mất 158 s.

| Ca | Tình huống | Loại | Kết quả | Phép kiểm | Thời điểm | Chi tiết |
|---|---|---|---|---|---|---|
| B0 | Bản đồng bộ để so sánh | Đo | ✅ ĐẠT | 3/3 | 2026-11-19T04:00:04.284Z | [B0/latest.md](B0/latest.md) |
| H0 | Chạy bình thường | Test tự động | ✅ ĐẠT | 8/8 | 2026-11-19T03:59:42.429Z | [H0/latest.md](H0/latest.md) |
| H1 | 20 job, hai worker | Demo | ❌ CHƯA ĐẠT | 7/8 | 2026-11-19T04:00:19.349Z | [H1/latest.md](H1/latest.md) |
| F1 | Tắt worker tại before_llm_call | Demo, tắt process thật | ✅ ĐẠT | 11/11 | 2026-11-19T04:00:34.540Z | [F1/latest.md](F1/latest.md) |
| F2 | LLM trả 429 hai lần đầu | Test tự động | ✅ ĐẠT | 9/9 | 2026-11-19T03:59:03.650Z | [F2/latest.md](F2/latest.md) |
| F3 | Video V9 không có âm thanh | Test tự động | ✅ ĐẠT | 12/12 | 2026-11-19T03:59:08.860Z | [F3/latest.md](F3/latest.md) |
| F4 | LLM trả 503 kéo dài, rồi replay | Test tự động | ✅ ĐẠT | 14/14 | 2026-11-19T03:59:28.593Z | [F4/latest.md](F4/latest.md) |
| F5 | Tắt worker tại after_commit_before_ack | Demo, tắt process thật | ✅ ĐẠT | 11/11 | 2026-11-19T04:00:50.581Z | [F5/latest.md](F5/latest.md) |
| F6 | Broker dừng rồi chạy lại | Demo | ✅ ĐẠT | 15/15 | 2026-11-19T04:01:32.674Z | [F6/latest.md](F6/latest.md) |
| F7 | Hai yêu cầu tóm tắt lại video V7 | Test tự động | ✅ ĐẠT | 8/8 | 2026-11-19T03:59:36.854Z | [F7/latest.md](F7/latest.md) |
| F8 | Tắt worker tại after_llm_before_commit | Demo, tắt process thật | ✅ ĐẠT | 10/10 | 2026-11-19T04:01:06.534Z | [F8/latest.md](F8/latest.md) |
