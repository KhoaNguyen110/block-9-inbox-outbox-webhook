// Worker tóm tắt video. Bảy bước xử lý một message (QĐ-12):
//   1. Mở lần xử lý (commit riêng); message được giao lại thì đánh dấu CRASHED cho lần còn dở trước đó.
//   2. Kiểm tra lượt: đủ 4 lần kể từ lần replay gần nhất thì chuyển thẳng vào DLQ.
//   3. Đọc job: không còn QUEUED thì ghi DUPLICATE, ack, dừng (quy tắc 3).
//   4. Kiểm tra dữ liệu, "tách âm thanh": V9 không có âm thanh → lỗi vĩnh viễn.
//   5. ⟨before_llm_call⟩ gọi mock-llm ⟨after_llm_before_commit⟩
//   6. Một transaction: bản tóm tắt + job DONE + bản hiện tại (nếu version mới hơn) + lần xử lý SUCCEEDED.
//      ⟨after_commit_before_ack⟩
//   7. Ack, trên đúng channel đã nhận message (quy tắc 2: ack SAU commit).
import { randomUUID } from 'node:crypto';
import { config } from '../../shared/config.js';
import { pool, tx } from '../../shared/db.js';
import { Broker, publishConfirm } from '../../shared/amqp.js';
import { MAIN_QUEUE, DLQ, retryQueueName } from '../../shared/topology.js';
import { classify, PermanentError, AlreadyDone } from '../../shared/errors.js';
import { createLogger } from '../../shared/log.js';
import { summarize } from '../../shared/llm.js';
import { createMarkers } from './markers.js';

const WORKER = config.workerId;
const log = createLogger(`worker-${WORKER}`);
const marker = createMarkers({ pauseAt: config.pauseAt, log });
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const broker = new Broker({
  url: config.amqpUrl,
  name: `worker-${WORKER}`,
  delays: config.retryDelaysMs,
  log,
  onReady: async (ch) => {
    await ch.prefetch(config.prefetch); // gọi TRƯỚC consume, và gọi lại mỗi lần nối lại
    await ch.consume(MAIN_QUEUE, (m) => {
      if (!m) return; // consumer bị broker hủy
      handle(ch, m).catch((err) => log('HANDLER_CRASH', { error: err.message }));
    }, { noAck: false }); // quy tắc 2: tắt auto-ack
    log('CONSUMING', { queue: MAIN_QUEUE, prefetch: config.prefetch, pause_at: config.pauseAt ?? '-' });
  },
});

// ---------------------------------------------------------------------------------------------
async function handle(ch, m) {
  let msg = null;
  try { msg = JSON.parse(m.content.toString()); } catch { /* message hỏng: xử lý ở bước 4 */ }
  const rawId = m.properties.messageId ?? msg?.message_id;
  const messageId = UUID_RE.test(String(rawId ?? '')) ? rawId : randomUUID();
  const jobId = Number.isInteger(msg?.job_id) ? msg.job_id : null;
  const redelivered = m.fields.redelivered;

  // Bước 1 + 2
  let att;
  try {
    att = await openAttempt(messageId, jobId, redelivered);
  } catch (err) {
    // Không ghi được DB thì chưa đếm được lượt, không thể quyết định retry hay DLQ.
    // Đây là lỗi hạ tầng (DB sập), không phải lỗi nghiệp vụ: chờ 2 s rồi trả message về queue.
    log('INFRA_ERROR', { message_id: messageId, error: err.message });
    await sleep(2000);
    try { ch.nack(m, false, true); } catch { /* channel đã đóng: broker tự giao lại */ }
    return;
  }
  const correlationId = m.properties.correlationId ?? msg?.correlation_id;
  const ctx = { messageId, jobId, attemptNo: att.attemptNo, correlationId };
  log('RECEIVED', { job_id: jobId, message_id: messageId, correlation_id: correlationId, attempt_no: att.attemptNo, used: att.used, redelivered, marked_crashed: att.crashed || undefined });

  if (att.exhausted) {
    await safely(ch, m, () => deadLetter(ch, m, ctx, att, { kind: 'TRANSIENT', code: 'ATTEMPTS_EXHAUSTED', detail: `đã dùng hết ${config.maxAttempts} lượt (tính cả các lần worker sập)` }, { noAttemptRow: true }));
    return;
  }

  try {
    const outcome = await processMessage(ctx, msg, att.id);
    ch.ack(m); // bước 7
    log(outcome === 'SUCCEEDED' ? 'ACKED' : 'ACKED_DUPLICATE', { job_id: jobId, message_id: messageId, attempt_no: att.attemptNo });
  } catch (err) {
    await safely(ch, m, () => onFailure(ch, m, ctx, att, err));
  }
}

// Bước 1 + 2: một transaction riêng, commit NGAY để nếu worker chết thì vẫn còn dấu vết.
async function openAttempt(messageId, jobId, redelivered) {
  return tx(async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1::text))', [messageId]); // đánh số lần xử lý tuần tự theo message
    let crashed = 0;
    if (redelivered) {
      const r = await c.query(
        `UPDATE processing_attempts
            SET outcome = 'CRASHED', finished_at = clock_timestamp(),
                error_detail = 'Lần xử lý bị ngắt giữa chừng (worker chết), broker giao lại message'
          WHERE message_id = $1 AND outcome IS NULL`, [messageId]);
      crashed = r.rowCount;
    }
    // Quy tắc 5 + QĐ-18: đếm trong DB; trần tính từ lần replay gần nhất; lần CRASHED cũng tính.
    const { rows: [cnt] } = await c.query(
      `SELECT count(*)::int AS total,
              (count(*) FILTER (WHERE started_at > COALESCE(
                  (SELECT max(replayed_at) FROM replays WHERE message_id = $1), '-infinity')))::int AS since
         FROM processing_attempts WHERE message_id = $1`, [messageId]);
    if (cnt.since >= config.maxAttempts) return { exhausted: true, attemptNo: cnt.total, used: cnt.since, crashed };
    const { rows: [a] } = await c.query(
      `INSERT INTO processing_attempts (message_id, job_id, attempt_no, worker_id, redelivered)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, attempt_no`,
      [messageId, jobId, cnt.total + 1, WORKER, redelivered]);
    return { id: a.id, attemptNo: a.attempt_no, used: cnt.since + 1, crashed, exhausted: false };
  });
}

// Bước 3 → 6. Trả 'SUCCEEDED' hoặc 'DUPLICATE'; lỗi thì ném ra để onFailure phân loại.
async function processMessage(ctx, msg, attemptId) {
  if (!msg || !Number.isInteger(msg.job_id)) throw new PermanentError('INVALID_MESSAGE', 'Message không phải JSON hợp lệ hoặc thiếu job_id');

  const { rows: [job] } = await pool.query(
    `SELECT j.id, j.video_id, j.version, j.status, j.options, v.has_audio,
            COALESCE(to_jsonb(j)->>'input_transcript',v.transcript) AS transcript,
            COALESCE(to_jsonb(j)->>'input_source_url',to_jsonb(v)->>'source_url') AS source_url
       FROM jobs j JOIN videos v ON v.id = j.video_id WHERE j.id = $1`, [msg.job_id]);
  if (!job) throw new PermanentError('JOB_NOT_FOUND', `Không có job ${msg.job_id}`);

  // Bước 3 (quy tắc 3): quyết định dựa trên trạng thái job trong DB, KHÔNG dựa trên cờ redelivered.
  if (job.status !== 'QUEUED') return finishDuplicate(attemptId, ctx, `job ${job.id} đã ${job.status} từ trước`);

  // Bước 4: "tách âm thanh" và "chuyển giọng nói thành văn bản" được giả lập bằng hai cột của bảng videos.
  if (!job.has_audio) throw new PermanentError('NO_AUDIO', `Video ${job.video_id} không có âm thanh, không tách được audio`);
  const text = job.transcript;

  // Bước 5
  await marker('before_llm_call', ctx);
  const summary = await summarize({ job_id: job.id, video_id: job.video_id, version: job.version, text, source_url: job.source_url, options: job.options });
  await marker('after_llm_before_commit', ctx);

  // Bước 6: một transaction duy nhất, DB không bao giờ ở trạng thái nửa vời.
  try {
    await tx(async (c) => {
      const upd = await c.query(
        `UPDATE jobs SET status = 'DONE', done_at = clock_timestamp(), last_error_type = NULL
          WHERE id = $1 AND status = 'QUEUED'`, [job.id]);
      if (upd.rowCount === 0) throw new AlreadyDone('job không còn QUEUED lúc commit');
      await c.query('INSERT INTO summaries (job_id, content) VALUES ($1, $2)', [job.id, summary]); // UNIQUE(job_id)
      // Quy tắc 8: chỉ cập nhật bản hiện tại khi version mới hơn; DB đã có bản mới hơn thì không dòng nào đổi.
      await c.query(
        `UPDATE videos SET current_version = $1, current_job_id = $2
          WHERE id = $3 AND current_version < $1`, [job.version, job.id, job.video_id]);
      await c.query(`UPDATE processing_attempts SET outcome = 'SUCCEEDED', finished_at = clock_timestamp() WHERE id = $1`, [attemptId]);
    });
  } catch (err) {
    // Hai bản sao cùng message chạy song song: lớp chặn thứ hai (UPDATE … WHERE status='QUEUED' hoặc UNIQUE).
    if (err instanceof AlreadyDone || err.code === '23505') return finishDuplicate(attemptId, ctx, err.message);
    throw err;
  }
  log('COMMITTED', { job_id: job.id, video_id: job.video_id, version: job.version, message_id: ctx.messageId, correlation_id: ctx.correlationId });

  await marker('after_commit_before_ack', ctx);
  return 'SUCCEEDED';
}

async function finishDuplicate(attemptId, ctx, reason) {
  await pool.query(
    `UPDATE processing_attempts SET outcome = 'DUPLICATE', finished_at = clock_timestamp(), error_detail = $2 WHERE id = $1`,
    [attemptId, reason]);
  log('DUPLICATE', { job_id: ctx.jobId, message_id: ctx.messageId, correlation_id: ctx.correlationId, reason });
  return 'DUPLICATE';
}

// ---------------------------------------------------------------------------------------------
// Xử lý lỗi (phần C)
// ---------------------------------------------------------------------------------------------
async function onFailure(ch, m, ctx, att, err) {
  const c = classify(err);
  log('FAILED', { job_id: ctx.jobId, message_id: ctx.messageId, correlation_id: ctx.correlationId, attempt_no: att.attemptNo, used: att.used, kind: c.kind, code: c.code });

  if (c.kind === 'TRANSIENT' && att.used < config.maxAttempts) {
    // QĐ-16: ghi DB → publish bản sao sang queue retry đúng mức, chờ confirm → ack bản gốc.
    // KHÔNG nack(requeue): message phải thật sự chờ 1, 3, 9 giây (quy tắc 4).
    await pool.query(
      `UPDATE processing_attempts SET outcome = 'TRANSIENT_ERROR', finished_at = clock_timestamp(),
              error_type = $2, error_code = $3, error_detail = $4 WHERE id = $1`,
      [att.id, c.kind, c.code, c.detail]);
    const delay = config.retryDelaysMs[Math.min(att.used, config.retryDelaysMs.length) - 1];
    const queue = retryQueueName(delay);
    await publishConfirm(ch, queue, m.content, copyProps(m, { 'x-last-error': c.code, 'x-attempts': att.attemptNo }), config.confirmTimeoutMs);
    ch.ack(m);
    log('RETRY_SCHEDULED', { job_id: ctx.jobId, message_id: ctx.messageId, correlation_id: ctx.correlationId, queue, delay_ms: delay });
    return;
  }
  await deadLetter(ch, m, ctx, att, c);
}

// QĐ-17: transaction (lần xử lý + job DEAD_LETTERED) → publish DLQ có confirm → ack.
// Thứ tự này đúng như slide mô tả khoảng hở 2.
async function deadLetter(ch, m, ctx, att, c, { noAttemptRow = false } = {}) {
  await tx(async (cl) => {
    if (!noAttemptRow) {
      await cl.query(
        `UPDATE processing_attempts SET outcome = $2, finished_at = clock_timestamp(),
                error_type = $3, error_code = $4, error_detail = $5 WHERE id = $1`,
        [att.id, c.kind === 'TRANSIENT' ? 'TRANSIENT_ERROR' : 'PERMANENT_ERROR', c.kind, c.code, c.detail]);
    }
    if (ctx.jobId !== null) {
      await cl.query(`UPDATE jobs SET status = 'DEAD_LETTERED', last_error_type = $2 WHERE id = $1 AND status = 'QUEUED'`, [ctx.jobId, c.code]);
    }
  });
  const headers = {
    'x-error-type': c.kind,
    'x-error-code': c.code,
    'x-error-detail': c.detail,
    'x-attempts': att.attemptNo,
    'x-attempts-since-replay': att.used,
    'x-reason': c.kind === 'PERMANENT' ? 'PERMANENT_ERROR' : 'MAX_ATTEMPTS',
    'x-correlation-id': m.properties.correlationId ?? null,
    'x-worker-id': WORKER,
    'x-dead-lettered-at': new Date().toISOString(),
  };
  await publishConfirm(ch, DLQ, m.content, copyProps(m, headers), config.confirmTimeoutMs);
  ch.ack(m);
  log('DEAD_LETTERED', { job_id: ctx.jobId, message_id: ctx.messageId, correlation_id: ctx.correlationId, code: c.code, attempts: att.attemptNo });
}

// Giữ nguyên message_id, correlation_id khi chép message sang queue khác. Bỏ x-death do broker tự thêm.
function copyProps(m, extraHeaders) {
  const headers = { ...(m.properties.headers ?? {}), ...extraHeaders };
  for (const k of Object.keys(headers)) if (k === 'x-death' || k.startsWith('x-first-death') || k.startsWith('x-last-death')) delete headers[k];
  return {
    messageId: m.properties.messageId,
    correlationId: m.properties.correlationId,
    type: m.properties.type,
    contentType: m.properties.contentType ?? 'application/json',
    headers,
  };
}

// Nếu chính việc xử lý lỗi cũng hỏng (DB hoặc broker sập), không ack: chờ 2 s rồi trả message về queue.
async function safely(ch, m, fn) {
  try {
    await fn();
  } catch (err) {
    log('FAILURE_HANDLING_ERROR', { error: err.message });
    await sleep(2000);
    try { ch.nack(m, false, true); } catch { /* channel đã đóng: broker tự giao lại */ }
  }
}

// ---------------------------------------------------------------------------------------------
// Nhịp tim (QĐ-10) và khởi động
// ---------------------------------------------------------------------------------------------
async function heartbeat() {
  try {
    await pool.query(
      `INSERT INTO worker_heartbeats (worker_id, last_seen) VALUES ($1, clock_timestamp())
       ON CONFLICT (worker_id) DO UPDATE SET last_seen = EXCLUDED.last_seen`, [WORKER]);
  } catch (err) {
    log('HEARTBEAT_FAILED', { error: err.message });
  }
}

log('STARTING', { worker: WORKER, prefetch: config.prefetch, max_attempts: config.maxAttempts, retry_delays_ms: config.retryDelaysMs.join(','), pause_at: config.pauseAt ?? '-' });
heartbeat();
setInterval(heartbeat, config.heartbeatMs);
broker.start();

process.on('SIGTERM', async () => {
  log('SHUTDOWN', { signal: 'SIGTERM' });
  await broker.stop();
  await pool.end().catch(() => {});
  process.exit(0);
});
