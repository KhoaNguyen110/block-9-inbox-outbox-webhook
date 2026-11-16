// F5 · Tắt worker tại after_commit_before_ack · quy tắc 3 (worker idempotent: DUPLICATE, không gọi LLM lần 2)
import { crashDemo, outcomes, llmCalls, qReady, allQueuesEmpty } from '../lib/crash-demo.js';

await crashDemo({
  id: 'F5',
  title: 'Tắt worker tại after_commit_before_ack',
  marker: 'after_commit_before_ack',
  expected: 'Trước khi tắt, DB đã có bản tóm tắt. Sau khi bật lại: message được giao lại, lần xử lý mới ghi DUPLICATE, vẫn một bản tóm tắt, LLM vẫn chỉ được gọi 1 lần, message đã được ack.',
  checkWhileDown(ev, s, id) {
    ev.expect('Job đã DONE (commit xong trước khi bị tắt)', s.jobs[0].status, 'DONE');
    ev.expect('Đã có 1 bản tóm tắt', s.summaries.length, 1);
    ev.expect('Nhưng message vẫn quay về ready vì chưa ack', qReady(s), 1);
    ev.expect('LLM được gọi 1 lần', llmCalls(s, id), 1);
  },
  checkFinal(ev, s, id) {
    const a = s.attempts.filter((x) => x.job_id === id);
    ev.expect('Lần 1 SUCCEEDED, lần 2 DUPLICATE', outcomes(s, id), ['SUCCEEDED', 'DUPLICATE']);
    ev.expect('Lần 2 có cờ redelivered', a[1]?.redelivered, true);
    ev.expect('Vẫn đúng 1 bản tóm tắt (UNIQUE(job_id) + kiểm tra trạng thái)', s.summaries.length, 1);
    ev.expect('LLM vẫn chỉ được gọi 1 lần', llmCalls(s, id), 1);
    ev.expect('Message đã được ack: mọi queue trống', allQueuesEmpty(s), true);
  },
});
