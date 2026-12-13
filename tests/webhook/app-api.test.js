import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { mountAppApi } from '../../webhook/app-api.js';

async function listen(app, t) {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  t.after(() => new Promise((resolve, reject) => {
    server.closeAllConnections(); server.close((error) => error ? reject(error) : resolve());
  }));
  return `http://127.0.0.1:${server.address().port}`;
}

test('library and capabilities are read-only; summary creation requires one explicit POST', async (t) => {
  const source = express(); source.use(express.json());
  let submissions = 0, registrations = 0;
  source.get('/videos', (_req, res) => res.json({ mode: 'mock', items: [{ video_id: 'V7', title: 'Video', last_version: 2, current_version: 1, latest_status: 'DONE' }] }));
  source.get('/capabilities', (_req, res) => res.json({ real_configured: false, mock: true }));
  source.post('/videos', (req, res) => { registrations++; res.status(201).json({ video: { video_id: 'URL_1', source_url: req.body.source_url } }); });
  source.post('/summaries', (req, res) => { submissions++; res.status(202).json({ job_id: 1, video_id: req.body.video_id, version: 1, mode: req.body.options.mode }); });
  const sourceBase = await listen(source, t);
  const app = express(); app.use(express.json());
  mountAppApi(app, { senderDb: { query: () => { throw new Error('read routes must not touch sender data'); } }, summaryBase: sourceBase });
  const base = await listen(app, t);
  const catalog = await (await fetch(base + '/app/videos')).json();
  assert.deepEqual([catalog.videos[0].id, catalog.videos[0].latest_version, catalog.videos[0].current_version, catalog.videos[0].status], ['V7', 2, 1, 'DONE']);
  assert.equal((await (await fetch(base + '/app/capabilities')).json()).real_configured, false);
  assert.equal(submissions, 0); assert.equal(registrations, 0);
  const registration = await fetch(base + '/app/videos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ source_url: 'https://example.com/video' }) });
  assert.equal(registration.status, 201); assert.equal(registrations, 1); assert.equal(submissions, 0);
  const response = await fetch(base + '/app/summaries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ video_id: 'URL_1', options: { mode: 'mock' } }) });
  assert.equal(response.status, 202); assert.equal((await response.json()).mode, 'mock'); assert.equal(submissions, 1);
});

test('a failed source publish remains 503 and is never retried by the facade', async (t) => {
  const source = express(); let calls = 0;
  source.post('/summaries', (_req, res) => { calls++; res.status(503).json({ error: 'broker_unavailable', job_id: 19 }); });
  const sourceBase = await listen(source, t);
  const app = express(); app.use(express.json()); mountAppApi(app, { summaryBase: sourceBase });
  const base = await listen(app, t);
  const response = await fetch(base + '/app/summaries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(response.status, 503); assert.deepEqual(await response.json(), { error: 'broker_unavailable', job_id: 19 }); assert.equal(calls, 1);
});

test('incomplete source result cannot create a sender job or publish a webhook', async (t) => {
  const source = express(); source.get('/summaries/12', (_req, res) => res.json({ job_id: 12, status: 'QUEUED', summary: null }));
  const sourceBase = await listen(source, t);
  const app = express(); app.use(express.json()); let dbCalls = 0, completes = 0;
  mountAppApi(app, { summaryBase: sourceBase, senderDb: { query() { dbCalls++; throw new Error('unexpected write'); } }, completeJob() { completes++; } });
  const base = await listen(app, t);
  const response = await fetch(base + '/app/summaries/12/deliver', { method: 'POST' });
  assert.equal(response.status, 409); assert.equal((await response.json()).error, 'SUMMARY_NOT_DONE'); assert.equal(dbCalls, 0); assert.equal(completes, 0);
  const invalid = await fetch(base + '/app/summaries/abc/deliver', { method: 'POST' });
  assert.equal(invalid.status, 400);
});
