// Khung chung cho F1, F5, F8: tắt worker THẬT (SIGKILL) đúng tại một marker, rồi bật lại.
import { api, db, reset, snapshot, waitFor, waitLog, queueStats, outcomes, llmCalls, qReady, qUnacked, allQueuesEmpty } from '../../tests/helpers/stack.js';
import { createDemo } from './demo.js';

export async function crashDemo({ id, title, marker, expected, checkWhileDown, checkFinal }) {
  const d = createDemo({ id, title, kind: 'Demo, tắt process thật', expected });
  const { ev } = d;
  try {
    await d.step('Chuẩn bị: dữ liệu mới, mọi queue trống; dừng W2 để message chắc chắn đến W1', async () => {
      await reset({ workers: 2 });
      await d.run(['stop', 'worker2']);
    });

    await d.step(`Chạy lại W1 với marker PAUSE_AT=${marker}`, async () => {
      await d.run(['up', '-d', '--no-deps', 'worker1'], { W1_PAUSE_AT: marker });
      await waitLog('worker1', `"pause_at":"${marker}"`);
      await waitFor(async () => (await queueStats()).summaries.consumers === 1, { desc: 'W1 đã kết nối lại vào queue' });
    });

    const r = await d.step('Gửi yêu cầu: POST /summaries {video_id: "V1"}', async () => {
      const res = await api.post('/summaries', { video_id: 'V1' });
      console.log(`   → HTTP ${res.status} ${JSON.stringify(res.body)}`);
      ev.expect('POST /summaries trả 202', res.status, 202);
      return res;
    });
    const jobId = r.body.job_id;

    await d.step(`Chờ W1 chạy tới marker ${marker}`, async () => {
      const line = await waitLog('worker1', 'MARKER_REACHED');
      console.log(`   → ${line.trim()}`);
      ev.metric('marker_line', line.trim());
      const s = ev.snap(`W1 đang dừng tại marker ${marker}`, await snapshot());
      d.show(`W1 đang dừng tại ${marker}`, s);
      ev.expect('Lúc W1 đứng tại marker: message ở trạng thái unacked (W1 đang giữ)', [qReady(s), qUnacked(s)], [0, 1]);
    });

    await d.step('Tắt W1 THẬT: docker compose kill worker1 (SIGKILL, không chạy catch/finally nào)', async () => {
      await d.run(['kill', 'worker1']);
    });

    await d.step('Snapshot khi W1 đang tắt: broker đưa message về ready', async () => {
      await waitFor(async () => (await queueStats()).summaries.ready === 1, { desc: 'broker đưa message về ready' });
      const s = ev.snap('khi W1 đang tắt', await snapshot());
      d.show('khi W1 đang tắt', s);
      checkWhileDown(ev, s, jobId);
    });

    await d.step('Bật lại W1: docker compose start worker1 (marker chỉ dừng ở lần xử lý đầu, nên lần giao lại chạy thẳng)', async () => {
      await d.run(['start', 'worker1']);
      await waitFor(async () => {
        const { rows } = await db.query(
          `SELECT j.status, a.outcome FROM jobs j JOIN processing_attempts a ON a.job_id = j.id
            WHERE j.id = $1 ORDER BY a.attempt_no DESC LIMIT 1`, [jobId]);
        const { rows: [c] } = await db.query('SELECT count(*)::int AS n FROM processing_attempts WHERE job_id = $1', [jobId]);
        return c.n >= 2 && rows[0]?.status === 'DONE' && ['SUCCEEDED', 'DUPLICATE'].includes(rows[0]?.outcome);
      }, { timeout: 40000, desc: 'W1 xử lý xong lần giao lại' });
    });

    await d.step('Snapshot cuối cùng', async () => {
      const s = ev.snap('cuối cùng', await snapshot());
      d.show('cuối cùng', s);
      checkFinal(ev, s, jobId);
    });

    await d.step('Đưa hệ thống về cấu hình chuẩn (bỏ marker, bật lại W2)', async () => {
      await d.run(['up', '-d', '--no-deps', 'worker1', 'worker2'], { W1_PAUSE_AT: '' });
    });
    await d.finish();
  } catch (err) {
    await d.fail(err);
  }
}

export { outcomes, llmCalls, qReady, qUnacked, allQueuesEmpty };
