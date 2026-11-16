// F1 · Tắt worker tại before_llm_call · quy tắc 2 (ack sau commit nên việc không mất)
import { crashDemo, outcomes, llmCalls, qReady, allQueuesEmpty } from '../lib/crash-demo.js';

await crashDemo({
  id: 'F1',
  title: 'Tắt worker tại before_llm_call',
  marker: 'before_llm_call',
  expected: 'Khi worker đang tắt: job còn QUEUED, message chờ giao lại, LLM chưa được gọi. Sau khi bật lại: message có cờ redelivered, job DONE, một bản tóm tắt, LLM được gọi 1 lần.',
  checkWhileDown(ev, s, id) {
    ev.expect('Job còn QUEUED', s.jobs[0].status, 'QUEUED');
    ev.expect('Message quay về ready, chờ giao lại', qReady(s), 1);
    ev.expect('LLM chưa được gọi', llmCalls(s, id), 0);
    ev.expect('Chưa có bản tóm tắt', s.summaries.length, 0);
  },
  checkFinal(ev, s, id) {
    const a = s.attempts.filter((x) => x.job_id === id);
    ev.expect('Lần 1 CRASHED, lần 2 SUCCEEDED', outcomes(s, id), ['CRASHED', 'SUCCEEDED']);
    ev.expect('Lần 2 có cờ redelivered', a[1]?.redelivered, true);
    ev.expect('Job DONE, 1 bản tóm tắt', [s.jobs[0].status, s.summaries.length], ['DONE', 1]);
    ev.expect('LLM được gọi 1 lần', llmCalls(s, id), 1);
    ev.expect('Mọi queue trống', allQueuesEmpty(s), true);
  },
});
