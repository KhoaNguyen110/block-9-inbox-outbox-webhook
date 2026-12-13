import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { tx } from './shared/db.js';
import { demoConfiguration, provisionDemoDatabases, runtimeRoot, demoSecret, withDemoLock } from '../scripts/webhook/demo-runner.js';

const exec = promisify(execFile);
const root = fileURLToPath(new URL('../', import.meta.url));
const roles = ['sender-api', 'relay', 'receiver-api', 'receiver-worker'];
const serviceRuntime = path.join(runtimeRoot, 'services');
const historyFile = path.join(runtimeRoot, 'manual.jsonl');
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
async function processInfo(role) {
  let saved;
  try { saved = JSON.parse(await readFile(path.join(serviceRuntime, `${role}.json`), 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  return { role, pid: saved?.pid || null, running: Boolean(saved && alive(saved.pid)), started_at: saved?.started_at || null };
}
async function assertOwned(role) {
  const info = await processInfo(role);
  if (!info.running) return;
  const script = path.join(root, 'webhook', `${role}.js`);
  let command;
  if (process.platform === 'win32') {
    command = (await exec('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `(Get-CimInstance Win32_Process -Filter "ProcessId = ${Number(info.pid)}").CommandLine`], { windowsHide: true })).stdout;
  } else command = await readFile(`/proc/${info.pid}/cmdline`, 'utf8');
  if (!command.toLowerCase().includes(script.toLowerCase())) throw Object.assign(new Error('PID_STALE_OR_NOT_OWNED'), { status: 409 });
}
async function log(component, action, status, data = {}) {
  await mkdir(runtimeRoot, { recursive: true });
  await appendFile(historyFile, JSON.stringify({ at: new Date().toISOString(), component, action, status, ...data }) + '\n');
}
async function history() {
  try { return (await readFile(historyFile, 'utf8')).trim().split('\n').filter(Boolean).map((line) => JSON.parse(line)).slice(-100); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
}
async function control(role, action) {
  await assertOwned(role);
  const settings = demoConfiguration();
  await exec(process.execPath, [path.join(root, 'scripts/webhook/control.js'), action === 'kill' ? 'stop' : 'start', role], {
    cwd: root, windowsHide: true, timeout: 40000, maxBuffer: 2e6,
    env: { ...process.env, WEBHOOK_SENDER_PORT: String(settings.senderPort), WEBHOOK_RECEIVER_PORT: String(settings.receiverPort),
      WEBHOOK_SENDER_DATABASE_URL: settings.senderDb, WEBHOOK_RECEIVER_DATABASE_URL: settings.receiverDb,
      WEBHOOK_RUNTIME_DIR: serviceRuntime, WEBHOOK_SECRET: await demoSecret(), WEBHOOK_DEMO_CHILD: '1' },
  });
  const info = await processInfo(role);
  await log(role, action === 'kill' ? 'Kill process (SIGKILL)' : 'Start process', action === 'kill' ? 'ERROR' : 'SUCCESS', { pid: info.pid });
  return info;
}
async function dbSnapshot() {
  const settings = demoConfiguration();
  const sender = new pg.Pool({ connectionString: settings.senderDb, connectionTimeoutMillis: 2000 });
  const receiver = new pg.Pool({ connectionString: settings.receiverDb, connectionTimeoutMillis: 2000 });
  try {
    const s = await tx(sender, async (c) => {
      await c.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
      return { jobs: (await c.query('SELECT * FROM jobs ORDER BY job_id')).rows,
        outbox: (await c.query("SELECT event_id,job_id,status,replay_round,convert_from(raw_body,'UTF8') AS raw_body FROM outbox ORDER BY event_id")).rows,
        attempts: (await c.query('SELECT * FROM delivery_attempts ORDER BY started_at')).rows };
    });
    const r = await tx(receiver, async (c) => {
      await c.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
      return { inbox: (await c.query('SELECT event_id,source,status,received_at,processed_at,payload FROM inbox ORDER BY event_id')).rows,
        video_summaries: (await c.query('SELECT * FROM video_summaries ORDER BY video_id')).rows };
    });
    return { sender: s, receiver: r };
  } finally { await sender.end(); await receiver.end(); }
}
export function mountManualApi(server) {
  if (process.env.WEBHOOK_DEMO_CHILD === '1') return;
  server.get('/admin/demo/manual', async (_req, res) => {
    const processes = await Promise.all(roles.map(processInfo));
    let snapshot, error;
    try { snapshot = await dbSnapshot(); } catch { error = 'Chưa có môi trường demo. Bấm Chuẩn bị demo để bắt đầu.'; }
    res.json({ at: new Date().toISOString(), isolated: true, processes, snapshot: snapshot || null, timeline: await history(), error });
  });
  server.post('/admin/demo/manual/prepare', async (req, res) => {
    await withDemoLock(async () => {
      const settings = demoConfiguration();
      await provisionDemoDatabases(settings);
      if (req.body?.reset === true) {
        for (const role of roles) await control(role, 'kill');
        for (const [url, sql] of [[settings.senderDb, 'TRUNCATE event_replays,delivery_attempts,outbox,jobs RESTART IDENTITY CASCADE'],
          [settings.receiverDb, 'TRUNCATE video_summaries,inbox RESTART IDENTITY CASCADE']]) {
          const c = new pg.Client({ connectionString: url }); await c.connect(); try { await c.query(sql); } finally { await c.end(); }
        }
        await log('database', 'Đặt lại fixture trong hai DB demo riêng', 'WARN');
      }
      const c = new pg.Client({ connectionString: settings.senderDb }); await c.connect();
      try { await c.query(await readFile(new URL('./db/fixture.sql', import.meta.url), 'utf8')); } finally { await c.end(); }
      for (const role of roles) if (!(await processInfo(role)).running) await control(role, 'start');
    });
    res.json({ status: 'READY' });
  });
  server.post('/admin/demo/manual/services/:role/:action', async (req, res) => {
    if (!roles.includes(req.params.role) || !['start', 'kill'].includes(req.params.action)) return res.status(400).json({ error: 'INVALID_SERVICE_ACTION' });
    res.json(await withDemoLock(() => control(req.params.role, req.params.action)));
  });
  server.post('/admin/demo/manual/complete/:job_id', async (req, res) => {
    if (!['J42', 'J43'].includes(req.params.job_id)) return res.status(400).json({ error: 'INVALID_FIXTURE' });
    await withDemoLock(async () => {
      const settings = demoConfiguration(); let response, body;
      try {
        response = await fetch(`http://127.0.0.1:${settings.senderPort}/jobs/${req.params.job_id}/complete`, { method: 'POST', signal: AbortSignal.timeout(4000) });
        body = await response.json();
      } catch { await log('client', 'Không kết nối được Sender API', 'ERROR'); return res.status(503).json({ error: 'SENDER_STOPPED', message: 'Sender API đang tắt. Hãy bấm Start rồi gửi lại.' }); }
      await log('client', `POST complete ${req.params.job_id} → HTTP ${response.status}`, response.ok ? 'SUCCESS' : 'ERROR', { response: body });
      res.status(response.status).json(body);
    });
  });
}
