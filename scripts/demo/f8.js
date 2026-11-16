// F8 · Tắt worker tại after_llm_before_commit · khoảng hở 3: ghi nhận, KHÔNG sửa
import { crashDemo, outcomes, llmCalls, qReady, allQueuesEmpty } from '../lib/crash-demo.js';

await crashDemo({
  id: 'F8',
  title: 'Tắt worker tại after_llm_before_commit',
  marker: 'after_llm_before_commit',
  expected: 'Sau khi bật lại: message được giao lại, job DONE, một bản tóm tắt, nhưng LLM được gọi 2 lần. Ghi nhận là khoảng hở 3, không chấm là lỗi.',
  checkWhileDown(ev, s, id) {
    ev.expect('Job còn QUEUED (chưa commit)', s.jobs[0].status, 'QUEUED');
    ev.expect('Chưa có bản tóm tắt', s.summaries.length, 0);
    ev.expect('Message quay về ready', qReady(s), 1);
    ev.expect('Nhưng LLM ĐÃ được gọi 1 lần (lời gọi đã gửi ra ngoài)', llmCalls(s, id), 1);
  },
  checkFinal(ev, s, id) {
    ev.expect('Lần 1 CRASHED, lần 2 SUCCEEDED', outcomes(s, id), ['CRASHED', 'SUCCEEDED']);
    ev.expect('Job DONE, 1 bản tóm tắt (UNIQUE vẫn giữ DB đúng)', [s.jobs[0].status, s.summaries.length], ['DONE', 1]);
    ev.expect('KHOẢNG HỞ 3: LLM được gọi 2 lần (ghi nhận, không che)', llmCalls(s, id), 2);
    ev.expect('Mọi queue trống', allQueuesEmpty(s), true);
  },
});
