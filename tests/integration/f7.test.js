// F7 · Hai yêu cầu tóm tắt lại video V7 (test tự động) · quy tắc 8
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { api, mock, db, reset, snapshot, waitJob, llmCalls } from '../helpers/stack.js';
import { Evidence } from '../helpers/evidence.js';

after(() => db.end());

test('F7 · hai yêu cầu tóm tắt lại video V7', { timeout: 90_000 }, async () => {
  const ev = new Evidence('F7', 'Hai yêu cầu tóm tắt lại video V7', {
    kind: 'Test tự động',
    expected: 'Version 1 xong sau version 2. Cả hai job DONE; GET /videos/V7/summary trả bản của version 2.',
  });
  ev.step('Reset, 2 worker');
  await reset();
  ev.step('Cài độ trễ ở mock-llm: V7 version 1 chậm 3000 ms, version 2 nhanh 1000 ms');
  await mock.fault({ match: { video_id: 'V7', version: 1 }, delay_ms: 3000 });
  await mock.fault({ match: { video_id: 'V7', version: 2 }, delay_ms: 1000 });

  ev.step('POST /summaries V7 (version 1), rồi ngay sau đó POST /summaries V7 (version 2, đổi tùy chọn)');
  const r1 = await api.post('/summaries', { video_id: 'V7', options: { length: 'short' } });
  const r2 = await api.post('/summaries', { video_id: 'V7', options: { length: 'long' } });
  ev.expect('Hai lần đều 202, version 1 và 2', [r1.status, r1.body.version, r2.status, r2.body.version], [202, 1, 202, 2]);

  await waitJob(r1.body.job_id, 'DONE');
  await waitJob(r2.body.job_id, 'DONE');
  const s = ev.snap('cuối cùng', await snapshot());
  const j1 = s.jobs.find((j) => j.id === r1.body.job_id);
  const j2 = s.jobs.find((j) => j.id === r2.body.job_id);
  const w1 = s.attempts.find((a) => a.job_id === j1.id)?.worker_id;
  const w2 = s.attempts.find((a) => a.job_id === j2.id)?.worker_id;
  ev.metric('done_at_version_1', j1.done_at);
  ev.metric('done_at_version_2', j2.done_at);
  ev.metric('workers', { version_1: w1, version_2: w2 });

  const cur = await api.get('/videos/V7/summary');
  const { rows: [max] } = await db.query(`SELECT max(version) AS v FROM jobs WHERE video_id = 'V7' AND status = 'DONE'`);
  ev.expect('Hai job do hai worker khác nhau xử lý song song', w1 !== w2, true);
  ev.expect('Version 1 commit SAU version 2 (thứ tự hoàn tất đảo ngược)', new Date(j1.done_at) > new Date(j2.done_at), true);
  ev.expect('Cả hai job DONE', [j1.status, j2.status], ['DONE', 'DONE']);
  ev.expect('Mỗi job có bản tóm tắt riêng (2 bản)', s.summaries.length, 2);
  ev.expect('GET /videos/V7/summary trả version 2', cur.body.version, 2);
  ev.expect('Khớp với truy vấn "version lớn nhất đã DONE"', cur.body.version, max.v);
  ev.expect('mock-llm được gọi 2 lần', llmCalls(s), 2);

  await ev.save();
  assert.ok(ev.passed, JSON.stringify(ev.failures(), null, 2));
});
