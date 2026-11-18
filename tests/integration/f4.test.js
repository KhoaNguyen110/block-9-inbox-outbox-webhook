// F4 · LLM trả 503 kéo dài, rồi replay (test tự động) · quy tắc 4, 5, 6, 7
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { api, mock, db, reset, snapshot, waitJob, outcomes, llmCalls, retryGaps, qReady } from '../helpers/stack.js';
import { Evidence } from '../helpers/evidence.js';

after(() => db.end());

test('F4 · LLM trả 503 kéo dài, rồi replay', { timeout: 120_000 }, async () => {
  const ev = new Evidence('F4', 'LLM trả 503 kéo dài, rồi replay', {
    kind: 'Test tự động',
    expected: 'Bốn lần TRANSIENT_ERROR, job DEAD_LETTERED, message nằm trong DLQ. Gỡ fault rồi replay cùng message_id: job DONE, một bản tóm tắt, DLQ trống.',
  });
  ev.step('Reset');
  await reset();
  ev.step('Cài lỗi ở mock-llm: video V1 luôn trả 503');
  await mock.fault({ match: { video_id: 'V1' }, type: '503', times: 'always' });

  ev.step('POST /summaries {video_id: "V1"}');
  const r = await api.post('/summaries', { video_id: 'V1' });
  const id = r.body.job_id;
  ev.expect('POST /summaries trả 202', r.status, 202);

  ev.step('Chờ 4 lần thử (chờ 1 s, 3 s, 9 s ở giữa) rồi job DEAD_LETTERED');
  await waitJob(id, 'DEAD_LETTERED', 60_000);
  const before = ev.snap('trước khi replay', await snapshot());
  const gaps = retryGaps(before, id);
  ev.metric('retry_gaps_s', gaps);
  ev.expect('Bốn lần TRANSIENT_ERROR', outcomes(before, id), ['TRANSIENT_ERROR', 'TRANSIENT_ERROR', 'TRANSIENT_ERROR', 'TRANSIENT_ERROR']);
  ev.expect('Khoảng chờ xấp xỉ 1 s, 3 s, 9 s', gaps.map((g, i) => g >= [1, 3, 9][i] - 0.05 && g <= [1, 3, 9][i] + 0.8), [true, true, true]);
  ev.expect('Job DEAD_LETTERED', before.jobs[0].status, 'DEAD_LETTERED');
  ev.expect('DLQ có 1 message', qReady(before, 'summaries.dlq'), 1);
  ev.expect('mock-llm được gọi 4 lần', llmCalls(before, id), 4);
  const dlq = (await api.get('/admin/dlq')).body;
  ev.expect('Header DLQ: x-attempts = 4, lý do MAX_ATTEMPTS', [dlq[0]?.headers['x-attempts'], dlq[0]?.headers['x-reason']], [4, 'MAX_ATTEMPTS']);

  ev.step('Gỡ lỗi ở mock-llm (nhà cung cấp hoạt động lại)');
  await mock.clearFaults();
  ev.step(`Replay: POST /admin/dlq/${r.body.message_id}/replay`);
  const rp = await api.post(`/admin/dlq/${r.body.message_id}/replay`, { note: 'F4: nhà cung cấp LLM đã hoạt động lại' });
  ev.expect('Replay trả 200', rp.status, 200);

  await waitJob(id, 'DONE', 30_000);
  const s = ev.snap('cuối cùng (sau replay)', await snapshot());
  const all = s.attempts.filter((a) => a.job_id === id);
  ev.expect('Lần thứ 5 (sau replay) SUCCEEDED', outcomes(s, id), ['TRANSIENT_ERROR', 'TRANSIENT_ERROR', 'TRANSIENT_ERROR', 'TRANSIENT_ERROR', 'SUCCEEDED']);
  ev.expect('Cả 5 lần cùng một message_id (replay giữ nguyên message_id)', [...new Set(all.map((a) => a.message_id))], [r.body.message_id]);
  ev.expect('Bảng replays có 1 dòng', s.replays.length, 1);
  ev.expect('Job DONE, 1 bản tóm tắt', [s.jobs[0].status, s.summaries.length], ['DONE', 1]);
  ev.expect('DLQ trống', qReady(s, 'summaries.dlq'), 0);
  ev.expect('mock-llm được gọi tổng 5 lần', llmCalls(s, id), 5);

  await ev.save();
  assert.ok(ev.passed, JSON.stringify(ev.failures(), null, 2));
});
