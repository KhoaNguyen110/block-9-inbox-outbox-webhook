// F2 · LLM trả 429 hai lần đầu (test tự động) · quy tắc 4
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { api, mock, db, reset, snapshot, waitJob, outcomes, llmCalls, retryGaps, allQueuesEmpty } from '../helpers/stack.js';
import { Evidence } from '../helpers/evidence.js';

after(() => db.end());

test('F2 · LLM trả 429 hai lần đầu', { timeout: 90_000 }, async () => {
  const ev = new Evidence('F2', 'LLM trả 429 hai lần đầu', {
    kind: 'Test tự động',
    expected: 'Ba lần xử lý: hai TRANSIENT_ERROR, một SUCCEEDED. Khoảng cách giữa các lần đúng policy (1 s, 3 s). Một bản tóm tắt; LLM được gọi 3 lần.',
  });
  ev.step('Reset');
  await reset();
  ev.step('Cài lỗi ở mock-llm: video V1 trả 429 cho 2 lời gọi đầu');
  await mock.fault({ match: { video_id: 'V1' }, type: '429', times: 2 });

  ev.step('POST /summaries {video_id: "V1"}');
  const r = await api.post('/summaries', { video_id: 'V1' });
  ev.expect('POST /summaries trả 202', r.status, 202);

  ev.step('Chờ job DONE (sau 2 lần thử lại có khoảng chờ)');
  await waitJob(r.body.job_id, 'DONE', 40_000);
  const s = ev.snap('cuối cùng', await snapshot());
  const id = r.body.job_id;
  const gaps = retryGaps(s, id);
  ev.metric('retry_gaps_s', gaps);

  ev.expect('Thứ tự kết quả các lần xử lý', outcomes(s, id), ['TRANSIENT_ERROR', 'TRANSIENT_ERROR', 'SUCCEEDED']);
  ev.expect('Mã lỗi của hai lần đầu', s.attempts.filter((a) => a.job_id === id && a.error_code).map((a) => a.error_code), ['LLM_429', 'LLM_429']);
  ev.expect('Cùng một message_id cho cả 3 lần', new Set(s.attempts.filter((a) => a.job_id === id).map((a) => a.message_id)).size, 1);
  ev.expect('Khoảng chờ lần 1→2 trong [1.0 s, 1.8 s]', gaps[0] >= 0.95 && gaps[0] <= 1.8, true);
  ev.expect('Khoảng chờ lần 2→3 trong [3.0 s, 3.8 s]', gaps[1] >= 2.95 && gaps[1] <= 3.8, true);
  ev.expect('Đúng 1 bản tóm tắt', s.summaries.length, 1);
  ev.expect('mock-llm được gọi 3 lần (mỗi lần thử là một lời gọi)', llmCalls(s, id), 3);
  ev.expect('Mọi queue trống', allQueuesEmpty(s), true);

  await ev.save();
  assert.ok(ev.passed, JSON.stringify(ev.failures(), null, 2));
});
