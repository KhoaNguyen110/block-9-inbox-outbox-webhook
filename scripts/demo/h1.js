// H1 · 20 job, hai worker · competing consumers, prefetch 1, quy tắc 3
import { api, mock, db, reset, snapshot, waitFor, llmCalls, allQueuesEmpty } from '../../tests/helpers/stack.js';
import { createDemo } from '../lib/demo.js';

const N = 20;
const LATENCY = 1000; // mỗi lời gọi LLM giả mất 1 s để thấy rõ hai worker chạy song song
const d = createDemo({
  id: 'H1',
  title: '20 job, hai worker',
  kind: 'Demo',
  expected: '20 job DONE, 20 bản tóm tắt. Bảng attempts cho thấy cả hai worker đều có xử lý; không job nào có hai lần SUCCEEDED; LLM được gọi 20 lần.',
});
const { ev } = d;

try {
  await d.step(`Chuẩn bị: dữ liệu mới, 2 worker, prefetch = 1, mock-llm trả lời sau ${LATENCY} ms`, async () => {
    await reset({ workers: 2, latencyMs: LATENCY });
  });

  let started;
  const ids = await d.step(`Gửi ${N} yêu cầu liên tiếp (video V1 … V8 lặp lại)`, async () => {
    started = Date.now();
    const out = [];
    const ms = [];
    for (let i = 0; i < N; i++) {
      const r = await api.post('/summaries', { video_id: `V${(i % 8) + 1}` });
      out.push(r.body.job_id);
      ms.push(r.ms);
      if (r.status !== 202) throw new Error(`request ${i + 1} trả ${r.status}`);
    }
    ev.metric('accept_ms_avg', Math.round(ms.reduce((a, b) => a + b, 0) / ms.length * 10) / 10);
    ev.metric('accept_all_ms', Date.now() - started);
    console.log(`   → ${N} lần 202, trung bình ${ev.data.metrics.accept_ms_avg} ms mỗi request; gửi hết ${N} request trong ${ev.data.metrics.accept_all_ms} ms`);
    // Chụp ngay (không chờ Enter) để thấy lúc đang chạy: mỗi worker chỉ giữ 1 message chưa ack.
    const s = ev.snap('đang chạy', await snapshot({ settle: false }));
    d.show('đang chạy: mỗi worker chỉ giữ 1 message chưa ack, phần còn lại chờ ở ready', s, { jobs: false, attempts: false });
    ev.metric('running_queue', s.queues?.summaries);
    ev.expect('Lúc đang chạy: số message unacked không vượt quá 2 (2 worker × prefetch 1)', (s.queues?.summaries.unacked ?? 99) <= 2, true);
    return out;
  });

  await d.step('Chờ cả 20 job DONE', async () => {
    await waitFor(async () => {
      const { rows: [r] } = await db.query(`SELECT count(*)::int AS n FROM jobs WHERE status = 'DONE'`);
      return r.n === N;
    }, { timeout: 60000, desc: `${N} job DONE` });
    const { rows: [r] } = await db.query('SELECT extract(epoch FROM max(done_at) - min(created_at)) * 1000 AS ms FROM jobs');
    ev.metric('total_ms', Math.round(r.ms));
    ev.metric('single_worker_estimate_ms', N * LATENCY);
    console.log(`   → Xong ${N} job sau ${Math.round(r.ms)} ms (một worker sẽ cần ít nhất ${N * LATENCY} ms)`);
  });

  await d.step('Snapshot cuối cùng và kiểm tra', async () => {
    const s = ev.snap('cuối cùng', await snapshot());
    d.show('cuối cùng', s);
    const byWorker = {};
    for (const a of s.attempts.filter((x) => x.outcome === 'SUCCEEDED')) byWorker[a.worker_id] = (byWorker[a.worker_id] ?? 0) + 1;
    const succeededPerJob = {};
    for (const a of s.attempts.filter((x) => x.outcome === 'SUCCEEDED')) succeededPerJob[a.job_id] = (succeededPerJob[a.job_id] ?? 0) + 1;
    ev.metric('jobs_per_worker', byWorker);
    console.log(`   → Chia việc: ${JSON.stringify(byWorker)}`);
    ev.expect(`${N} job DONE`, s.jobs.filter((j) => j.status === 'DONE').length, N);
    ev.expect(`${N} bản tóm tắt`, s.summaries.length, N);
    ev.expect('Cả hai worker đều có xử lý', Object.keys(byWorker).sort(), ['W1', 'W2']);
    ev.expect('Không job nào có hai lần SUCCEEDED', Object.values(succeededPerJob).every((n) => n === 1) && Object.keys(succeededPerJob).length === N, true);
    ev.expect(`LLM được gọi ${N} lần`, llmCalls(s), N);
    ev.expect('Mọi queue trống', allQueuesEmpty(s), true);
    ev.expect('Hai worker chạy song song: tổng thời gian dưới 70% thời gian một worker', ev.data.metrics.total_ms < N * LATENCY * 0.7, true);
  });

  await d.step('Trả độ trễ mock-llm về mặc định', async () => { await mock.post('/admin/reset'); });
  await d.finish();
} catch (err) {
  await d.fail(err);
}
