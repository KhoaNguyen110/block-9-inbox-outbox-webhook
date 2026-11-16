# Tổng hợp bằng chứng 11 tình huống

Chạy lúc 2026-11-16T15:07:54.056Z, mất 189 s.

| Ca | Tình huống | Loại | Kết quả | Phép kiểm | Thời điểm | Chi tiết |
|---|---|---|---|---|---|---|
| B0 | Bản đồng bộ để so sánh | Đo | ✅ ĐẠT | 3/3 | 2026-11-16T15:06:04.923Z | [B0/latest.md](B0/latest.md) |
| H0 | Chạy bình thường | Test tự động | ✅ ĐẠT | 8/8 | 2026-11-16T15:05:41.551Z | [H0/latest.md](H0/latest.md) |
| H1 | 20 job, hai worker | Demo | ✅ ĐẠT | 8/8 | 2026-11-16T15:06:21.908Z | [H1/latest.md](H1/latest.md) |
| F1 | Tắt worker tại before_llm_call | Demo, tắt process thật | ✅ ĐẠT | 11/11 | 2026-11-16T15:06:41.769Z | [F1/latest.md](F1/latest.md) |
| F2 | LLM trả 429 hai lần đầu | Test tự động | ✅ ĐẠT | 9/9 | 2026-11-16T15:04:55.491Z | [F2/latest.md](F2/latest.md) |
| F3 | Video V9 không có âm thanh | Test tự động | ✅ ĐẠT | 12/12 | 2026-11-16T15:05:01.991Z | [F3/latest.md](F3/latest.md) |
| F4 | LLM trả 503 kéo dài, rồi replay | Test tự động | ✅ ĐẠT | 14/14 | 2026-11-16T15:05:24.231Z | [F4/latest.md](F4/latest.md) |
| F5 | Tắt worker tại after_commit_before_ack | Demo, tắt process thật | ✅ ĐẠT | 11/11 | 2026-11-16T15:07:02.975Z | [F5/latest.md](F5/latest.md) |
| F6 | Broker dừng rồi chạy lại | Demo | ✅ ĐẠT | 15/15 | 2026-11-16T15:07:54.023Z | [F6/latest.md](F6/latest.md) |
| F7 | Hai yêu cầu tóm tắt lại video V7 | Test tự động | ✅ ĐẠT | 8/8 | 2026-11-16T15:05:34.300Z | [F7/latest.md](F7/latest.md) |
| F8 | Tắt worker tại after_llm_before_commit | Demo, tắt process thật | ✅ ĐẠT | 10/10 | 2026-11-16T15:07:24.936Z | [F8/latest.md](F8/latest.md) |
