// F3 · Video V9 không có âm thanh (test tự động) · quy tắc 6
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { api, db, reset, snapshot, waitJob, outcomes, llmCalls, qReady } from '../helpers/stack.js';
import { Evidence } from '../helpers/evidence.js';

after(() => db.end());

test('F3 · video V9 không có âm thanh', { timeout: 90_000 }, async () => {
  const ev = new Evidence('F3', 'Video V9 không có âm thanh', {
    kind: 'Test tự động',
    expected: 'Một lần PERMANENT_ERROR, không thử lại, LLM không được gọi. Job DEAD_LETTERED. Message trong DLQ có message_id, loại lỗi, số lần xử lý, correlation_id.',
  });
  ev.step('Reset');
  await reset();

  ev.step('POST /summaries {video_id: "V9"} kèm header X-Correlation-Id');
  const correlationId = `demo-f3-${Date.now()}`;
  const r = await api.post('/summaries', { video_id: 'V9' }, { 'x-correlation-id': correlationId });
  ev.expect('API vẫn trả 202 (API không kiểm tra âm thanh, đó là việc của worker)', r.status, 202);

  await waitJob(r.body.job_id, 'DEAD_LETTERED');
  const s = ev.snap('cuối cùng', await snapshot());
  const id = r.body.job_id;
  const dlq = (await api.get('/admin/dlq')).body;
  ev.metric('dlq_headers', dlq[0]?.headers);

  ev.expect('Job DEAD_LETTERED', s.jobs[0].status, 'DEAD_LETTERED');
  ev.expect('Đúng một lần xử lý, PERMANENT_ERROR, không thử lại', outcomes(s, id), ['PERMANENT_ERROR']);
  ev.expect('Mã lỗi NO_AUDIO', s.attempts[0].error_code, 'NO_AUDIO');
  ev.expect('mock-llm không được gọi', llmCalls(s, id), 0);
  ev.expect('Không có bản tóm tắt', s.summaries.length, 0);
  ev.expect('DLQ có 1 message', qReady(s, 'summaries.dlq'), 1);
  ev.expect('Không có message nào ở queue retry', ['summaries.retry.1s', 'summaries.retry.3s', 'summaries.retry.9s'].map((q) => qReady(s, q)), [0, 0, 0]);
  ev.expect('Message trong DLQ giữ đúng message_id', dlq[0]?.message_id, r.body.message_id);
  ev.expect('Header DLQ: loại lỗi', [dlq[0]?.headers['x-error-type'], dlq[0]?.headers['x-error-code']], ['PERMANENT', 'NO_AUDIO']);
  ev.expect('Header DLQ: số lần xử lý', dlq[0]?.headers['x-attempts'], 1);
  ev.expect('Header DLQ: correlation_id', dlq[0]?.headers['x-correlation-id'], correlationId);

  await ev.save();
  assert.ok(ev.passed, JSON.stringify(ev.failures(), null, 2));
});
