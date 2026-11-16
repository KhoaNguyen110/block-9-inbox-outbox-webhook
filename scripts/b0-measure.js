// B0 · Đo bản đồng bộ (V0) so với bản dùng queue.
import { api, mock, db, reset, snapshot, waitFor } from '../tests/helpers/stack.js';
import { createDemo } from './lib/demo.js';

const LATENCY = 2000; // mỗi lời gọi LLM giả mất 2 s
const d = createDemo({
  id: 'B0',
  title: 'Bản đồng bộ để so sánh',
  kind: 'Đo',
  expected: 'Thời gian phản hồi của POST /summaries ở bản đồng bộ và bản dùng queue; thời điểm job chuyển sang DONE ở bản dùng queue.',
});
const { ev } = d;
const avg = (a) => Math.round(a.reduce((x, y) => x + y, 0) / a.length);

try {
  await d.step(`Chuẩn bị: dữ liệu mới, mock-llm trả lời sau ${LATENCY} ms`, async () => {
    await reset({ workers: 2, latencyMs: LATENCY });
  });

  const syncMs = await d.step('V0 đồng bộ: 5 request POST /v0/summaries liên tiếp', async () => {
    const out = [];
    for (let i = 1; i <= 5; i++) {
      const r = await api.post('/v0/summaries', { video_id: `V${i}` });
      out.push(Math.round(r.ms));
      console.log(`   → request ${i}: HTTP ${r.status} sau ${Math.round(r.ms)} ms`);
    }
    return out;
  });

  const queued = await d.step('V1 dùng queue: 5 request POST /summaries liên tiếp', async () => {
    const out = [];
    for (let i = 1; i <= 5; i++) {
      const r = await api.post('/summaries', { video_id: `V${i}` });
      out.push({ id: r.body.job_id, ms: Math.round(r.ms * 10) / 10 });
      console.log(`   → request ${i}: HTTP ${r.status} sau ${r.ms} ms`);
    }
    return out;
  });

  await d.step('Chờ 5 job của bản queue DONE, đo thời gian từ lúc tạo job đến lúc DONE', async () => {
    const ids = queued.map((q) => q.id);
    await waitFor(async () => {
      const { rows: [r] } = await db.query(`SELECT count(*)::int AS n FROM jobs WHERE id = ANY($1) AND status = 'DONE'`, [ids]);
      return r.n === 5;
    }, { timeout: 60000, desc: '5 job DONE' });
    const { rows } = await db.query(`SELECT id, round(extract(epoch FROM done_at - created_at) * 1000) AS ms FROM jobs WHERE id = ANY($1) ORDER BY id`, [ids]);
    const doneMs = rows.map((r) => Number(r.ms));
    ev.metric('latency_ms', LATENCY);
    ev.metric('sync_response_ms', syncMs);
    ev.metric('queue_response_ms', queued.map((q) => q.ms));
    ev.metric('queue_created_to_done_ms', doneMs);
    ev.metric('sync_avg_ms', avg(syncMs));
    ev.metric('queue_avg_ms', Math.round(queued.reduce((a, q) => a + q.ms, 0) / 5 * 10) / 10);
    console.log('\n   ┌───────────┬──────────────────────┬──────────────────────┬──────────────────────────┐');
    console.log('   │ request   │ V0 đồng bộ: phản hồi │ V1 queue: phản hồi   │ V1 queue: tạo → DONE     │');
    console.log('   ├───────────┼──────────────────────┼──────────────────────┼──────────────────────────┤');
    for (let i = 0; i < 5; i++) console.log(`   │ ${String(i + 1).padEnd(9)} │ ${String(syncMs[i] + ' ms').padEnd(20)} │ ${String(queued[i].ms + ' ms').padEnd(20)} │ ${String(doneMs[i] + ' ms').padEnd(24)} │`);
    console.log('   └───────────┴──────────────────────┴──────────────────────┴──────────────────────────┘');
    ev.snap('cuối cùng', await snapshot());
    ev.expect('Bản đồng bộ: client chờ ít nhất bằng thời gian gọi LLM', syncMs.every((m) => m >= LATENCY), true);
    ev.expect('Bản queue: client nhận 202 nhanh hơn bản đồng bộ ít nhất 10 lần', ev.data.metrics.queue_avg_ms * 10 < ev.data.metrics.sync_avg_ms, true);
    ev.expect('Bản queue: cả 5 job đều DONE', doneMs.length, 5);
  });

  await d.step('Trả độ trễ mock-llm về mặc định', async () => { await mock.post('/admin/reset'); });
  await d.finish();
} catch (err) {
  await d.fail(err);
}
