import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { config } from '../../webhook/shared/config.js';
import { database, tx } from '../../webhook/shared/db.js';
import { sign, hash } from '../../webhook/shared/security.js';
import { roles, start as startProcess, stop as stopProcess, wait, waitMarker, secret, root } from './runtime.js';
import { createJournal } from './live-evidence.js';
import path from 'node:path';

const sender = database(config.senderDb), receiver = database(config.receiverDb);
const senderUrl = `http://127.0.0.1:${config.senderPort}`;
const receiverUrl = `http://127.0.0.1:${config.receiverPort}`;
const key = await secret();
const outDir = process.env.WEBHOOK_EVIDENCE_DIR || path.join(root, 'evidence', 'webhook');
await mkdir(outDir, { recursive: true });
let current, stub;
const journal = createJournal(() => current);
let liveTimer, observing = false, lastLiveState;
async function stop(role) {
  await journal.scanLogs();
  const info = await stopProcess(role);
  if (current) {
    current.processes[role] = { role, pid: info?.pid, running: false, status: 'STOPPED' };
    journal.event(role, 'Dừng process', 'WARN', { type: 'process_stop', pid: info?.pid });
  }
  return info;
}
async function start(role, env = {}) {
  const processInfo = await startProcess(role, env);
  current?.process_events.push({ action: 'start', command: `npm run webhook:start -- ${role}`, role,
    pid: processInfo.pid, at: processInfo.started_at, marker: env.WEBHOOK_PAUSE_AT || null });
  if (current) {
    current.processes[role] = { role, pid: processInfo.pid, running: true, status: 'RUNNING' };
    journal.event(role, 'Khởi động process và chờ sẵn sàng', 'SUCCESS', { type: 'process_start', pid: processInfo.pid });
  }
  return processInfo;
}
async function http(base, method, route, body) {
  const request = { method, url: base + route, request_body: body };
  if (method !== 'GET') journal.event(base === senderUrl ? 'client' : 'harness', `${method} ${route}`, 'RUNNING', { type: 'http_request', ...request });
  try {
    const response = await fetch(base + route, { method, headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10000) });
    const result = { ...request, status: response.status, body: await response.json() };
    if (method !== 'GET') journal.event(base === senderUrl ? 'sender-api' : 'receiver-api', `HTTP ${result.status}: ${method} ${route}`, result.status >= 400 ? 'ERROR' : 'SUCCESS', { type: 'http_response', http_status: result.status, ...request });
    return result;
  } catch (error) {
    if (method !== 'GET') journal.event(base === senderUrl ? 'client' : 'harness', 'Kết nối đóng trước khi nhận response', 'ERROR', { type: 'http_error', detail: error.message, ...request });
    return { ...request, status: null, error: error.message };
  }
}
const sget = (p) => http(senderUrl, 'GET', p);
const rget = (p) => http(receiverUrl, 'GET', p);
const complete = (id = 'J42') => http(senderUrl, 'POST', `/jobs/${id}/complete`, {});
const replay = () => http(senderUrl, 'POST', '/events/E42/replay', { reason: 'F8 recovery after four 503 responses' });
function check(label, observed, expected) {
  current.checks.push({ label, expected, observed, ok: isDeepStrictEqual(observed, expected) });
  journal.event('assertion', label, isDeepStrictEqual(observed, expected) ? 'SUCCESS' : 'ERROR', { type: 'assertion', expected, observed });
}
function response(label, value) { current.responses.push({ at: new Date().toISOString(), label, ...value }); journal.persist(); return value; }
async function snapshot(label, live = false) {
  const s = await tx(sender, async (c) => {
    await c.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
    return {
      jobs: (await c.query('SELECT * FROM jobs ORDER BY job_id')).rows,
      outbox: (await c.query("SELECT event_id,job_id,status,replay_round,convert_from(raw_body,'UTF8') AS raw_body,next_attempt_at,created_at,delivered_at FROM outbox ORDER BY event_id")).rows,
      attempts: (await c.query('SELECT * FROM delivery_attempts ORDER BY started_at,attempt_id')).rows,
      replays: (await c.query('SELECT * FROM event_replays ORDER BY id')).rows,
    };
  });
  const r = await tx(receiver, async (c) => {
    await c.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
    return { inbox: (await c.query('SELECT source,event_id,status,body_sha256,payload,received_at,processed_at FROM inbox ORDER BY event_id')).rows,
      video_summaries: (await c.query('SELECT * FROM video_summaries ORDER BY video_id')).rows };
  });
  const snap = { label, at: new Date().toISOString(), sender: s, receiver: r };
  const state = JSON.stringify([s, r]);
  if (live && state === lastLiveState) return snap;
  lastLiveState = state;
  current.snapshots.push(snap);
  journal.observeRows(snap);
  if (!live) journal.event('database', label, 'SUCCESS', { type: 'snapshot', snapshot_index: current.snapshots.length - 1 });
  journal.persist();
  return snap;
}
async function reset() {
  if (stub) { await closeStub(); }
  for (const role of roles) await stop(role);
  await sender.query('TRUNCATE event_replays,delivery_attempts,outbox,jobs RESTART IDENTITY CASCADE');
  await receiver.query('TRUNCATE video_summaries,inbox RESTART IDENTITY CASCADE');
  await sender.query(await readFile(new URL('../../webhook/db/fixture.sql', import.meta.url), 'utf8'));
  await start('sender-api');
  await start('receiver-api');
}
async function killAt(role, name) {
  const mark = await waitMarker(role, name);
  const at = new Date().toISOString();
  const proc = await stop(role);
  current.kills.push({ role, marker: mark, command: `process.kill(${proc.pid}, 'SIGKILL')`, signal: 'SIGKILL', at, pid: proc.pid });
  current.processes[role] = { role, pid: proc.pid, running: false, status: 'CRASHED' };
  journal.event(role, 'Kill process thật tại marker', 'ERROR', { type: 'process_kill', marker: name, pid: proc.pid, signal: 'SIGKILL' }, at);
}
async function runConsumers() { await start('receiver-worker'); await start('relay'); }
async function delivered(id = 'E42') {
  return wait(async () => (await sget(`/events/${id}`)).body?.status === 'DELIVERED', `${id} DELIVERED`, 45000);
}
async function processed(id = 'E42') {
  return wait(async () => (await rget(`/inbox/${id}`)).body?.status === 'PROCESSED', `${id} PROCESSED`);
}
async function finalOne() {
  await delivered(); await processed();
  const snap = await snapshot('Final');
  check('Job DONE', snap.sender.jobs.find((j) => j.job_id === 'J42').status, 'DONE');
  check('One outbox DELIVERED', snap.sender.outbox.map((e) => e.status), ['DELIVERED']);
  check('One inbox PROCESSED', snap.receiver.inbox.map((e) => e.status), ['PROCESSED']);
  check('V7 version 1 applied once', snap.receiver.video_summaries.map((v) => [v.video_id, v.version, v.applied_count]), [['V7', 1, 1]]);
  return snap;
}
async function rawEvent() { return (await sender.query("SELECT raw_body FROM outbox WHERE event_id='E42'")).rows[0].raw_body; }
async function sendRaw(raw, { timestamp = String(Math.floor(Date.now() / 1000)), signature, headers = {} } = {}) {
  const signed = signature ?? sign(key, timestamp, raw);
  const request = { method: 'POST', url: `${receiverUrl}/webhooks/summaries`, request_body: raw.toString('utf8'),
    request_headers: { 'X-Webhook-Timestamp': timestamp, 'X-Webhook-Signature': signed, ...headers } };
  journal.event('client', 'Gửi webhook có chữ ký', 'RUNNING', { type: 'http_request', ...request });
  const result = await fetch(`${receiverUrl}/webhooks/summaries`, { method: 'POST', body: raw, signal: AbortSignal.timeout(5000),
    headers: { 'Content-Type': 'application/json', 'X-Webhook-Timestamp': timestamp,
      'X-Webhook-Signature': signed, 'X-Delivery-Attempt': 'harness', ...headers } });
  const value = { ...request, status: result.status, body: await result.json() };
  journal.event('receiver-api', `Webhook trả HTTP ${result.status}`, result.status >= 400 ? 'ERROR' : 'SUCCESS', { type: 'http_response', http_status: result.status });
  return value;
}
async function closeStub() {
  const server = stub;
  stub = null;
  server.closeAllConnections();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}

const plan = [
  ['H0', 'Hoàn tất J42, không fault', async () => {
    await runConsumers();
    const result = response('complete J42', await complete());
    check('Complete returns 200 with stable IDs', [result.status, result.body], [200, { job_id: 'J42', event_id: 'E42' }]);
    check('Repeated complete returns same event', response('complete again', await complete()), result);
    check('Replay a live event returns 409', response('replay live', await replay()).status, 409);
    check('Unknown job returns 404', response('unknown job', await complete('missing')).status, 404);
    const snap = await finalOne();
    check('One acknowledged attempt', snap.sender.attempts.map((a) => [a.outcome, a.http_status]), [['ACKNOWLEDGED', 202]]);
  }],
  ['F1', 'Kill sender trước INSERT outbox', async () => {
    await start('sender-api', { WEBHOOK_PAUSE_AT: 'after_job_update_before_outbox' });
    const pending = complete();
    await waitMarker('sender-api', 'after_job_update_before_outbox');
    const before = await snapshot('At marker: uncommitted job write is invisible');
    check('Before sender commit, job remains READY externally', before.sender.jobs[0].status, 'READY');
    await killAt('sender-api', 'after_job_update_before_outbox');
    check('Client gets no HTTP success', response('killed sender client', await pending).status, null);
    const rolledBack = await snapshot('After kill: transaction rolled back');
    check('Rollback has no outbox', rolledBack.sender.outbox.length, 0);
    check('Rollback keeps job READY', rolledBack.sender.jobs[0].status, 'READY');
    await start('sender-api');
    response('complete after restart', await complete());
    await runConsumers(); await finalOne();
  }],
  ['F2', 'Kill sender sau commit, trước response', async () => {
    await start('sender-api', { WEBHOOK_PAUSE_AT: 'after_sender_commit_before_response' });
    const pending = complete();
    await waitMarker('sender-api', 'after_sender_commit_before_response');
    const committed = await snapshot('At marker: job and outbox already committed');
    check('Job and outbox are durable together', [committed.sender.jobs[0].status, committed.sender.outbox[0].status], ['DONE', 'PENDING']);
    await killAt('sender-api', 'after_sender_commit_before_response');
    check('Client response lost', response('lost complete response', await pending).status, null);
    await start('sender-api');
    check('Repeat returns existing E42', response('retry complete', await complete()).body, { job_id: 'J42', event_id: 'E42' });
    await runConsumers(); await finalOne();
  }],
  ['F3', 'Kill relay sau 2xx, trước DELIVERED', async () => {
    await start('receiver-worker');
    await start('relay', { WEBHOOK_PAUSE_AT: 'after_http_2xx_before_delivery_commit' });
    response('complete', await complete());
    await waitMarker('relay', 'after_http_2xx_before_delivery_commit');
    await processed();
    const before = await snapshot('HTTP 202 received, delivery result not committed');
    check('Attempt is STARTED before kill', before.sender.attempts.map((a) => a.outcome), ['STARTED']);
    check('Outbox still PENDING', before.sender.outbox[0].status, 'PENDING');
    await killAt('relay', 'after_http_2xx_before_delivery_commit');
    await snapshot('After relay crash: STARTED attempt and receiver commit remain durable');
    await start('relay');
    const snap = await finalOne();
    check('Recovery preserves UNKNOWN then ACKNOWLEDGED', snap.sender.attempts.map((a) => a.outcome), ['UNKNOWN', 'ACKNOWLEDGED']);
    check('Redelivery keeps raw bytes', new Set(snap.sender.attempts.map((a) => a.body_sha256)).size, 1);
    await journal.scanLogs();
    const commits = current.timeline.filter((e) => e.type === 'inbox_committed' && e.event_id === 'E42');
    const replies = current.timeline.filter((e) => e.type === 'webhook_response' && e.event_id === 'E42');
    const duplicateSequence = commits.map((e) => e.duplicate);
    check('Receiver logs an initial commit and at least one duplicate acceptance',
      [duplicateSequence.includes(false), duplicateSequence.includes(true)],
      [true, true]);
    const replyStatuses = replies.map((e) => e.http_status);
    check('Relay logs at least two HTTP 202 responses',
      [replyStatuses.length >= 2, replyStatuses.every((status) => status === 202)],
      [true, true]);
  }],
  ['F4', 'Receiver đóng kết nối sau commit inbox', async () => {
    await start('receiver-api', { WEBHOOK_PAUSE_AT: 'after_inbox_commit_before_response', WEBHOOK_MARKER_ACTION: 'disconnect' });
    await runConsumers();
    response('complete', await complete());
    await waitMarker('receiver-api', 'after_inbox_commit_before_response');
    const snap = await snapshot('Connection closed after durable inbox insert');
    check('Inbox exists despite response loss', snap.receiver.inbox.length, 1);
    await start('receiver-api');
    const final = await finalOne();
    check('Transport retry then acknowledged', final.sender.attempts.map((a) => a.outcome), ['RETRYABLE', 'ACKNOWLEDGED']);
    check('First attempt has no HTTP response', final.sender.attempts[0].http_status, null);
  }],
  ['F5', 'Payload sửa, chữ ký sai, timestamp lệch và sai schema', async () => {
    response('complete', await complete());
    const raw = await rawEvent();
    const timestamp = String(Math.floor(Date.now() / 1000));
    const originalSignature = sign(key, timestamp, raw);
    const changed = Buffer.from(raw.toString().replace('phiên bản 1', 'payload altered'));
    check('Tampered body rejected', response('tampered raw body', await sendRaw(changed, { timestamp, signature: originalSignature })).status, 401);
    check('Wrong signature rejected', response('wrong HMAC', await sendRaw(raw, { signature: '0'.repeat(64) })).status, 401);
    for (const offset of [-301, 301]) {
      check(`Timestamp offset ${offset} rejected`, response(`timestamp ${offset}`, await sendRaw(raw, { timestamp: String(Number(timestamp) + offset) })).status, 401);
    }
    check('Malformed timestamp rejected', response('non-integer timestamp', await sendRaw(raw, { timestamp: '1.5' })).status, 401);
    check('Short signature rejected', response('malformed signature', await sendRaw(raw, { signature: '00' })).status, 401);
    check('Signed malformed JSON rejected', response('signed malformed JSON', await sendRaw(Buffer.from('{'))).status, 400);
    const p = JSON.parse(raw);
    const invalid = [null, [], {}, { ...p, type: 'other' }, { ...p, schema_version: 2 }, { ...p, occurred_at: '2026-02-30T00:00:00Z' },
      ...[0, -1, 1.5, '1', null].map((version) => ({ ...p, data: { ...p.data, version } })), { ...p, data: { ...p.data, summary: 42 } }];
    for (let i = 0; i < invalid.length; i++) check(`Invalid schema ${i} rejected`, response(`invalid schema ${i}`, await sendRaw(Buffer.from(JSON.stringify(invalid[i])))).status, 400);
    const snap = await snapshot('All authentication and schema failures');
    check('Rejected requests persist no inbox', snap.receiver.inbox.length, 0);
    check('Rejected requests change no summary', snap.receiver.video_summaries.length, 0);
  }],
  ['F6', '5 bản sao đồng thời; cùng ID khác body', async () => {
    response('complete', await complete());
    const raw = await rawEvent();
    const duplicates = await Promise.all(Array.from({ length: 5 }, () => sendRaw(raw, { headers: { 'X-Webhook-Source': 'attacker' } })));
    duplicates.forEach((r, i) => response(`concurrent duplicate ${i + 1}`, r));
    check('Five simultaneous duplicates accepted', duplicates.map((r) => r.status), [202, 202, 202, 202, 202]);
    const p = JSON.parse(raw); p.data.summary = 'Different signed payload, same event ID';
    check('Same ID, different signed body returns 409', response('conflicting body', await sendRaw(Buffer.from(JSON.stringify(p)))).status, 409);
    const snap = await snapshot('Duplicates deduplicated before worker');
    check('One inbox with configured source', snap.receiver.inbox.map((e) => [e.event_id, e.source, e.status]), [['E42', config.source, 'RECEIVED']]);
    await runConsumers(); await finalOne();
  }],
  ['F7', 'Kill worker trước commit projection', async () => {
    await start('receiver-worker', { WEBHOOK_PAUSE_AT: 'after_projection_write_before_commit' });
    await start('relay');
    response('complete', await complete());
    await waitMarker('receiver-worker', 'after_projection_write_before_commit');
    await delivered();
    const snap = await snapshot('Projection write is uncommitted at marker');
    check('Inbox still RECEIVED', snap.receiver.inbox[0].status, 'RECEIVED');
    check('Uncommitted projection invisible', snap.receiver.video_summaries.length, 0);
    await killAt('receiver-worker', 'after_projection_write_before_commit');
    const rollback = await snapshot('After worker kill: both writes rolled back');
    check('Projection remains absent after kill', rollback.receiver.video_summaries.length, 0);
    check('Inbox remains RECEIVED after kill', rollback.receiver.inbox[0].status, 'RECEIVED');
    await start('receiver-worker'); await finalOne();
  }],
  ['F8', '503 cả 4 lần, rồi replay', async () => {
    await stop('receiver-api');
    let calls = 0;
    stub = createServer((req, res) => { calls++; req.resume(); res.writeHead(503, { 'Content-Type': 'application/json' }); res.end('{"error":"injected before inbox persistence"}'); });
    await new Promise((resolve) => stub.listen(config.receiverPort, '127.0.0.1', resolve));
    await start('relay'); response('complete', await complete());
    await wait(async () => (await sget('/events/E42')).body?.status === 'DEAD', 'four failures then DEAD', 45000);
    const dead = await snapshot('Four 503 attempts exhausted round 1');
    check('Four actual HTTP requests', calls, 4);
    check('Four durable RETRYABLE 503 attempts', dead.sender.attempts.map((a) => [a.outcome, a.http_status]), Array(4).fill(['RETRYABLE', 503]));
    check('No inbox before successful delivery', dead.receiver.inbox.length, 0);
    check('Event DEAD after four attempts', dead.sender.outbox[0].status, 'DEAD');
    for (let i = 1; i < 4; i++) {
      const gap = new Date(dead.sender.attempts[i].started_at) - new Date(dead.sender.attempts[i - 1].finished_at);
      check(`Retry ${i} waits at least ${config.retryMs[i - 1]} ms`, gap >= config.retryMs[i - 1], true);
    }
    const beforeHash = hash(Buffer.from(dead.sender.outbox[0].raw_body));
    await closeStub(); await start('receiver-api'); await start('receiver-worker');
    check('Replay DEAD accepted', response('replay DEAD', await replay()).status, 200);
    const snap = await finalOne();
    check('Replay creates new round, same event', snap.sender.attempts.map((a) => [a.event_id, a.replay_round, a.attempt_no]),
      [['E42', 1, 1], ['E42', 1, 2], ['E42', 1, 3], ['E42', 1, 4], ['E42', 2, 1]]);
    check('Replay preserves raw bytes', hash(Buffer.from(snap.sender.outbox[0].raw_body)), beforeHash);
    check('Replay action audited', snap.sender.replays.map((r) => r.replay_round), [2]);
    check('Replay DELIVERED rejected', response('replay delivered', await replay()).status, 409);
  }],
  ['F9', 'E43 version 2 đến trước E42 version 1', async () => {
    await runConsumers();
    response('complete J43 first', await complete('J43')); await delivered('E43'); await processed('E43');
    await snapshot('Version 2 applied first');
    response('complete J42 second', await complete()); await delivered(); await processed();
    const snap = await snapshot('Older event processed without overwriting version 2');
    check('Both inbox rows PROCESSED', snap.receiver.inbox.map((e) => e.status), ['PROCESSED', 'PROCESSED']);
    check('Version never decreases; applied_count only changes on upgrade', snap.receiver.video_summaries.map((v) => [v.version, v.applied_count, v.event_id]), [[2, 1, 'E43']]);
    check('Both events DELIVERED', snap.sender.outbox.map((e) => e.status), ['DELIVERED', 'DELIVERED']);
  }],
  ['F10', 'Worker tắt, hoàn tất J42', async () => {
    await start('relay'); response('complete', await complete()); await delivered();
    const snap = await snapshot('Delivery acknowledged while worker is stopped');
    check('DELIVERED does not imply PROCESSED', [snap.sender.outbox[0].status, snap.receiver.inbox[0].status], ['DELIVERED', 'RECEIVED']);
    check('No projection until worker runs', snap.receiver.video_summaries.length, 0);
    check('Summary route returns 404', response('summary while worker off', await rget('/videos/V7/summary')).status, 404);
    await start('receiver-worker'); await finalOne();
  }],
];
const caseArg = process.argv.indexOf('--case');
const requestedCase = caseArg >= 0 ? process.argv[caseArg + 1]?.toUpperCase() : undefined;
const selectedPlan = requestedCase ? plan.filter(([id]) => id === requestedCase) : plan;
if (requestedCase && selectedPlan.length !== 1) throw new Error('Unknown scenario: ' + requestedCase);
const results = [];
try {
  for (const [id, title, run] of selectedPlan) {
    current = { id, scenario_id: id, run_id: process.env.WEBHOOK_DEMO_RUN_ID || null, title,
      started_at: new Date().toISOString(), status: 'RUNNING', phase: 'Chuẩn bị fixture và process demo',
      checks: [], responses: [], snapshots: [], kills: [], process_events: [], timeline: [], processes: {} };
    if (process.env.WEBHOOK_DEMO_RUN_FILE) {
      try { const existing = JSON.parse(await readFile(process.env.WEBHOOK_DEMO_RUN_FILE, 'utf8')); current.timeline = existing.timeline || []; }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
    journal.persist();
    console.log(`${id}: ${title}`);
    let scenarioStarted = false;
    try {
      await reset();
      await snapshot('Fixture ready before client request');
      if (process.env.WEBHOOK_DEMO_RUN_FILE) liveTimer = setInterval(async () => {
        if (observing) return;
        observing = true;
        try { await journal.scanLogs(); await snapshot('Live database state', true); }
        catch (error) { current.observation_error = error.message; }
        finally { observing = false; }
      }, 250);
      scenarioStarted = true;
      await run();
    }
    catch (error) {
      current.error = error.stack;
      current.status = scenarioStarted ? 'FAIL' : 'BLOCKED';
      check('Scenario completes without harness error', error.message, null);
      try { await snapshot('Failure snapshot'); } catch (snapshotError) { current.snapshot_error = snapshotError.message; }
    }
    clearInterval(liveTimer);
    await wait(() => !observing, 'live observer finish', 5000);
    await journal.scanLogs();
    current.finished_at = new Date().toISOString();
    current.passed = current.checks.length > 0 && current.checks.every((c) => c.ok);
    if (current.status !== 'BLOCKED') current.status = current.passed ? 'PASS' : 'FAIL';
    current.phase = current.status === 'PASS' ? 'Hoàn tất; mọi assertion đã đạt' : current.error || 'Có assertion chưa đạt';
    journal.persist(); await journal.flush();
    results.push(current);
    await writeFile(path.join(outDir, `${id}.json`), JSON.stringify(current, null, 2) + '\n');
    const md = `# ${id}: ${title}\n\n${current.passed ? 'ĐẠT' : 'CHƯA ĐẠT'} · ${current.started_at}\n\n`
      + '| Phép kiểm | Expected | Observed | Kết quả |\n|---|---|---|---|\n'
      + current.checks.map((c) => `| ${c.label} | ${JSON.stringify(c.expected)} | ${JSON.stringify(c.observed)} | ${c.ok ? 'ĐẠT' : 'CHƯA ĐẠT'} |`).join('\n')
      + `\n\n## Real process kills\n\n\`\`\`json\n${JSON.stringify(current.kills, null, 2)}\n\`\`\`\n\n## Client responses\n\n\`\`\`json\n${JSON.stringify(current.responses, null, 2)}\n\`\`\`\n\n## Both database snapshots\n\n\`\`\`json\n${JSON.stringify(current.snapshots, null, 2)}\n\`\`\`\n`
      + `\n## Process starts\n\n\`\`\`json\n${JSON.stringify(current.process_events, null, 2)}\n\`\`\`\n`
      + (current.error ? `\n## Harness error\n\n\`\`\`\n${current.error}\n\`\`\`\n` : '');
    await writeFile(path.join(outDir, `${id}.md`), md);
    console.log(`  ${current.passed ? 'PASS' : 'FAIL'} ${current.checks.filter((c) => c.ok).length}/${current.checks.length}`);
  }
} finally {
  if (stub) await closeStub();
  for (const role of roles) {
    if (process.env.WEBHOOK_DEMO_ISOLATED === '1') await stop(role);
    else await start(role);
  }
  await sender.end(); await receiver.end();
  await journal.flush();
}
const summary = '# Webhook: H0 và F1–F10\n\nMỗi ca reset fixture riêng. Snapshot hai DB độc lập; không có distributed transaction.\n\n'
  + '| Ca | Tình huống | Expected/observed | Kết quả | Bằng chứng |\n|---|---|---|---|---|\n'
  + results.map((r) => `| ${r.id} | ${r.title} | ${r.checks.filter((c) => c.ok).length}/${r.checks.length} | ${r.passed ? 'ĐẠT' : 'CHƯA ĐẠT'} | [${r.id}.md](${r.id}.md) |`).join('\n') + '\n';
await writeFile(path.join(outDir, 'SUMMARY.md'), summary);
process.exitCode = results.every((r) => r.passed) ? 0 : 1;
