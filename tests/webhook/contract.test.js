// Transport contract probes use a real relay, real DB, and an external HTTP fault server.
// The H0–F10 harness separately verifies the actual receiver and projection.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';
import { roles, start, stop, wait, root } from '../../scripts/webhook/runtime.js';
import { config } from '../../webhook/shared/config.js';
import { database } from '../../webhook/shared/db.js';

const db = database(config.senderDb);
let faultServer, trap, records = [], observations;
async function closeFault() {
  if (!faultServer) return;
  const server = faultServer; faultServer = null;
  server.closeAllConnections(); await new Promise((resolve) => server.close(resolve));
}
async function fault(handler) {
  faultServer = createServer(handler);
  await new Promise((resolve) => faultServer.listen(config.receiverPort, '127.0.0.1', resolve));
}
async function reset() {
  await stop('relay'); await closeFault();
  await db.query('TRUNCATE event_replays,delivery_attempts,outbox,jobs RESTART IDENTITY CASCADE');
  await db.query(await readFile(new URL('../../webhook/db/fixture.sql', import.meta.url), 'utf8'));
}
async function complete() {
  const response = await fetch(`http://127.0.0.1:${config.senderPort}/jobs/J42/complete`, { method: 'POST' });
  return { status: response.status, body: await response.json() };
}
async function eventStatus(status) {
  await wait(async () => (await db.query("SELECT status FROM outbox WHERE event_id='E42'")).rows[0]?.status === status, status);
}
const attempts = async () => (await db.query('SELECT * FROM delivery_attempts ORDER BY started_at')).rows;
async function scenario(name, fn) {
  observations = {};
  try { await reset(); await fn(); records.push({ name, passed: true, observations }); }
  catch (error) { records.push({ name, passed: false, error: error.message, observations }); throw error; }
}
before(async () => {
  for (const role of roles) await stop(role);
  await start('sender-api');
});
after(async () => {
  await stop('relay'); await closeFault();
  if (trap) { trap.closeAllConnections(); await new Promise((resolve) => trap.close(resolve)); }
  const output = path.join(root, 'evidence', 'webhook');
  await mkdir(output, { recursive: true });
  await writeFile(path.join(output, 'CONTRACT.json'), JSON.stringify({ at: new Date().toISOString(), records }, null, 2) + '\n');
  // Leave a usable H0 demo, restoring all four processes after transport probes.
  await reset();
  const receiver = database(config.receiverDb);
  await receiver.query('TRUNCATE video_summaries,inbox RESTART IDENTITY CASCADE');
  await receiver.end();
  for (const role of roles) await start(role);
  await complete(); await eventStatus('DELIVERED');
  await db.end();
});
test('redirect responses are DEAD; relay never follows Location', () => scenario('redirect', async () => {
  let redirectsFollowed = 0;
  trap = createServer((req, res) => { redirectsFollowed++; req.resume(); res.writeHead(202); res.end(); });
  await new Promise((resolve) => trap.listen(0, '127.0.0.1', resolve));
  await fault((req, res) => { req.resume(); res.writeHead(302, { Location: `http://127.0.0.1:${trap.address().port}/trap` }); res.end(); });
  await complete(); await start('relay'); await eventStatus('DEAD');
  const rows = await attempts();
  observations = { redirectsFollowed, attempts: rows };
  assert.equal(redirectsFollowed, 0);
  assert.deepEqual(rows.map((a) => [a.outcome, a.http_status]), [['REJECTED', 302]]);
}));
test('401 is terminal after one attempt; concurrent replay grants one new round', () => scenario('terminal-401-and-replay', async () => {
  await fault((req, res) => { req.resume(); res.writeHead(401); res.end(); });
  await complete(); await start('relay'); await eventStatus('DEAD'); await stop('relay');
  assert.deepEqual((await attempts()).map((a) => [a.outcome, a.http_status]), [['REJECTED', 401]]);
  const original = (await db.query('SELECT raw_body FROM outbox')).rows[0].raw_body;
  const replay = () => fetch(`http://127.0.0.1:${config.senderPort}/events/E42/replay`, { method: 'POST' });
  const statuses = (await Promise.all([replay(), replay()])).map((r) => r.status).sort();
  const after = (await db.query('SELECT * FROM outbox')).rows[0];
  observations = { statuses, replay_round: after.replay_round, attempts: await attempts() };
  assert.deepEqual(statuses, [200, 409]);
  assert.equal(after.replay_round, 2);
  assert.deepEqual(after.raw_body, original);
  assert.equal((await db.query('SELECT * FROM event_replays')).rowCount, 1);
}));
test('429 Retry-After delays next attempt at least the requested two seconds', () => scenario('retry-after', async () => {
  let calls = 0;
  await fault((req, res) => {
    req.resume(); calls++;
    res.writeHead(calls === 1 ? 429 : 202, calls === 1 ? { 'Retry-After': '2' } : {}); res.end();
  });
  await complete(); await start('relay'); await eventStatus('DELIVERED');
  const rows = await attempts();
  const gap = new Date(rows[1].started_at) - new Date(rows[0].finished_at);
  observations = { calls, gap_ms: gap, attempts: rows };
  assert.equal(calls, 2); assert.ok(gap >= 2000);
  assert.deepEqual(rows.map((a) => [a.outcome, a.http_status]), [['RETRYABLE', 429], ['ACKNOWLEDGED', 202]]);
}));
test('relay aborts a stalled HTTP request after two seconds and persists retryable result', () => scenario('timeout', async () => {
  await fault((req) => req.resume());
  await complete(); await start('relay');
  await wait(async () => (await attempts())[0]?.outcome === 'RETRYABLE', 'timeout persisted');
  await stop('relay');
  const row = (await attempts())[0];
  const elapsed = new Date(row.finished_at) - new Date(row.started_at);
  observations = { elapsed_ms: elapsed, attempt: row };
  assert.equal(row.http_status, null); assert.match(row.detail, /TimeoutError/);
  assert.ok(elapsed >= 1900 && elapsed < 4000);
}));
test('connection failure is retryable and recovered from durable pending outbox', () => scenario('connection-failure', async () => {
  await complete(); await start('relay');
  await wait(async () => (await attempts())[0]?.outcome === 'RETRYABLE', 'network failure persisted');
  await stop('relay');
  await fault((req, res) => { req.resume(); res.writeHead(202); res.end(); });
  await start('relay'); await eventStatus('DELIVERED');
  const rows = await attempts(); observations = { attempts: rows };
  assert.deepEqual(rows.map((a) => [a.outcome, a.http_status]), [['RETRYABLE', null], ['ACKNOWLEDGED', 202]]);
}));
test('concurrent completion is idempotent and DB rejects raw-body mutation', () => scenario('concurrent-complete', async () => {
  const responses = await Promise.all(Array.from({ length: 5 }, complete));
  observations = { responses };
  assert.deepEqual(responses, Array(5).fill({ status: 200, body: { job_id: 'J42', event_id: 'E42' } }));
  assert.equal((await db.query('SELECT * FROM outbox')).rowCount, 1);
  await assert.rejects(db.query("UPDATE outbox SET raw_body=convert_to('{}','UTF8')"), /immutable/);
}));
test('database roles cannot connect to the other logical database', () => scenario('db-isolation', async () => {
  for (const [url, target] of [[config.senderDb, 'webhook_receiver'], [config.receiverDb, 'webhook_sender']]) {
    const other = new URL(url); other.pathname = `/${target}`;
    const client = new pg.Client({ connectionString: other.href });
    await assert.rejects(client.connect(), (error) => { observations[target] = error.code; return error.code === '42501'; });
    await client.end();
  }
}));
test('loopback admin API rejects a foreign Host and a cross-origin mutation', () => scenario('local-admin-boundary', async () => {
  const base = `http://127.0.0.1:${config.senderPort}`;
  // Node fetch rewrites Host; use the HTTP client to put the adversarial header on the wire.
  const foreignHost = await new Promise((resolve, reject) => {
    const req = request(`${base}/admin/snapshot`, { headers: { Host: 'attacker.example' } }, (res) => {
      res.resume(); res.on('end', () => resolve({ status: res.statusCode }));
    });
    req.on('error', reject); req.end();
  });
  const foreignOrigin = await fetch(`${base}/jobs/J42/complete`, { method: 'POST', headers: { Origin: 'https://attacker.example' } });
  observations = { host_status: foreignHost.status, origin_status: foreignOrigin.status };
  assert.equal(foreignHost.status, 403); assert.equal(foreignOrigin.status, 403);
}));
