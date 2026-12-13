// API của dịch vụ tóm tắt video.
import express from 'express';
import { randomUUID } from 'node:crypto';
import { mountDocs } from './docs.js';
import { config } from '../../shared/config.js';
import { pool, tx } from '../../shared/db.js';
import { Broker } from '../../shared/amqp.js';
import { MAIN_QUEUE } from '../../shared/topology.js';
import { createLogger } from '../../shared/log.js';
import { summarize } from '../../shared/llm.js';
import { peekDlq, replay } from './replay.js';
import { migrateVideoLibrary, mountVideoLibrary } from './library.js';
import { VideoInputError, readTranscript, youtubeVideoId } from '../../shared/video-url.js';
import { llmCapabilities } from '../../shared/llm.js';

const log = createLogger('api');
await migrateVideoLibrary(tx);
const broker = new Broker({ url: config.amqpUrl, name: 'api', delays: config.retryDelaysMs, log });
broker.start();

const app = express();
app.use(express.json({ limit: '100kb' }));
mountVideoLibrary(app, { pool, transact: tx });

// Tạo job trong MỘT transaction: tăng videos.last_version rồi insert job với version đó (QĐ-06).
// Hai request cùng video đến cùng lúc không thể nhận trùng version (UPDATE khóa dòng video).
async function createJob({ videoId, options, correlationId, mode, transcript }) {
  return tx(async (c) => {
    const { rows: [video] } = await c.query('SELECT * FROM videos WHERE id=$1 FOR UPDATE', [videoId]);
    if (!video) return null;
    const real = options?.mode === 'real';
    let inputTranscript = transcript || video.transcript;
    if (real) {
      // Only human-supplied text or the provider's supported YouTube input is real content.
      inputTranscript = transcript || (video.source_kind === 'transcript' ? video.transcript : '');
      if (!inputTranscript && !(llmCapabilities().supports_youtube_url && youtubeVideoId(video.source_url))) {
        throw new VideoInputError('transcript_required', 'Video này cần bản chép lời để tóm tắt thật.');
      }
    }
    const v = await c.query('UPDATE videos SET last_version = last_version + 1 WHERE id = $1 RETURNING last_version', [videoId]);
    if (v.rowCount === 0) return null;
    const messageId = randomUUID(); // QĐ-08: API sinh message_id một lần, không bao giờ đổi
    const { rows } = await c.query(
      `INSERT INTO jobs (video_id, version, message_id, correlation_id, options, mode, status, input_transcript, input_source_url)
       VALUES ($1, $2, $3, $4, $5, $6, 'QUEUED', $7, $8) RETURNING id, video_id, version, message_id, correlation_id, options, created_at`,
      [videoId, v.rows[0].last_version, messageId, correlationId, options ?? {}, mode, inputTranscript, video.source_url],
    );
    return rows[0];
  });
}

function readInput(req, res) {
  const videoId = req.body?.video_id;
  if (typeof videoId !== 'string' || !videoId) {
    res.status(400).json({ error: 'video_id_required' });
    return null;
  }
  const options = req.body?.options && typeof req.body.options === 'object' ? req.body.options : {};
  if (Array.isArray(options) || !['mock', 'real'].includes(options.mode || 'mock')) {
    res.status(400).json({ error: 'invalid_mode', detail: 'Chọn chế độ mock hoặc real.' });
    return null;
  }
  if (options.mode === 'real' && !llmCapabilities().real_configured) {
    res.status(503).json({ error: 'real_llm_not_configured', detail: 'LLM thật chưa được cấu hình trên server.' });
    return null;
  }
  const transcript = readTranscript(req.body?.transcript);
  const correlationId = req.get('x-correlation-id') || randomUUID();
  return { videoId, options, correlationId, transcript };
}

// ---------------------------------------------------------------------------------------------
// POST /summaries: ghi job QUEUED → publish persistent → chờ publisher confirm → 202. Không confirm thì 503.
// ---------------------------------------------------------------------------------------------
app.post('/summaries', async (req, res) => {
  const input = readInput(req, res);
  if (!input) return;
  const job = await createJob({ ...input, mode: 'queue' });
  if (!job) return res.status(404).json({ error: 'video_not_found', video_id: input.videoId });

  // Message SummarizeVideo: không chứa nội dung video, chỉ chứa mã để tra.
  const message = {
    message_id: job.message_id,
    job_id: job.id,
    video_id: job.video_id,
    version: job.version,
    correlation_id: job.correlation_id,
    created_at: job.created_at,
    options: job.options,
  };
  try {
    await broker.publishJson(MAIN_QUEUE, message, {
      messageId: job.message_id,
      correlationId: job.correlation_id,
      type: 'SummarizeVideo',
      timestamp: Math.floor(Date.now() / 1000),
    }, config.confirmTimeoutMs);
  } catch (err) {
    // Không có confirm thì không được hứa. Job vẫn nằm ở QUEUED mà không có message: khoảng hở 1 (dual-write).
    // KHÔNG xóa job, KHÔNG thử lại trong RAM: F6 cần nhìn thấy khoảng hở này.
    log('PUBLISH_FAILED', { job_id: job.id, message_id: job.message_id, error: err.message });
    return res.status(503).json({
      error: 'broker_unavailable',
      detail: err.message,
      job_id: job.id,
      note: 'Job đã được ghi vào DB nhưng message chưa vào broker (khoảng hở 1). Hãy gửi lại yêu cầu.',
    });
  }
  log('ACCEPTED', { job_id: job.id, message_id: job.message_id, video_id: job.video_id, version: job.version, correlation_id: job.correlation_id });
  res.status(202).location(`/summaries/${job.id}`).json({
    job_id: job.id,
    message_id: job.message_id,
    status: 'QUEUED',
    version: job.version,
    correlation_id: job.correlation_id,
    status_url: `/summaries/${job.id}`,
  });
});

// ---------------------------------------------------------------------------------------------
// V0 (B0): bản đồng bộ để so sánh. Làm hết mọi bước trong request rồi mới trả 200.
// ---------------------------------------------------------------------------------------------
app.post('/v0/summaries', async (req, res) => {
  const started = performance.now();
  const input = readInput(req, res);
  if (!input) return;
  const job = await createJob({ ...input, mode: 'sync' });
  if (!job) return res.status(404).json({ error: 'video_not_found', video_id: input.videoId });
  const { rows: [video] } = await pool.query(`SELECT v.has_audio,
    COALESCE(to_jsonb(j)->>'input_transcript',v.transcript) AS transcript,
    COALESCE(to_jsonb(j)->>'input_source_url',to_jsonb(v)->>'source_url') AS source_url
    FROM jobs j JOIN videos v ON v.id=j.video_id WHERE j.id=$1`, [job.id]);
  if (!video.has_audio) {
    await pool.query(`UPDATE jobs SET status = 'DEAD_LETTERED', last_error_type = 'NO_AUDIO' WHERE id = $1`, [job.id]);
    return res.status(422).json({ error: 'no_audio', job_id: job.id });
  }
  const summary = await summarize({ job_id: job.id, video_id: job.video_id, version: job.version, text: video.transcript, source_url: video.source_url, options: job.options });
  await tx(async (c) => {
    await c.query('INSERT INTO summaries (job_id, content) VALUES ($1, $2)', [job.id, summary]);
    await c.query(`UPDATE jobs SET status = 'DONE', done_at = clock_timestamp() WHERE id = $1`, [job.id]);
    await c.query('UPDATE videos SET current_version = $1, current_job_id = $2 WHERE id = $3 AND current_version < $1', [job.version, job.id, job.video_id]);
  });
  res.json({ job_id: job.id, status: 'DONE', summary, elapsed_ms: Math.round(performance.now() - started) });
});

// ---------------------------------------------------------------------------------------------
// Đọc trạng thái
// ---------------------------------------------------------------------------------------------
app.get('/summaries/:job_id', async (req, res) => {
  const { rows: [job] } = await pool.query(
    `SELECT j.id AS job_id, j.video_id, j.version, j.message_id, j.correlation_id, j.status, j.last_error_type,
            j.created_at, j.done_at, s.content AS summary, COALESCE(j.options->>'mode','mock') AS llm_mode,
            j.input_source_url AS source_url
       FROM jobs j LEFT JOIN summaries s ON s.job_id = j.id WHERE j.id = $1`, [Number(req.params.job_id) || 0]);
  if (!job) return res.status(404).json({ error: 'job_not_found' });
  res.json(job);
});

app.get('/summaries/:job_id/attempts', async (req, res) => {
  const { rows: [job] } = await pool.query('SELECT id, message_id, status FROM jobs WHERE id = $1', [Number(req.params.job_id) || 0]);
  if (!job) return res.status(404).json({ error: 'job_not_found' });
  const { rows: attempts } = await pool.query(
    `SELECT message_id, attempt_no, worker_id, redelivered, started_at, finished_at, outcome, error_type, error_code, error_detail
       FROM processing_attempts WHERE message_id = $1 ORDER BY attempt_no`, [job.message_id]);
  const { rows: replays } = await pool.query('SELECT replayed_at, note FROM replays WHERE message_id = $1 ORDER BY id', [job.message_id]);
  res.json({ job_id: job.id, message_id: job.message_id, status: job.status, attempts, replays });
});

// Bản tóm tắt hiện tại của video: con trỏ current_job_id chỉ được cập nhật khi version mới hơn (quy tắc 8).
app.get('/videos/:video_id/summary', async (req, res) => {
  const { rows: [row] } = await pool.query(
    `SELECT v.id AS video_id, v.current_version AS version, v.current_job_id AS job_id, s.content AS summary, s.created_at
       FROM videos v JOIN summaries s ON s.job_id = v.current_job_id WHERE v.id = $1`, [req.params.video_id]);
  if (!row) return res.status(404).json({ error: 'no_summary_yet', video_id: req.params.video_id });
  res.json(row);
});

// ---------------------------------------------------------------------------------------------
// DLQ và replay (QĐ-19)
// ---------------------------------------------------------------------------------------------
app.get('/admin/dlq', async (_req, res) => {
  if (!broker.ready) return res.status(503).json({ error: 'broker_unavailable' });
  res.json(await peekDlq(broker));
});

app.post('/admin/dlq/:message_id/replay', async (req, res) => {
  const result = await replay(broker, req.params.message_id, { confirmTimeoutMs: config.confirmTimeoutMs, note: req.body?.note });
  if (result.status === 200) log('REPLAYED', { message_id: req.params.message_id, job_id: result.body.job_id });
  res.status(result.status).json(result.body);
});

// ---------------------------------------------------------------------------------------------
// Health (QĐ-10)
// ---------------------------------------------------------------------------------------------
app.get('/health/live', (_req, res) => res.json({ status: 'ok' }));

app.get('/health', async (_req, res) => {
  const out = { api: 'ok', db: 'down', broker: broker.ready ? 'ok' : 'down', mock_llm: 'down', workers: {} };
  try { await pool.query('SELECT 1'); out.db = 'ok'; } catch { /* db down */ }
  try {
    const r = await fetch(`${config.mockLlmUrl}/health`, { signal: AbortSignal.timeout(1500) });
    out.mock_llm = r.ok ? 'ok' : `http_${r.status}`;
  } catch { /* mock down */ }
  if (out.db === 'ok') {
    const { rows } = await pool.query(
      `SELECT worker_id, last_seen, (clock_timestamp() - last_seen) < make_interval(secs => $1) AS alive
         FROM worker_heartbeats ORDER BY worker_id`, [config.workerDeadMs / 1000]);
    for (const w of rows) out.workers[w.worker_id] = { status: w.alive ? 'ok' : 'down', last_seen: w.last_seen };
  }
  const healthy = out.db === 'ok' && out.broker === 'ok' && out.mock_llm === 'ok';
  res.status(healthy ? 200 : 503).json({ status: healthy ? 'ok' : 'degraded', ...out });
});

// ---------------------------------------------------------------------------------------------
// Tài liệu API: OpenAPI 3.1 viết tay (docs/openapi*.yaml) + Swagger UI tại /docs
// ---------------------------------------------------------------------------------------------
mountDocs(app);

app.use((err, _req, res, _next) => {
  log('ERROR', { error: err.message });
  if (err instanceof VideoInputError) return res.status(err.status).json({ error: err.code, detail: err.message });
  res.status(500).json({ error: 'internal_error', detail: err.message });
});

app.listen(config.port, '0.0.0.0', () => log('LISTENING', { port: config.port }));

process.on('SIGTERM', async () => {
  log('SHUTDOWN', { signal: 'SIGTERM' });
  await broker.stop();
  await pool.end().catch(() => {});
  process.exit(0);
});
