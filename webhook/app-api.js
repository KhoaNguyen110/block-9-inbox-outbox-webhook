import { tx } from './shared/db.js';

const positiveId = (value) => /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) > 0;
const sourceJobId = (job) => `J-MQ-${job.message_id}`;

function videoShape(video) {
  return { ...video, id: video.id || video.video_id, video_id: video.video_id || video.id,
    latest_version: video.latest_version ?? video.last_version ?? 0,
    current_version: video.current_version ?? 0,
    status: video.status || video.latest_status || 'NOT_STARTED' };
}

// Same-origin browser facade. URLs are service configuration, never user input.
// Registering/reading a video never submits a summary or delivers a webhook.
export function mountAppApi(server, { senderDb, completeJob,
  summaryBase = process.env.SUMMARY_API_URL || 'http://127.0.0.1:3000',
  receiverBase = process.env.WEBHOOK_RECEIVER_URL || `http://127.0.0.1:${process.env.WEBHOOK_RECEIVER_PORT || 3200}`,
  fetchImpl = fetch } = {}) {
  async function upstream(method, route, body) {
    try {
      const response = await fetchImpl(new URL(route, summaryBase), {
        method, headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(8000),
        body: body === undefined ? undefined : JSON.stringify(body), redirect: 'error',
      });
      const data = await response.json();
      return { status: response.status, body: data };
    } catch {
      return { status: 503, body: { error: 'SUMMARY_SERVICE_UNAVAILABLE', message: 'Dịch vụ tóm tắt chưa sẵn sàng. Hãy khởi động stack bằng npm run up.' } };
    }
  }
  const forward = (res, response) => res.status(response.status).json(response.body);
  async function inboxes() {
    try {
      const response = await fetchImpl(new URL('/admin/snapshot', receiverBase), { signal: AbortSignal.timeout(2000), redirect: 'error' });
      if (!response.ok) return new Map();
      const data = await response.json();
      return new Map((data.inbox || []).map((entry) => [entry.event_id, entry]));
    } catch { return new Map(); }
  }
  async function deliveryFor(job) {
    const event = (await senderDb.query('SELECT event_id,status,replay_round,created_at,delivered_at FROM outbox WHERE job_id=$1', [sourceJobId(job)])).rows[0];
    if (!event) return { status: 'NOT_SENT', event_id: null, inbox_status: null };
    const inbox = (await inboxes()).get(event.event_id);
    return { ...event, inbox_status: inbox?.status || null, received_at: inbox?.received_at || null, processed_at: inbox?.processed_at || null };
  }
  server.get('/app/capabilities', async (_req, res) => {
    const result = await upstream('GET', '/capabilities');
    forward(res, result);
  });
  server.get('/app/videos', async (_req, res) => {
    const result = await upstream('GET', '/videos');
    if (result.status !== 200) return forward(res, result);
    const rows = result.body.videos || result.body.items || [];
    res.json({ ...result.body, videos: rows.map(videoShape) });
  });
  server.post('/app/videos', async (req, res) => {
    const result = await upstream('POST', '/videos', req.body || {});
    if (![200, 201].includes(result.status)) return forward(res, result);
    const row = result.body.video || result.body;
    res.status(result.status).json({ ...result.body, video: videoShape(row) });
  });
  server.post('/app/summaries', async (req, res) => {
    // One upstream submission, no buffering or automatic retry of a publish.
    forward(res, await upstream('POST', '/summaries', req.body || {}));
  });
  server.get('/app/videos/:video_id/versions', async (req, res) => {
    const result = await upstream('GET', `/videos/${encodeURIComponent(req.params.video_id)}/versions`);
    if (result.status !== 200) return forward(res, result);
    const versions = result.body.versions || [];
    const ids = versions.filter((v) => v.message_id).map(sourceJobId);
    let events = [];
    if (ids.length) events = (await senderDb.query('SELECT job_id,event_id,status,replay_round,created_at,delivered_at FROM outbox WHERE job_id=ANY($1::text[])', [ids])).rows;
    const byJob = new Map(events.map((event) => [event.job_id, event]));
    const received = events.length ? await inboxes() : new Map();
    res.json({ ...result.body, video: videoShape(result.body.video || { video_id: req.params.video_id }),
      versions: versions.map((job) => {
        const event = byJob.get(sourceJobId(job));
        return { ...job, delivery: event ? { ...event, inbox_status: received.get(event.event_id)?.status || null } : { status: 'NOT_SENT', event_id: null, inbox_status: null } };
      }) });
  });
  server.get('/app/summaries/:job_id', async (req, res) => {
    if (!positiveId(req.params.job_id)) return res.status(400).json({ error: 'INVALID_JOB_ID' });
    forward(res, await upstream('GET', `/summaries/${req.params.job_id}`));
  });
  server.get('/app/summaries/:job_id/delivery', async (req, res) => {
    if (!positiveId(req.params.job_id)) return res.status(400).json({ error: 'INVALID_JOB_ID' });
    const result = await upstream('GET', `/summaries/${req.params.job_id}`);
    if (result.status !== 200) return forward(res, result);
    res.json(await deliveryFor(result.body));
  });
  server.post('/app/summaries/:job_id/deliver', async (req, res) => {
    if (!positiveId(req.params.job_id)) return res.status(400).json({ error: 'INVALID_JOB_ID' });
    const result = await upstream('GET', `/summaries/${req.params.job_id}`);
    if (result.status !== 200) return forward(res, result);
    const job = result.body;
    if (job.status !== 'DONE' || typeof job.summary !== 'string' || !job.summary.trim()) {
      return res.status(409).json({ error: 'SUMMARY_NOT_DONE', message: 'Chờ bản tóm tắt hoàn tất trước khi giao qua webhook.' });
    }
    if (typeof job.message_id !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(job.message_id)
      || typeof job.video_id !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(job.video_id)
      || !Number.isSafeInteger(job.version) || job.version <= 0) {
      return res.status(502).json({ error: 'INVALID_SOURCE_RESULT' });
    }
    const importedId = sourceJobId(job);
    let imported;
    try {
      imported = await tx(senderDb, async (client) => {
        const version = (await client.query('SELECT job_id FROM jobs WHERE video_id=$1 AND version=$2', [job.video_id, job.version])).rows[0];
        if (version && version.job_id !== importedId) return { conflict: true, existing_job_id: version.job_id };
        await client.query('INSERT INTO jobs(job_id,video_id,version,summary) VALUES($1,$2,$3,$4) ON CONFLICT(job_id) DO NOTHING',
          [importedId, job.video_id, job.version, job.summary]);
        const saved = (await client.query('SELECT * FROM jobs WHERE job_id=$1', [importedId])).rows[0];
        return { conflict: saved.video_id !== job.video_id || saved.version !== job.version || saved.summary !== job.summary };
      });
    } catch (error) {
      if (error.code !== '23505') throw error;
      imported = { conflict: true };
    }
    if (imported.conflict) return res.status(409).json({ error: 'VERSION_CONFLICT',
      message: 'Version này đã có dữ liệu khác trong Sender. Hãy chọn hoặc tạo một version mới.', existing_job_id: imported.existing_job_id });
    const completed = await completeJob(importedId);
    if (completed.status !== 200) return forward(res, completed);
    res.json({ ...completed.body, source_job_id: job.job_id, delivery: await deliveryFor(job) });
  });
}
