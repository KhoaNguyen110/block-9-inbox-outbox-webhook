# Tóm tắt video → outbox → webhook → inbox

ĐẠT · 2026-11-19T03:16:08.570Z

Video: V7. Source job: 9. Sender job: J-MQ-50e7a12d-4f80-4e84-a6f8-d68f02af0112. Event: bb75cb70-b4b0-4932-890f-710dc6868e84.

| Phép kiểm | Expected | Observed | Kết quả |
|---|---|---|---|
| Summary API confirms publication with 202 | 202 | 202 | ĐẠT |
| Summary API confirms publication with 202 | 202 | 202 | ĐẠT |
| Summary API confirms publication with 202 | 202 | 202 | ĐẠT |
| Imported sender job preserves source content and version | ["V7",3,"[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…"] | ["V7",3,"[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…"] | ĐẠT |
| Complete sender job returns 200 after commit | 200 | 200 | ĐẠT |
| Outbox PENDING before delivery | "PENDING" | "PENDING" | ĐẠT |
| No inbox for this event before delivery | 0 | 0 | ĐẠT |
| Inbox is RECEIVED after durable HTTP acceptance | "RECEIVED" | "RECEIVED" | ĐẠT |
| Worker has not yet applied the new version | 2 | 2 | ĐẠT |
| Projection exactly matches the source summary and version | [3,"[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…","bb75cb70-b4b0-4932-890f-710dc6868e84"] | [3,"[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…","bb75cb70-b4b0-4932-890f-710dc6868e84"] | ĐẠT |
| Projection applied exactly one additional version | 3 | 3 | ĐẠT |
| Inbox payload preserves source summary | "[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…" | "[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…" | ĐẠT |

Demo dùng adapter nhập kết quả đã commit từ API cũ vào job READY của sender; chưa tự động tích hợp trong transaction của worker RabbitMQ.

```json
{
  "title": "Tóm tắt video rồi giao kết quả qua webhook",
  "started_at": "2026-11-19T03:15:04.902Z",
  "video_id": "V7",
  "source_jobs": [
    {
      "job_id": 7,
      "video_id": "V7",
      "version": 1,
      "message_id": "f750f55e-5f6f-4397-894d-c7e6c3b125e6",
      "correlation_id": "bd255a3f-3bee-4980-a018-cff77cbc648a",
      "status": "DONE",
      "last_error_type": null,
      "created_at": "2026-11-19T03:15:05.024Z",
      "done_at": "2026-11-19T03:15:05.345Z",
      "summary": "[mock-llm] Tóm tắt V7 (version 1): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…"
    },
    {
      "job_id": 8,
      "video_id": "V7",
      "version": 2,
      "message_id": "aa80bb94-6d72-458d-82c9-391174cbaf66",
      "correlation_id": "d61dd8a0-02f9-4567-a628-59aab1f39783",
      "status": "DONE",
      "last_error_type": null,
      "created_at": "2026-11-19T03:15:05.375Z",
      "done_at": "2026-11-19T03:15:05.698Z",
      "summary": "[mock-llm] Tóm tắt V7 (version 2): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…"
    },
    {
      "job_id": 9,
      "video_id": "V7",
      "version": 3,
      "message_id": "50e7a12d-4f80-4e84-a6f8-d68f02af0112",
      "correlation_id": "e436548e-bcae-40c4-b7cc-a4289f38971d",
      "status": "DONE",
      "last_error_type": null,
      "created_at": "2026-11-19T03:15:05.727Z",
      "done_at": "2026-11-19T03:15:06.042Z",
      "summary": "[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…"
    }
  ],
  "responses": [
    {
      "at": "2026-11-19T03:15:05.031Z",
      "method": "POST",
      "url": "http://127.0.0.1:3000/summaries",
      "status": 202,
      "body": {
        "job_id": 7,
        "message_id": "f750f55e-5f6f-4397-894d-c7e6c3b125e6",
        "status": "QUEUED",
        "version": 1,
        "correlation_id": "bd255a3f-3bee-4980-a018-cff77cbc648a",
        "status_url": "/summaries/7"
      }
    },
    {
      "at": "2026-11-19T03:15:05.384Z",
      "method": "POST",
      "url": "http://127.0.0.1:3000/summaries",
      "status": 202,
      "body": {
        "job_id": 8,
        "message_id": "aa80bb94-6d72-458d-82c9-391174cbaf66",
        "status": "QUEUED",
        "version": 2,
        "correlation_id": "d61dd8a0-02f9-4567-a628-59aab1f39783",
        "status_url": "/summaries/8"
      }
    },
    {
      "at": "2026-11-19T03:15:05.732Z",
      "method": "POST",
      "url": "http://127.0.0.1:3000/summaries",
      "status": 202,
      "body": {
        "job_id": 9,
        "message_id": "50e7a12d-4f80-4e84-a6f8-d68f02af0112",
        "status": "QUEUED",
        "version": 3,
        "correlation_id": "e436548e-bcae-40c4-b7cc-a4289f38971d",
        "status_url": "/summaries/9"
      }
    },
    {
      "at": "2026-11-19T03:15:06.120Z",
      "method": "POST",
      "url": "http://127.0.0.1:3100/jobs/J-MQ-50e7a12d-4f80-4e84-a6f8-d68f02af0112/complete",
      "status": 200,
      "body": {
        "job_id": "J-MQ-50e7a12d-4f80-4e84-a6f8-d68f02af0112",
        "event_id": "bb75cb70-b4b0-4932-890f-710dc6868e84"
      }
    }
  ],
  "snapshots": [
    {
      "stage": "Before demo",
      "at": "2026-11-19T03:15:05.010Z",
      "sender": {
        "jobs": [
          {
            "job_id": "J42",
            "video_id": "V7",
            "version": 1,
            "summary": "Nội dung tóm tắt giả định của video V7, phiên bản 1.",
            "status": "DONE",
            "completed_at": "2026-11-19T02:59:20.865Z"
          },
          {
            "job_id": "J43",
            "video_id": "V7",
            "version": 2,
            "summary": "Nội dung tóm tắt cập nhật của video V7, phiên bản 2.",
            "status": "DONE",
            "completed_at": "2026-11-19T03:05:52.574Z"
          }
        ],
        "outbox": [
          {
            "event_id": "E42",
            "job_id": "J42",
            "status": "DELIVERED",
            "replay_round": 1,
            "next_attempt_at": "2026-11-19T02:59:20.869Z",
            "created_at": "2026-11-19T02:59:20.869Z",
            "delivered_at": "2026-11-19T02:59:20.956Z",
            "raw_body": "{\"event_id\":\"E42\",\"type\":\"summary.completed\",\"schema_version\":1,\"occurred_at\":\"2026-11-19T02:59:20.867Z\",\"data\":{\"job_id\":\"J42\",\"video_id\":\"V7\",\"version\":1,\"summary\":\"Nội dung tóm tắt giả định của video V7, phiên bản 1.\"}}"
          },
          {
            "event_id": "E43",
            "job_id": "J43",
            "status": "DELIVERED",
            "replay_round": 1,
            "next_attempt_at": "2026-11-19T03:05:52.580Z",
            "created_at": "2026-11-19T03:05:52.580Z",
            "delivered_at": "2026-11-19T03:05:52.763Z",
            "raw_body": "{\"event_id\":\"E43\",\"type\":\"summary.completed\",\"schema_version\":1,\"occurred_at\":\"2026-11-19T03:05:52.577Z\",\"data\":{\"job_id\":\"J43\",\"video_id\":\"V7\",\"version\":2,\"summary\":\"Nội dung tóm tắt cập nhật của video V7, phiên bản 2.\"}}"
          }
        ],
        "attempts": [
          {
            "attempt_id": "09ffb88e-f9fc-4c8c-9c8d-17313553d768",
            "event_id": "E42",
            "replay_round": 1,
            "attempt_no": 1,
            "started_at": "2026-11-19T02:59:20.904Z",
            "finished_at": "2026-11-19T02:59:20.955Z",
            "http_status": 202,
            "request_timestamp": "1795057160",
            "body_sha256": "6c7495aeab6e2b3e5c1c5f78adc8a22cfbec75b35980a75d8b8d78476fca0f4e",
            "outcome": "ACKNOWLEDGED",
            "detail": null
          },
          {
            "attempt_id": "22395459-729f-493f-880c-b3583e5ca0b8",
            "event_id": "E43",
            "replay_round": 1,
            "attempt_no": 1,
            "started_at": "2026-11-19T03:05:52.688Z",
            "finished_at": "2026-11-19T03:05:52.761Z",
            "http_status": 202,
            "request_timestamp": "1795057552",
            "body_sha256": "1e8efae27cf6dfcec21cbfd4d71d69ea26b85954b99a2021b650418204e7211e",
            "outcome": "ACKNOWLEDGED",
            "detail": null
          }
        ],
        "replays": []
      },
      "receiver": {
        "inbox": [
          {
            "source": "summary-sender",
            "event_id": "E42",
            "status": "PROCESSED",
            "received_at": "2026-11-19T02:59:20.943Z",
            "processed_at": "2026-11-19T02:59:21.198Z",
            "body_sha256": "6c7495aeab6e2b3e5c1c5f78adc8a22cfbec75b35980a75d8b8d78476fca0f4e",
            "payload": {
              "data": {
                "job_id": "J42",
                "summary": "Nội dung tóm tắt giả định của video V7, phiên bản 1.",
                "version": 1,
                "video_id": "V7"
              },
              "type": "summary.completed",
              "event_id": "E42",
              "occurred_at": "2026-11-19T02:59:20.867Z",
              "schema_version": 1
            }
          },
          {
            "source": "summary-sender",
            "event_id": "E43",
            "status": "PROCESSED",
            "received_at": "2026-11-19T03:05:52.745Z",
            "processed_at": "2026-11-19T03:05:52.796Z",
            "body_sha256": "1e8efae27cf6dfcec21cbfd4d71d69ea26b85954b99a2021b650418204e7211e",
            "payload": {
              "data": {
                "job_id": "J43",
                "summary": "Nội dung tóm tắt cập nhật của video V7, phiên bản 2.",
                "version": 2,
                "video_id": "V7"
              },
              "type": "summary.completed",
              "event_id": "E43",
              "occurred_at": "2026-11-19T03:05:52.577Z",
              "schema_version": 1
            }
          }
        ],
        "video_summaries": [
          {
            "video_id": "V7",
            "version": 2,
            "summary": "Nội dung tóm tắt cập nhật của video V7, phiên bản 2.",
            "applied_count": 2,
            "source": "summary-sender",
            "event_id": "E43",
            "updated_at": "2026-11-19T03:05:52.794Z"
          }
        ]
      }
    },
    {
      "stage": "Outbox PENDING; relay and worker stopped",
      "at": "2026-11-19T03:15:06.132Z",
      "sender": {
        "jobs": [
          {
            "job_id": "J42",
            "video_id": "V7",
            "version": 1,
            "summary": "Nội dung tóm tắt giả định của video V7, phiên bản 1.",
            "status": "DONE",
            "completed_at": "2026-11-19T02:59:20.865Z"
          },
          {
            "job_id": "J43",
            "video_id": "V7",
            "version": 2,
            "summary": "Nội dung tóm tắt cập nhật của video V7, phiên bản 2.",
            "status": "DONE",
            "completed_at": "2026-11-19T03:05:52.574Z"
          },
          {
            "job_id": "J-MQ-50e7a12d-4f80-4e84-a6f8-d68f02af0112",
            "video_id": "V7",
            "version": 3,
            "summary": "[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…",
            "status": "DONE",
            "completed_at": "2026-11-19T03:15:06.114Z"
          }
        ],
        "outbox": [
          {
            "event_id": "bb75cb70-b4b0-4932-890f-710dc6868e84",
            "job_id": "J-MQ-50e7a12d-4f80-4e84-a6f8-d68f02af0112",
            "status": "PENDING",
            "replay_round": 1,
            "next_attempt_at": "2026-11-19T03:15:06.117Z",
            "created_at": "2026-11-19T03:15:06.117Z",
            "delivered_at": null,
            "raw_body": "{\"event_id\":\"bb75cb70-b4b0-4932-890f-710dc6868e84\",\"type\":\"summary.completed\",\"schema_version\":1,\"occurred_at\":\"2026-11-19T03:15:06.115Z\",\"data\":{\"job_id\":\"J-MQ-50e7a12d-4f80-4e84-a6f8-d68f02af0112\",\"video_id\":\"V7\",\"version\":3,\"summary\":\"[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…\"}}"
          },
          {
            "event_id": "E42",
            "job_id": "J42",
            "status": "DELIVERED",
            "replay_round": 1,
            "next_attempt_at": "2026-11-19T02:59:20.869Z",
            "created_at": "2026-11-19T02:59:20.869Z",
            "delivered_at": "2026-11-19T02:59:20.956Z",
            "raw_body": "{\"event_id\":\"E42\",\"type\":\"summary.completed\",\"schema_version\":1,\"occurred_at\":\"2026-11-19T02:59:20.867Z\",\"data\":{\"job_id\":\"J42\",\"video_id\":\"V7\",\"version\":1,\"summary\":\"Nội dung tóm tắt giả định của video V7, phiên bản 1.\"}}"
          },
          {
            "event_id": "E43",
            "job_id": "J43",
            "status": "DELIVERED",
            "replay_round": 1,
            "next_attempt_at": "2026-11-19T03:05:52.580Z",
            "created_at": "2026-11-19T03:05:52.580Z",
            "delivered_at": "2026-11-19T03:05:52.763Z",
            "raw_body": "{\"event_id\":\"E43\",\"type\":\"summary.completed\",\"schema_version\":1,\"occurred_at\":\"2026-11-19T03:05:52.577Z\",\"data\":{\"job_id\":\"J43\",\"video_id\":\"V7\",\"version\":2,\"summary\":\"Nội dung tóm tắt cập nhật của video V7, phiên bản 2.\"}}"
          }
        ],
        "attempts": [
          {
            "attempt_id": "09ffb88e-f9fc-4c8c-9c8d-17313553d768",
            "event_id": "E42",
            "replay_round": 1,
            "attempt_no": 1,
            "started_at": "2026-11-19T02:59:20.904Z",
            "finished_at": "2026-11-19T02:59:20.955Z",
            "http_status": 202,
            "request_timestamp": "1795057160",
            "body_sha256": "6c7495aeab6e2b3e5c1c5f78adc8a22cfbec75b35980a75d8b8d78476fca0f4e",
            "outcome": "ACKNOWLEDGED",
            "detail": null
          },
          {
            "attempt_id": "22395459-729f-493f-880c-b3583e5ca0b8",
            "event_id": "E43",
            "replay_round": 1,
            "attempt_no": 1,
            "started_at": "2026-11-19T03:05:52.688Z",
            "finished_at": "2026-11-19T03:05:52.761Z",
            "http_status": 202,
            "request_timestamp": "1795057552",
            "body_sha256": "1e8efae27cf6dfcec21cbfd4d71d69ea26b85954b99a2021b650418204e7211e",
            "outcome": "ACKNOWLEDGED",
            "detail": null
          }
        ],
        "replays": []
      },
      "receiver": {
        "inbox": [
          {
            "source": "summary-sender",
            "event_id": "E42",
            "status": "PROCESSED",
            "received_at": "2026-11-19T02:59:20.943Z",
            "processed_at": "2026-11-19T02:59:21.198Z",
            "body_sha256": "6c7495aeab6e2b3e5c1c5f78adc8a22cfbec75b35980a75d8b8d78476fca0f4e",
            "payload": {
              "data": {
                "job_id": "J42",
                "summary": "Nội dung tóm tắt giả định của video V7, phiên bản 1.",
                "version": 1,
                "video_id": "V7"
              },
              "type": "summary.completed",
              "event_id": "E42",
              "occurred_at": "2026-11-19T02:59:20.867Z",
              "schema_version": 1
            }
          },
          {
            "source": "summary-sender",
            "event_id": "E43",
            "status": "PROCESSED",
            "received_at": "2026-11-19T03:05:52.745Z",
            "processed_at": "2026-11-19T03:05:52.796Z",
            "body_sha256": "1e8efae27cf6dfcec21cbfd4d71d69ea26b85954b99a2021b650418204e7211e",
            "payload": {
              "data": {
                "job_id": "J43",
                "summary": "Nội dung tóm tắt cập nhật của video V7, phiên bản 2.",
                "version": 2,
                "video_id": "V7"
              },
              "type": "summary.completed",
              "event_id": "E43",
              "occurred_at": "2026-11-19T03:05:52.577Z",
              "schema_version": 1
            }
          }
        ],
        "video_summaries": [
          {
            "video_id": "V7",
            "version": 2,
            "summary": "Nội dung tóm tắt cập nhật của video V7, phiên bản 2.",
            "applied_count": 2,
            "source": "summary-sender",
            "event_id": "E43",
            "updated_at": "2026-11-19T03:05:52.794Z"
          }
        ]
      }
    },
    {
      "stage": "Outbox DELIVERED; inbox RECEIVED; worker stopped",
      "at": "2026-11-19T03:15:42.150Z",
      "sender": {
        "jobs": [
          {
            "job_id": "J42",
            "video_id": "V7",
            "version": 1,
            "summary": "Nội dung tóm tắt giả định của video V7, phiên bản 1.",
            "status": "DONE",
            "completed_at": "2026-11-19T02:59:20.865Z"
          },
          {
            "job_id": "J43",
            "video_id": "V7",
            "version": 2,
            "summary": "Nội dung tóm tắt cập nhật của video V7, phiên bản 2.",
            "status": "DONE",
            "completed_at": "2026-11-19T03:05:52.574Z"
          },
          {
            "job_id": "J-MQ-50e7a12d-4f80-4e84-a6f8-d68f02af0112",
            "video_id": "V7",
            "version": 3,
            "summary": "[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…",
            "status": "DONE",
            "completed_at": "2026-11-19T03:15:06.114Z"
          }
        ],
        "outbox": [
          {
            "event_id": "bb75cb70-b4b0-4932-890f-710dc6868e84",
            "job_id": "J-MQ-50e7a12d-4f80-4e84-a6f8-d68f02af0112",
            "status": "DELIVERED",
            "replay_round": 1,
            "next_attempt_at": "2026-11-19T03:15:06.117Z",
            "created_at": "2026-11-19T03:15:06.117Z",
            "delivered_at": "2026-11-19T03:15:42.068Z",
            "raw_body": "{\"event_id\":\"bb75cb70-b4b0-4932-890f-710dc6868e84\",\"type\":\"summary.completed\",\"schema_version\":1,\"occurred_at\":\"2026-11-19T03:15:06.115Z\",\"data\":{\"job_id\":\"J-MQ-50e7a12d-4f80-4e84-a6f8-d68f02af0112\",\"video_id\":\"V7\",\"version\":3,\"summary\":\"[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…\"}}"
          },
          {
            "event_id": "E42",
            "job_id": "J42",
            "status": "DELIVERED",
            "replay_round": 1,
            "next_attempt_at": "2026-11-19T02:59:20.869Z",
            "created_at": "2026-11-19T02:59:20.869Z",
            "delivered_at": "2026-11-19T02:59:20.956Z",
            "raw_body": "{\"event_id\":\"E42\",\"type\":\"summary.completed\",\"schema_version\":1,\"occurred_at\":\"2026-11-19T02:59:20.867Z\",\"data\":{\"job_id\":\"J42\",\"video_id\":\"V7\",\"version\":1,\"summary\":\"Nội dung tóm tắt giả định của video V7, phiên bản 1.\"}}"
          },
          {
            "event_id": "E43",
            "job_id": "J43",
            "status": "DELIVERED",
            "replay_round": 1,
            "next_attempt_at": "2026-11-19T03:05:52.580Z",
            "created_at": "2026-11-19T03:05:52.580Z",
            "delivered_at": "2026-11-19T03:05:52.763Z",
            "raw_body": "{\"event_id\":\"E43\",\"type\":\"summary.completed\",\"schema_version\":1,\"occurred_at\":\"2026-11-19T03:05:52.577Z\",\"data\":{\"job_id\":\"J43\",\"video_id\":\"V7\",\"version\":2,\"summary\":\"Nội dung tóm tắt cập nhật của video V7, phiên bản 2.\"}}"
          }
        ],
        "attempts": [
          {
            "attempt_id": "09ffb88e-f9fc-4c8c-9c8d-17313553d768",
            "event_id": "E42",
            "replay_round": 1,
            "attempt_no": 1,
            "started_at": "2026-11-19T02:59:20.904Z",
            "finished_at": "2026-11-19T02:59:20.955Z",
            "http_status": 202,
            "request_timestamp": "1795057160",
            "body_sha256": "6c7495aeab6e2b3e5c1c5f78adc8a22cfbec75b35980a75d8b8d78476fca0f4e",
            "outcome": "ACKNOWLEDGED",
            "detail": null
          },
          {
            "attempt_id": "22395459-729f-493f-880c-b3583e5ca0b8",
            "event_id": "E43",
            "replay_round": 1,
            "attempt_no": 1,
            "started_at": "2026-11-19T03:05:52.688Z",
            "finished_at": "2026-11-19T03:05:52.761Z",
            "http_status": 202,
            "request_timestamp": "1795057552",
            "body_sha256": "1e8efae27cf6dfcec21cbfd4d71d69ea26b85954b99a2021b650418204e7211e",
            "outcome": "ACKNOWLEDGED",
            "detail": null
          },
          {
            "attempt_id": "d1e4f8e8-8a22-475d-9d5a-5b45cbf2480e",
            "event_id": "bb75cb70-b4b0-4932-890f-710dc6868e84",
            "replay_round": 1,
            "attempt_no": 1,
            "started_at": "2026-11-19T03:15:42.006Z",
            "finished_at": "2026-11-19T03:15:42.066Z",
            "http_status": 202,
            "request_timestamp": "1795058142",
            "body_sha256": "6a4ee1f64b036b625c6bf6586fd2b7f4d1f249a350a4879bf5ca599e1b519126",
            "outcome": "ACKNOWLEDGED",
            "detail": null
          }
        ],
        "replays": []
      },
      "receiver": {
        "inbox": [
          {
            "source": "summary-sender",
            "event_id": "bb75cb70-b4b0-4932-890f-710dc6868e84",
            "status": "RECEIVED",
            "received_at": "2026-11-19T03:15:42.052Z",
            "processed_at": null,
            "body_sha256": "6a4ee1f64b036b625c6bf6586fd2b7f4d1f249a350a4879bf5ca599e1b519126",
            "payload": {
              "data": {
                "job_id": "J-MQ-50e7a12d-4f80-4e84-a6f8-d68f02af0112",
                "summary": "[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…",
                "version": 3,
                "video_id": "V7"
              },
              "type": "summary.completed",
              "event_id": "bb75cb70-b4b0-4932-890f-710dc6868e84",
              "occurred_at": "2026-11-19T03:15:06.115Z",
              "schema_version": 1
            }
          },
          {
            "source": "summary-sender",
            "event_id": "E42",
            "status": "PROCESSED",
            "received_at": "2026-11-19T02:59:20.943Z",
            "processed_at": "2026-11-19T02:59:21.198Z",
            "body_sha256": "6c7495aeab6e2b3e5c1c5f78adc8a22cfbec75b35980a75d8b8d78476fca0f4e",
            "payload": {
              "data": {
                "job_id": "J42",
                "summary": "Nội dung tóm tắt giả định của video V7, phiên bản 1.",
                "version": 1,
                "video_id": "V7"
              },
              "type": "summary.completed",
              "event_id": "E42",
              "occurred_at": "2026-11-19T02:59:20.867Z",
              "schema_version": 1
            }
          },
          {
            "source": "summary-sender",
            "event_id": "E43",
            "status": "PROCESSED",
            "received_at": "2026-11-19T03:05:52.745Z",
            "processed_at": "2026-11-19T03:05:52.796Z",
            "body_sha256": "1e8efae27cf6dfcec21cbfd4d71d69ea26b85954b99a2021b650418204e7211e",
            "payload": {
              "data": {
                "job_id": "J43",
                "summary": "Nội dung tóm tắt cập nhật của video V7, phiên bản 2.",
                "version": 2,
                "video_id": "V7"
              },
              "type": "summary.completed",
              "event_id": "E43",
              "occurred_at": "2026-11-19T03:05:52.577Z",
              "schema_version": 1
            }
          }
        ],
        "video_summaries": [
          {
            "video_id": "V7",
            "version": 2,
            "summary": "Nội dung tóm tắt cập nhật của video V7, phiên bản 2.",
            "applied_count": 2,
            "source": "summary-sender",
            "event_id": "E43",
            "updated_at": "2026-11-19T03:05:52.794Z"
          }
        ]
      }
    },
    {
      "stage": "Outbox DELIVERED; inbox PROCESSED; summary matches source",
      "at": "2026-11-19T03:16:08.565Z",
      "sender": {
        "jobs": [
          {
            "job_id": "J42",
            "video_id": "V7",
            "version": 1,
            "summary": "Nội dung tóm tắt giả định của video V7, phiên bản 1.",
            "status": "DONE",
            "completed_at": "2026-11-19T02:59:20.865Z"
          },
          {
            "job_id": "J43",
            "video_id": "V7",
            "version": 2,
            "summary": "Nội dung tóm tắt cập nhật của video V7, phiên bản 2.",
            "status": "DONE",
            "completed_at": "2026-11-19T03:05:52.574Z"
          },
          {
            "job_id": "J-MQ-50e7a12d-4f80-4e84-a6f8-d68f02af0112",
            "video_id": "V7",
            "version": 3,
            "summary": "[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…",
            "status": "DONE",
            "completed_at": "2026-11-19T03:15:06.114Z"
          }
        ],
        "outbox": [
          {
            "event_id": "bb75cb70-b4b0-4932-890f-710dc6868e84",
            "job_id": "J-MQ-50e7a12d-4f80-4e84-a6f8-d68f02af0112",
            "status": "DELIVERED",
            "replay_round": 1,
            "next_attempt_at": "2026-11-19T03:15:06.117Z",
            "created_at": "2026-11-19T03:15:06.117Z",
            "delivered_at": "2026-11-19T03:15:42.068Z",
            "raw_body": "{\"event_id\":\"bb75cb70-b4b0-4932-890f-710dc6868e84\",\"type\":\"summary.completed\",\"schema_version\":1,\"occurred_at\":\"2026-11-19T03:15:06.115Z\",\"data\":{\"job_id\":\"J-MQ-50e7a12d-4f80-4e84-a6f8-d68f02af0112\",\"video_id\":\"V7\",\"version\":3,\"summary\":\"[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…\"}}"
          },
          {
            "event_id": "E42",
            "job_id": "J42",
            "status": "DELIVERED",
            "replay_round": 1,
            "next_attempt_at": "2026-11-19T02:59:20.869Z",
            "created_at": "2026-11-19T02:59:20.869Z",
            "delivered_at": "2026-11-19T02:59:20.956Z",
            "raw_body": "{\"event_id\":\"E42\",\"type\":\"summary.completed\",\"schema_version\":1,\"occurred_at\":\"2026-11-19T02:59:20.867Z\",\"data\":{\"job_id\":\"J42\",\"video_id\":\"V7\",\"version\":1,\"summary\":\"Nội dung tóm tắt giả định của video V7, phiên bản 1.\"}}"
          },
          {
            "event_id": "E43",
            "job_id": "J43",
            "status": "DELIVERED",
            "replay_round": 1,
            "next_attempt_at": "2026-11-19T03:05:52.580Z",
            "created_at": "2026-11-19T03:05:52.580Z",
            "delivered_at": "2026-11-19T03:05:52.763Z",
            "raw_body": "{\"event_id\":\"E43\",\"type\":\"summary.completed\",\"schema_version\":1,\"occurred_at\":\"2026-11-19T03:05:52.577Z\",\"data\":{\"job_id\":\"J43\",\"video_id\":\"V7\",\"version\":2,\"summary\":\"Nội dung tóm tắt cập nhật của video V7, phiên bản 2.\"}}"
          }
        ],
        "attempts": [
          {
            "attempt_id": "09ffb88e-f9fc-4c8c-9c8d-17313553d768",
            "event_id": "E42",
            "replay_round": 1,
            "attempt_no": 1,
            "started_at": "2026-11-19T02:59:20.904Z",
            "finished_at": "2026-11-19T02:59:20.955Z",
            "http_status": 202,
            "request_timestamp": "1795057160",
            "body_sha256": "6c7495aeab6e2b3e5c1c5f78adc8a22cfbec75b35980a75d8b8d78476fca0f4e",
            "outcome": "ACKNOWLEDGED",
            "detail": null
          },
          {
            "attempt_id": "22395459-729f-493f-880c-b3583e5ca0b8",
            "event_id": "E43",
            "replay_round": 1,
            "attempt_no": 1,
            "started_at": "2026-11-19T03:05:52.688Z",
            "finished_at": "2026-11-19T03:05:52.761Z",
            "http_status": 202,
            "request_timestamp": "1795057552",
            "body_sha256": "1e8efae27cf6dfcec21cbfd4d71d69ea26b85954b99a2021b650418204e7211e",
            "outcome": "ACKNOWLEDGED",
            "detail": null
          },
          {
            "attempt_id": "d1e4f8e8-8a22-475d-9d5a-5b45cbf2480e",
            "event_id": "bb75cb70-b4b0-4932-890f-710dc6868e84",
            "replay_round": 1,
            "attempt_no": 1,
            "started_at": "2026-11-19T03:15:42.006Z",
            "finished_at": "2026-11-19T03:15:42.066Z",
            "http_status": 202,
            "request_timestamp": "1795058142",
            "body_sha256": "6a4ee1f64b036b625c6bf6586fd2b7f4d1f249a350a4879bf5ca599e1b519126",
            "outcome": "ACKNOWLEDGED",
            "detail": null
          }
        ],
        "replays": []
      },
      "receiver": {
        "inbox": [
          {
            "source": "summary-sender",
            "event_id": "bb75cb70-b4b0-4932-890f-710dc6868e84",
            "status": "PROCESSED",
            "received_at": "2026-11-19T03:15:42.052Z",
            "processed_at": "2026-11-19T03:16:08.468Z",
            "body_sha256": "6a4ee1f64b036b625c6bf6586fd2b7f4d1f249a350a4879bf5ca599e1b519126",
            "payload": {
              "data": {
                "job_id": "J-MQ-50e7a12d-4f80-4e84-a6f8-d68f02af0112",
                "summary": "[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…",
                "version": 3,
                "video_id": "V7"
              },
              "type": "summary.completed",
              "event_id": "bb75cb70-b4b0-4932-890f-710dc6868e84",
              "occurred_at": "2026-11-19T03:15:06.115Z",
              "schema_version": 1
            }
          },
          {
            "source": "summary-sender",
            "event_id": "E42",
            "status": "PROCESSED",
            "received_at": "2026-11-19T02:59:20.943Z",
            "processed_at": "2026-11-19T02:59:21.198Z",
            "body_sha256": "6c7495aeab6e2b3e5c1c5f78adc8a22cfbec75b35980a75d8b8d78476fca0f4e",
            "payload": {
              "data": {
                "job_id": "J42",
                "summary": "Nội dung tóm tắt giả định của video V7, phiên bản 1.",
                "version": 1,
                "video_id": "V7"
              },
              "type": "summary.completed",
              "event_id": "E42",
              "occurred_at": "2026-11-19T02:59:20.867Z",
              "schema_version": 1
            }
          },
          {
            "source": "summary-sender",
            "event_id": "E43",
            "status": "PROCESSED",
            "received_at": "2026-11-19T03:05:52.745Z",
            "processed_at": "2026-11-19T03:05:52.796Z",
            "body_sha256": "1e8efae27cf6dfcec21cbfd4d71d69ea26b85954b99a2021b650418204e7211e",
            "payload": {
              "data": {
                "job_id": "J43",
                "summary": "Nội dung tóm tắt cập nhật của video V7, phiên bản 2.",
                "version": 2,
                "video_id": "V7"
              },
              "type": "summary.completed",
              "event_id": "E43",
              "occurred_at": "2026-11-19T03:05:52.577Z",
              "schema_version": 1
            }
          }
        ],
        "video_summaries": [
          {
            "video_id": "V7",
            "version": 3,
            "summary": "[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…",
            "applied_count": 3,
            "source": "summary-sender",
            "event_id": "bb75cb70-b4b0-4932-890f-710dc6868e84",
            "updated_at": "2026-11-19T03:16:08.466Z"
          }
        ]
      }
    }
  ],
  "process_events": [
    {
      "action": "stop",
      "role": "relay",
      "pid": 9996,
      "at": "2026-11-19T03:15:06.106Z",
      "command": "npm run webhook:stop -- relay"
    },
    {
      "action": "stop",
      "role": "receiver-worker",
      "pid": 45876,
      "at": "2026-11-19T03:15:06.107Z",
      "command": "npm run webhook:stop -- receiver-worker"
    },
    {
      "action": "start",
      "role": "relay",
      "pid": 28180,
      "at": "2026-11-19T03:15:42.002Z",
      "command": "npm run webhook:start -- relay"
    },
    {
      "action": "start",
      "role": "receiver-worker",
      "pid": 25096,
      "at": "2026-11-19T03:16:08.543Z",
      "command": "npm run webhook:start -- receiver-worker"
    }
  ],
  "checks": [
    {
      "label": "Summary API confirms publication with 202",
      "expected": 202,
      "observed": 202,
      "ok": true
    },
    {
      "label": "Summary API confirms publication with 202",
      "expected": 202,
      "observed": 202,
      "ok": true
    },
    {
      "label": "Summary API confirms publication with 202",
      "expected": 202,
      "observed": 202,
      "ok": true
    },
    {
      "label": "Imported sender job preserves source content and version",
      "expected": [
        "V7",
        3,
        "[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…"
      ],
      "observed": [
        "V7",
        3,
        "[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…"
      ],
      "ok": true
    },
    {
      "label": "Complete sender job returns 200 after commit",
      "expected": 200,
      "observed": 200,
      "ok": true
    },
    {
      "label": "Outbox PENDING before delivery",
      "expected": "PENDING",
      "observed": "PENDING",
      "ok": true
    },
    {
      "label": "No inbox for this event before delivery",
      "expected": 0,
      "observed": 0,
      "ok": true
    },
    {
      "label": "Inbox is RECEIVED after durable HTTP acceptance",
      "expected": "RECEIVED",
      "observed": "RECEIVED",
      "ok": true
    },
    {
      "label": "Worker has not yet applied the new version",
      "expected": 2,
      "observed": 2,
      "ok": true
    },
    {
      "label": "Projection exactly matches the source summary and version",
      "expected": [
        3,
        "[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…",
        "bb75cb70-b4b0-4932-890f-710dc6868e84"
      ],
      "observed": [
        3,
        "[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…",
        "bb75cb70-b4b0-4932-890f-710dc6868e84"
      ],
      "ok": true
    },
    {
      "label": "Projection applied exactly one additional version",
      "expected": 3,
      "observed": 3,
      "ok": true
    },
    {
      "label": "Inbox payload preserves source summary",
      "expected": "[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…",
      "observed": "[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…",
      "ok": true
    }
  ],
  "source": {
    "job_id": 9,
    "video_id": "V7",
    "version": 3,
    "message_id": "50e7a12d-4f80-4e84-a6f8-d68f02af0112",
    "correlation_id": "e436548e-bcae-40c4-b7cc-a4289f38971d",
    "status": "DONE",
    "last_error_type": null,
    "created_at": "2026-11-19T03:15:05.727Z",
    "done_at": "2026-11-19T03:15:06.042Z",
    "summary": "[mock-llm] Tóm tắt V7 (version 3): Seminar về kiến trúc hướng sự kiện, outbox, idempotency và cách chứng minh hệ thống chạy đ…"
  },
  "source_attempts": {
    "job_id": 9,
    "message_id": "50e7a12d-4f80-4e84-a6f8-d68f02af0112",
    "status": "DONE",
    "attempts": [
      {
        "message_id": "50e7a12d-4f80-4e84-a6f8-d68f02af0112",
        "attempt_no": 1,
        "worker_id": "W1",
        "redelivered": false,
        "started_at": "2026-11-19T03:15:05.732Z",
        "finished_at": "2026-11-19T03:15:06.045Z",
        "outcome": "SUCCEEDED",
        "error_type": null,
        "error_code": null,
        "error_detail": null
      }
    ],
    "replays": []
  },
  "sender_job_id": "J-MQ-50e7a12d-4f80-4e84-a6f8-d68f02af0112",
  "event_id": "bb75cb70-b4b0-4932-890f-710dc6868e84",
  "passed": true,
  "finished_at": "2026-11-19T03:16:08.570Z"
}
```
