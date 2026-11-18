// H0 · Chạy bình thường (test tự động)
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { api, db, reset, snapshot, waitJob, outcomes, llmCalls, allQueuesEmpty } from '../helpers/stack.js';
import { Evidence } from '../helpers/evidence.js';

after(() => db.end());

test('H0 · chạy bình thường', { timeout: 90_000 }, async () => {
  const ev = new Evidence('H0', 'Chạy bình thường', {
    kind: 'Test tự động',
    expected: 'Client nhận 202 trước khi xử lý xong. Job DONE, 1 bản tóm tắt, 1 lần SUCCEEDED, LLM 1 lần; queue chính và DLQ trống.',
  });
  ev.step('Reset: dữ liệu mới, mọi queue trống, mock-llm không có lỗi, 2 worker đang chạy');
  await reset();

  ev.step('POST /summaries {video_id: "V1"}');
  const r = await api.post('/summaries', { video_id: 'V1' });
  const right = await api.get(`/summaries/${r.body.job_id}`); // hỏi ngay sau khi nhận 202
  ev.metric('response_ms', r.ms);
  ev.expect('POST /summaries trả 202', r.status, 202);
  ev.expect('Có status_url để hỏi lại', r.body.status_url, `/summaries/${r.body.job_id}`);
  ev.expect('Hỏi ngay sau 202: job vẫn QUEUED (client không phải chờ xử lý)', right.body.status, 'QUEUED');

  ev.step('Chờ worker xử lý xong');
  await waitJob(r.body.job_id, 'DONE');
  const done = await api.get(`/summaries/${r.body.job_id}`);
  ev.metric('created_to_done_ms', new Date(done.body.done_at) - new Date(done.body.created_at));

  const s = ev.snap('cuối cùng', await snapshot());
  const id = r.body.job_id;
  ev.expect('Job DONE', s.jobs[0].status, 'DONE');
  ev.expect('Đúng 1 bản tóm tắt', s.summaries.length, 1);
  ev.expect('Một lần xử lý SUCCEEDED', outcomes(s, id), ['SUCCEEDED']);
  ev.expect('mock-llm được gọi 1 lần', llmCalls(s, id), 1);
  ev.expect('Mọi queue trống (ready = 0, unacked = 0)', allQueuesEmpty(s), true);

  await ev.save();
  assert.ok(ev.passed, JSON.stringify(ev.failures(), null, 2));
});
