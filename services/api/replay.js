import { DLQ, MAIN_QUEUE } from '../../shared/topology.js';
import { tx } from '../../shared/db.js';

// Đọc toàn bộ DLQ mà không làm mất message nào: lấy lần lượt bằng basic.get, giữ ở trạng thái chưa ack,
// rồi nack(requeue) trả lại. RabbitMQ không có lệnh lấy message theo id, nên đây là cách an toàn.
async function holdAll(ch, stopWhen) {
  const held = [];
  for (;;) {
    const m = await ch.get(DLQ, { noAck: false });
    if (!m) break;
    held.push(m);
    if (stopWhen?.(m)) break;
  }
  return held;
}

function describe(m) {
  let body = null;
  try { body = JSON.parse(m.content.toString()); } catch { /* message hỏng */ }
  return {
    message_id: m.properties.messageId ?? body?.message_id ?? null,
    correlation_id: m.properties.correlationId ?? body?.correlation_id ?? null,
    job_id: body?.job_id ?? null,
    video_id: body?.video_id ?? null,
    version: body?.version ?? null,
    headers: m.properties.headers ?? {},
  };
}

export async function peekDlq(broker) {
  if (!broker.conn) throw new Error('broker chưa sẵn sàng');
  const ch = await broker.conn.createChannel();
  try {
    const held = await holdAll(ch);
    const list = held.map(describe);
    for (const m of held) ch.nack(m, false, true);
    return list;
  } finally {
    await ch.close().catch(() => {});
  }
}

// QĐ-19: replay đúng một message theo message_id, giữ nguyên message_id (quy tắc 7).
// Thứ tự: DB (job về QUEUED + ghi replays) → publish vào queue chính có confirm → ack bản trong DLQ.
export async function replay(broker, messageId, { confirmTimeoutMs, note }) {
  if (!broker.conn) return { status: 503, body: { error: 'broker_unavailable' } };
  const ch = await broker.conn.createConfirmChannel();
  let held = [];
  try {
    held = await holdAll(ch, (m) => describe(m).message_id === messageId);
    const target = held.find((m) => describe(m).message_id === messageId);
    if (!target) return { status: 404, body: { error: 'not_in_dlq', message_id: messageId } };

    const info = describe(target);
    const job = await tx(async (c) => {
      const { rows } = await c.query('SELECT id, status FROM jobs WHERE message_id = $1 FOR UPDATE', [messageId]);
      if (!rows[0]) return null;
      await c.query(`UPDATE jobs SET status = 'QUEUED', last_error_type = NULL WHERE id = $1`, [rows[0].id]);
      await c.query('INSERT INTO replays (message_id, job_id, note) VALUES ($1, $2, $3)', [messageId, rows[0].id, note ?? null]);
      return rows[0];
    });
    if (!job) return { status: 404, body: { error: 'job_not_found', message_id: messageId } };

    const headers = { ...(target.properties.headers ?? {}), 'x-replayed-at': new Date().toISOString() };
    delete headers['x-death'];
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('confirm timeout khi replay')), confirmTimeoutMs);
      ch.sendToQueue(MAIN_QUEUE, target.content, {
        persistent: true,
        contentType: 'application/json',
        messageId,                                  // giữ nguyên message_id
        correlationId: target.properties.correlationId,
        type: target.properties.type,
        headers,
      }, (err) => { clearTimeout(timer); err ? reject(err) : resolve(); });
    });
    ch.ack(target);
    held = held.filter((m) => m !== target);
    return { status: 200, body: { replayed: true, message_id: messageId, job_id: job.id, previous_status: job.status, dlq_headers: info.headers } };
  } finally {
    for (const m of held) { try { ch.nack(m, false, true); } catch { /* channel đã đóng: broker tự trả về */ } }
    await ch.close().catch(() => {});
  }
}
