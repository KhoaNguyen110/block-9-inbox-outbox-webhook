# H1: 20 job, hai worker

- Loại: Demo
- Bắt đầu: 2026-11-19T04:00:04.482Z
- Kết thúc: 2026-11-19T04:00:19.349Z
- Kết quả: **CHƯA ĐẠT** (7/8 phép kiểm)
- Kết quả mong đợi (theo đề): 20 job DONE, 20 bản tóm tắt. Bảng attempts cho thấy cả hai worker đều có xử lý; không job nào có hai lần SUCCEEDED; LLM được gọi 20 lần.

## Các bước

- `04:00:04.483` Bước 1: Chuẩn bị: dữ liệu mới, 2 worker, prefetch = 1, mock-llm trả lời sau 1000 ms
- `04:00:07.628` Bước 2: Gửi 20 yêu cầu liên tiếp (video V1 … V8 lặp lại)
- `04:00:08.870` Bước 3: Chờ cả 20 job DONE
- `04:00:17.886` Bước 4: Snapshot cuối cùng và kiểm tra
- `04:00:19.339` Bước 5: Trả độ trễ mock-llm về mặc định

## Số đo

| chỉ số | giá trị |
| --- | --- |
| accept_ms_avg | 9.6 |
| accept_all_ms | 194 |
| running_queue | {"ready":16,"unacked":2,"consumers":2} |
| total_ms | 10154 |
| single_worker_estimate_ms | 20000 |
| jobs_per_worker | {"W2":10,"W1":10} |

## Phép kiểm

|  | phép kiểm | thực tế | mong đợi |
| --- | --- | --- | --- |
| ✅ | Lúc đang chạy: số message unacked không vượt quá 2 (2 worker × prefetch 1) | true | true |
| ✅ | 20 job DONE | 20 | 20 |
| ✅ | 20 bản tóm tắt | 20 | 20 |
| ✅ | Cả hai worker đều có xử lý | ["W1","W2"] | ["W1","W2"] |
| ✅ | Không job nào có hai lần SUCCEEDED | true | true |
| ❌ | LLM được gọi 20 lần | 21 | 20 |
| ✅ | Mọi queue trống | true | true |
| ✅ | Hai worker chạy song song: tổng thời gian dưới 70% thời gian một worker | true | true |

## Snapshot: đang chạy (04:00:08.869)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | QUEUED |  | e157efb7… | 04:00:07.633 |  |
| 2 | V2 | 1 | QUEUED |  | 8316b4fb… | 04:00:07.645 |  |
| 3 | V3 | 1 | QUEUED |  | 63b664e0… | 04:00:07.655 |  |
| 4 | V4 | 1 | QUEUED |  | 52d0d1d2… | 04:00:07.667 |  |
| 5 | V5 | 1 | QUEUED |  | bf19ad5c… | 04:00:07.680 |  |
| 6 | V6 | 1 | QUEUED |  | 1d831096… | 04:00:07.691 |  |
| 7 | V7 | 1 | QUEUED |  | 70bd436e… | 04:00:07.699 |  |
| 8 | V8 | 1 | QUEUED |  | 84001270… | 04:00:07.708 |  |
| 9 | V1 | 2 | QUEUED |  | cf6bc087… | 04:00:07.715 |  |
| 10 | V2 | 2 | QUEUED |  | d615e695… | 04:00:07.722 |  |
| 11 | V3 | 2 | QUEUED |  | adc7b8d9… | 04:00:07.732 |  |
| 12 | V4 | 2 | QUEUED |  | eb4465fa… | 04:00:07.741 |  |
| 13 | V5 | 2 | QUEUED |  | f2bbb9e5… | 04:00:07.748 |  |
| 14 | V6 | 2 | QUEUED |  | 4488bec0… | 04:00:07.755 |  |
| 15 | V7 | 2 | QUEUED |  | f189e8cd… | 04:00:07.764 |  |
| 16 | V8 | 2 | QUEUED |  | 15bdadd2… | 04:00:07.773 |  |
| 17 | V1 | 3 | QUEUED |  | 2da085e4… | 04:00:07.780 |  |
| 18 | V2 | 3 | QUEUED |  | ff92da6d… | 04:00:07.793 |  |
| 19 | V3 | 3 | QUEUED |  | f9ef271c… | 04:00:07.805 |  |
| 20 | V4 | 3 | QUEUED |  | c7c9896b… | 04:00:07.816 |  |

**summaries**: 0 bản

_(trống)_

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W2 |  | 04:00:07.638 |  | (đang chạy) |  |
| 2 | 1 | W1 |  | 04:00:07.649 |  | (đang chạy) |  |

**videos (bản hiện tại)**

| video | last_version | current_version | current_job_id |
| --- | --- | --- | --- |
| V1 | 3 | 0 |  |
| V2 | 3 | 0 |  |
| V3 | 3 | 0 |  |
| V4 | 3 | 0 |  |
| V5 | 2 | 0 |  |
| V6 | 2 | 0 |  |
| V7 | 2 | 0 |  |
| V8 | 2 | 0 |  |

**queue (RabbitMQ)**

| queue | ready | unacked | consumers |
| --- | --- | --- | --- |
| summaries | 16 | 2 | 2 |
| summaries.retry.1s | 0 | 0 | 0 |
| summaries.retry.3s | 0 | 0 | 0 |
| summaries.retry.9s | 0 | 0 | 0 |
| summaries.dlq | 0 | 0 | 0 |

**mock-llm**: tổng 4 lời gọi; theo job: {"1":1,"2":1,"3":1,"4":1}

## Snapshot: cuối cùng (04:00:19.335)

**jobs**

| id | video | version | status | lỗi | message_id | created | done |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 | 1 | DONE |  | e157efb7… | 04:00:07.633 | 04:00:08.645 |
| 2 | V2 | 1 | DONE |  | 8316b4fb… | 04:00:07.645 | 04:00:08.657 |
| 3 | V3 | 1 | DONE |  | 63b664e0… | 04:00:07.655 | 04:00:09.660 |
| 4 | V4 | 1 | DONE |  | 52d0d1d2… | 04:00:07.667 | 04:00:09.673 |
| 5 | V5 | 1 | DONE |  | bf19ad5c… | 04:00:07.680 | 04:00:10.681 |
| 6 | V6 | 1 | DONE |  | 1d831096… | 04:00:07.691 | 04:00:10.693 |
| 7 | V7 | 1 | DONE |  | 70bd436e… | 04:00:07.699 | 04:00:11.697 |
| 8 | V8 | 1 | DONE |  | 84001270… | 04:00:07.708 | 04:00:11.707 |
| 9 | V1 | 2 | DONE |  | cf6bc087… | 04:00:07.715 | 04:00:12.711 |
| 10 | V2 | 2 | DONE |  | d615e695… | 04:00:07.722 | 04:00:12.716 |
| 11 | V3 | 2 | DONE |  | adc7b8d9… | 04:00:07.732 | 04:00:13.721 |
| 12 | V4 | 2 | DONE |  | eb4465fa… | 04:00:07.741 | 04:00:13.725 |
| 13 | V5 | 2 | DONE |  | f2bbb9e5… | 04:00:07.748 | 04:00:14.733 |
| 14 | V6 | 2 | DONE |  | 4488bec0… | 04:00:07.755 | 04:00:14.736 |
| 15 | V7 | 2 | DONE |  | f189e8cd… | 04:00:07.764 | 04:00:15.745 |
| 16 | V8 | 2 | DONE |  | 15bdadd2… | 04:00:07.773 | 04:00:15.746 |
| 17 | V1 | 3 | DONE |  | 2da085e4… | 04:00:07.780 | 04:00:16.760 |
| 18 | V2 | 3 | DONE |  | ff92da6d… | 04:00:07.793 | 04:00:16.761 |
| 19 | V3 | 3 | DONE |  | f9ef271c… | 04:00:07.805 | 04:00:17.786 |
| 20 | V4 | 3 | DONE |  | c7c9896b… | 04:00:07.816 | 04:00:17.787 |
| 21 | LINK_90076408ba0119dd636d8def | 1 | QUEUED |  | 7021000d… | 04:00:15.747 |  |

**summaries**: 20 bản

| job_id | video | version | nội dung (cắt ngắn) |
| --- | --- | --- | --- |
| 1 | V1 | 1 | [mock-llm] Tóm tắt V1 (version 1): Bài giảng giới thiệu message broker |
| 2 | V2 | 1 | [mock-llm] Tóm tắt V2 (version 1): Video giải thích ack, auto-ack, vì  |
| 3 | V3 | 1 | [mock-llm] Tóm tắt V3 (version 1): Nội dung về lỗi tạm thời, lỗi vĩnh  |
| 4 | V4 | 1 | [mock-llm] Tóm tắt V4 (version 1): Hướng dẫn dùng dead letter queue để |
| 5 | V5 | 1 | [mock-llm] Tóm tắt V5 (version 1): Nhiều worker cùng đọc một queue, mỗ |
| 6 | V6 | 1 | [mock-llm] Tóm tắt V6 (version 1): Thứ tự giao khác thứ tự commit; giữ |
| 7 | V7 | 1 | [mock-llm] Tóm tắt V7 (version 1): Seminar về kiến trúc hướng sự kiện, |
| 8 | V8 | 1 | [mock-llm] Tóm tắt V8 (version 1): Tổng kết tám quy tắc và ba khoảng h |
| 9 | V1 | 2 | [mock-llm] Tóm tắt V1 (version 2): Bài giảng giới thiệu message broker |
| 10 | V2 | 2 | [mock-llm] Tóm tắt V2 (version 2): Video giải thích ack, auto-ack, vì  |
| 11 | V3 | 2 | [mock-llm] Tóm tắt V3 (version 2): Nội dung về lỗi tạm thời, lỗi vĩnh  |
| 12 | V4 | 2 | [mock-llm] Tóm tắt V4 (version 2): Hướng dẫn dùng dead letter queue để |
| 13 | V5 | 2 | [mock-llm] Tóm tắt V5 (version 2): Nhiều worker cùng đọc một queue, mỗ |
| 14 | V6 | 2 | [mock-llm] Tóm tắt V6 (version 2): Thứ tự giao khác thứ tự commit; giữ |
| 15 | V7 | 2 | [mock-llm] Tóm tắt V7 (version 2): Seminar về kiến trúc hướng sự kiện, |
| 16 | V8 | 2 | [mock-llm] Tóm tắt V8 (version 2): Tổng kết tám quy tắc và ba khoảng h |
| 17 | V1 | 3 | [mock-llm] Tóm tắt V1 (version 3): Bài giảng giới thiệu message broker |
| 18 | V2 | 3 | [mock-llm] Tóm tắt V2 (version 3): Video giải thích ack, auto-ack, vì  |
| 19 | V3 | 3 | [mock-llm] Tóm tắt V3 (version 3): Nội dung về lỗi tạm thời, lỗi vĩnh  |
| 20 | V4 | 3 | [mock-llm] Tóm tắt V4 (version 3): Hướng dẫn dùng dead letter queue để |

**processing_attempts**

| job | lần | worker | giao lại | bắt đầu | kết thúc | kết quả | mã lỗi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | W2 |  | 04:00:07.638 | 04:00:08.646 | SUCCEEDED |  |
| 2 | 1 | W1 |  | 04:00:07.649 | 04:00:08.659 | SUCCEEDED |  |
| 3 | 1 | W2 |  | 04:00:08.652 | 04:00:09.663 | SUCCEEDED |  |
| 4 | 1 | W1 |  | 04:00:08.663 | 04:00:09.676 | SUCCEEDED |  |
| 5 | 1 | W2 |  | 04:00:09.672 | 04:00:10.683 | SUCCEEDED |  |
| 6 | 1 | W1 |  | 04:00:09.683 | 04:00:10.695 | SUCCEEDED |  |
| 7 | 1 | W2 |  | 04:00:10.687 | 04:00:11.699 | SUCCEEDED |  |
| 8 | 1 | W1 |  | 04:00:10.700 | 04:00:11.708 | SUCCEEDED |  |
| 9 | 1 | W2 |  | 04:00:11.703 | 04:00:12.713 | SUCCEEDED |  |
| 10 | 1 | W1 |  | 04:00:11.711 | 04:00:12.717 | SUCCEEDED |  |
| 11 | 1 | W2 |  | 04:00:12.716 | 04:00:13.723 | SUCCEEDED |  |
| 12 | 1 | W1 |  | 04:00:12.720 | 04:00:13.728 | SUCCEEDED |  |
| 13 | 1 | W2 |  | 04:00:13.727 | 04:00:14.735 | SUCCEEDED |  |
| 14 | 1 | W1 |  | 04:00:13.731 | 04:00:14.737 | SUCCEEDED |  |
| 15 | 1 | W2 |  | 04:00:14.739 | 04:00:15.747 | SUCCEEDED |  |
| 16 | 1 | W1 |  | 04:00:14.741 | 04:00:15.747 | SUCCEEDED |  |
| 17 | 1 | W2 |  | 04:00:15.750 | 04:00:16.764 | SUCCEEDED |  |
| 18 | 1 | W1 |  | 04:00:15.753 | 04:00:16.765 | SUCCEEDED |  |
| 19 | 1 | W2 |  | 04:00:16.773 | 04:00:17.789 | SUCCEEDED |  |
| 20 | 1 | W1 |  | 04:00:16.774 | 04:00:17.790 | SUCCEEDED |  |
| 21 | 1 | W2 |  | 04:00:17.796 |  | (đang chạy) |  |

**videos (bản hiện tại)**

| video | last_version | current_version | current_job_id |
| --- | --- | --- | --- |
| LINK_90076408ba0119dd636d8def | 1 | 0 |  |
| V1 | 3 | 3 | 17 |
| V2 | 3 | 3 | 18 |
| V3 | 3 | 3 | 19 |
| V4 | 3 | 3 | 20 |
| V5 | 2 | 2 | 13 |
| V6 | 2 | 2 | 14 |
| V7 | 2 | 2 | 15 |
| V8 | 2 | 2 | 16 |

**queue (RabbitMQ)**

| queue | ready | unacked | consumers |
| --- | --- | --- | --- |
| summaries | 0 | 0 | 2 |
| summaries.retry.1s | 0 | 0 | 0 |
| summaries.retry.3s | 0 | 0 | 0 |
| summaries.retry.9s | 0 | 0 | 0 |
| summaries.dlq | 0 | 0 | 0 |

**mock-llm**: tổng 21 lời gọi; theo job: {"1":1,"2":1,"3":1,"4":1,"5":1,"6":1,"7":1,"8":1,"9":1,"10":1,"11":1,"12":1,"13":1,"14":1,"15":1,"16":1,"17":1,"18":1,"19":1,"20":1,"21":1}
