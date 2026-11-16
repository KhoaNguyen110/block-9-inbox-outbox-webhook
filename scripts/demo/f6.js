// F6 · Broker dừng rồi chạy lại · quy tắc 1 (202 chỉ sau confirm; queue durable, message persistent) + khoảng hở 1
import { api, db, reset, snapshot, waitFor, queueStats, llmCalls, qReady, allQueuesEmpty } from '../../tests/helpers/stack.js';
import { createDemo } from '../lib/demo.js';

const d = createDemo({
  id: 'F6',
  title: 'Broker dừng rồi chạy lại',
  kind: 'Demo',
  expected: 'Khi broker dừng, POST /summaries trả 503; ghi lại job QUEUED không có message (khoảng hở 1). Với 5 job đã nhận trước khi broker dừng, lúc worker đang tắt: sau khi bật lại broker và worker, cả 5 job DONE.',
});
const { ev } = d;

try {
  await d.step('Chuẩn bị: dữ liệu mới; tắt cả hai worker để message nằm chờ trong queue', async () => {
    await reset({ workers: 2 });
    await d.run(['stop', 'worker1', 'worker2']);
  });

  const accepted = await d.step('Gửi 5 yêu cầu (V1 … V5) khi worker đang tắt', async () => {
    const ids = [];
    for (let i = 1; i <= 5; i++) {
      const r = await api.post('/summaries', { video_id: `V${i}` });
      console.log(`   → V${i}: HTTP ${r.status}, job ${r.body.job_id}`);
      ev.expect(`V${i}: 202 (broker đã xác nhận lưu message)`, r.status, 202);
      ids.push(r.body.job_id);
    }
    const s = ev.snap('5 job đã nhận, worker đang tắt', await snapshot());
    d.show('5 job đã nhận, worker đang tắt', s, { attempts: false });
    ev.expect('Queue summaries có 5 message ready', qReady(s), 5);
    return ids;
  });

  await d.step('Dừng broker: docker compose stop rabbitmq', async () => {
    await d.run(['stop', 'rabbitmq']);
    await waitFor(async () => (await api.get('/health')).body.broker === 'down', { timeout: 20000, desc: 'API thấy broker mất kết nối' });
    console.log('   → GET /health: broker = down');
  });

  const failedJob = await d.step('Gửi yêu cầu thứ 6 (V6) khi broker đang dừng', async () => {
    const r = await api.post('/summaries', { video_id: 'V6' });
    console.log(`   → HTTP ${r.status} sau ${r.ms} ms: ${JSON.stringify(r.body)}`);
    ev.metric('503_response_ms', r.ms);
    ev.expect('API trả 503, không hứa khi không có confirm', r.status, 503);
    ev.expect('503 trả về ngay (dưới 1 giây), không treo chờ broker', r.ms < 1000, true);
    const s = ev.snap('broker đang dừng', await snapshot());
    d.show('broker đang dừng', s, { attempts: false });
    const j6 = s.jobs.find((j) => j.id === r.body.job_id);
    ev.expect('KHOẢNG HỞ 1: job 6 đã ghi vào DB ở trạng thái QUEUED dù không có message', j6?.status, 'QUEUED');
    return r.body.job_id;
  });

  await d.step('Chạy lại broker: docker compose start rabbitmq', async () => {
    await d.run(['start', 'rabbitmq']);
    await waitFor(async () => { await queueStats(); return true; }, { timeout: 90000, interval: 1000, desc: 'RabbitMQ chạy lại' });
    await waitFor(async () => (await api.get('/health')).body.broker === 'ok', { timeout: 60000, desc: 'API tự nối lại broker' });
    console.log('   → GET /health: broker = ok (API tự nối lại)');
    const s = ev.snap('broker vừa chạy lại, worker vẫn tắt', await snapshot());
    d.show('broker vừa chạy lại, worker vẫn tắt', s, { attempts: false });
    ev.expect('5 message vẫn còn sau khi broker khởi động lại (durable + persistent)', qReady(s), 5);
  });

  await d.step('Bật lại hai worker: docker compose start worker1 worker2', async () => {
    await d.run(['start', 'worker1', 'worker2']);
    await waitFor(async () => {
      const { rows: [r] } = await db.query(`SELECT count(*)::int AS n FROM jobs WHERE id = ANY($1) AND status = 'DONE'`, [accepted]);
      return r.n === 5;
    }, { timeout: 60000, desc: '5 job DONE' });
  });

  await d.step('Snapshot cuối cùng', async () => {
    const s = ev.snap('cuối cùng', await snapshot());
    d.show('cuối cùng', s);
    ev.expect('Cả 5 job nhận trước khi broker dừng đều DONE', s.jobs.filter((j) => accepted.includes(j.id)).map((j) => j.status), ['DONE', 'DONE', 'DONE', 'DONE', 'DONE']);
    ev.expect('5 bản tóm tắt', s.summaries.length, 5);
    ev.expect('LLM được gọi 5 lần', llmCalls(s), 5);
    ev.expect('KHOẢNG HỞ 1 (ghi nhận, không che): job 6 vẫn QUEUED và không worker nào nhận', [s.jobs.find((j) => j.id === failedJob)?.status, s.attempts.filter((a) => a.job_id === failedJob).length], ['QUEUED', 0]);
    ev.expect('Mọi queue trống', allQueuesEmpty(s), true);
  });
  await d.finish();
} catch (err) {
  await d.fail(err);
}
