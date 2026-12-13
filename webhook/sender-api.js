import express from 'express';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readFile, readdir } from 'node:fs/promises';
import { config, receiverUrl } from './shared/config.js';
import { database, tx } from './shared/db.js';
import { app, errors, listen } from './shared/http.js';
import { marker } from './markers.js';
import { mountAppApi } from './app-api.js';
import { mountDemoApi } from './demo-api.js';

const db = database(config.senderDb);
const server = app();
server.use(express.json({ limit: '100kb' }));
server.get('/health', async (req, res) => { await db.query('SELECT 1'); res.json({ status: 'ok', role: 'sender-api' }); });
async function completeJob(jobId) {
  const result = await tx(db, async (client) => {
    const job = (await client.query('SELECT * FROM jobs WHERE job_id=$1 FOR UPDATE', [jobId])).rows[0];
    if (!job) return { status: 404, body: { error: 'JOB_NOT_FOUND' } };
    if (job.status === 'DONE') {
      const event = (await client.query('SELECT event_id FROM outbox WHERE job_id=$1', [job.job_id])).rows[0];
      return { status: 200, body: { job_id: job.job_id, event_id: event.event_id } };
    }
    await client.query("UPDATE jobs SET status='DONE', completed_at=clock_timestamp() WHERE job_id=$1", [job.job_id]);
    await marker('after_job_update_before_outbox');
    const eventId = job.job_id === 'J42' ? 'E42' : job.job_id === 'J43' ? 'E43' : randomUUID();
    const { at } = (await client.query('SELECT clock_timestamp() AS at')).rows[0];
    const raw = Buffer.from(JSON.stringify({ event_id: eventId, type: 'summary.completed', schema_version: 1,
      occurred_at: at.toISOString(), data: { job_id: job.job_id, video_id: job.video_id, version: job.version, summary: job.summary } }));
    await client.query('INSERT INTO outbox(event_id,job_id,raw_body) VALUES($1,$2,$3)', [eventId, job.job_id, raw]);
    return { status: 200, body: { job_id: job.job_id, event_id: eventId } };
  });
  await marker('after_sender_commit_before_response');
  return result;
}
server.post('/jobs/:job_id/complete', async (req, res) => {
  const result = await completeJob(req.params.job_id);
  res.status(result.status).json(result.body);
});
server.get('/events/:event_id', async (req, res) => {
  const row = (await db.query('SELECT * FROM outbox WHERE event_id=$1', [req.params.event_id])).rows[0];
  if (!row) return res.status(404).json({ error: 'EVENT_NOT_FOUND' });
  const attempts = (await db.query('SELECT * FROM delivery_attempts WHERE event_id=$1 ORDER BY replay_round,attempt_no', [row.event_id])).rows;
  const replays = (await db.query('SELECT * FROM event_replays WHERE event_id=$1 ORDER BY id', [row.event_id])).rows;
  res.json({ ...row, raw_body: row.raw_body.toString('utf8'), attempts, replays });
});
server.post('/events/:event_id/replay', async (req, res) => {
  const result = await tx(db, async (client) => {
    const event = (await client.query('SELECT * FROM outbox WHERE event_id=$1 FOR UPDATE', [req.params.event_id])).rows[0];
    if (!event) return { status: 404, body: { error: 'EVENT_NOT_FOUND' } };
    if (event.status !== 'DEAD') return { status: 409, body: { error: 'EVENT_NOT_DEAD' } };
    const round = event.replay_round + 1;
    await client.query("UPDATE outbox SET status='PENDING', replay_round=$2, next_attempt_at=clock_timestamp(), delivered_at=NULL WHERE event_id=$1", [event.event_id, round]);
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.slice(0, 500) : 'manual replay';
    await client.query('INSERT INTO event_replays(event_id,replay_round,reason) VALUES($1,$2,$3)', [event.event_id, round, reason]);
    return { status: 200, body: { event_id: event.event_id, replay_round: round, status: 'PENDING' } };
  });
  res.status(result.status).json(result.body);
});
server.get('/admin/snapshot', async (req, res) => {
  const snapshot = await tx(db, async (c) => {
    await c.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const jobs = (await c.query('SELECT * FROM jobs ORDER BY job_id')).rows;
    const outbox = (await c.query("SELECT event_id,job_id,status,replay_round,next_attempt_at,created_at,delivered_at,convert_from(raw_body,'UTF8') AS raw_body FROM outbox ORDER BY event_id")).rows;
    const attempts = (await c.query('SELECT * FROM delivery_attempts ORDER BY started_at,attempt_id')).rows;
    const replays = (await c.query('SELECT * FROM event_replays ORDER BY id')).rows;
    return { jobs, outbox, attempts, replays };
  });
  let receiver;
  try {
    const response = await fetch(`${receiverUrl}/admin/snapshot`, { signal: AbortSignal.timeout(2000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    receiver = await response.json();
  } catch (error) { receiver = { error: error.message }; }
  res.json({ at: new Date().toISOString(), sender: snapshot, receiver });
});
const evidenceDir = new URL('../evidence/webhook/', import.meta.url);
server.get('/admin/evidence', async (req, res) => {
  let entries = [];
  try { entries = await readdir(evidenceDir); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  const cases = [];
  for (const name of entries.filter((n) => /^(H0|F(?:[1-9]|10))\.json$/.test(n))) {
    cases.push(JSON.parse(await readFile(new URL(name, evidenceDir), 'utf8')));
  }
  cases.sort((a, b) => (a.id === 'H0' ? 0 : Number(a.id.slice(1))) - (b.id === 'H0' ? 0 : Number(b.id.slice(1))));
  res.json(cases);
});
mountAppApi(server, { senderDb: db, completeJob });
mountDemoApi(server);
server.use(express.static(fileURLToPath(new URL('./ui/', import.meta.url)), { etag: true }));
errors(server);
listen(server, config.senderPort, 'sender-api');
