import { spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile, open, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { config } from '../../webhook/shared/config.js';
import { tx } from '../../webhook/shared/db.js';
import { scenarios } from './scenarios.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
export const runtimeRoot = path.resolve(process.env.WEBHOOK_DEMO_RUNTIME_ROOT || path.join(root, '.runtime', 'webhook-demo'));
const artifactsRoot = path.join(root, 'evidence', 'webhook-demo', 'runs');
const lockPath = path.join(runtimeRoot, 'run.lock');
const latestPath = path.join(runtimeRoot, 'latest.json');
const isAlive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const allowedId = (value) => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const fileFor = (id) => { if (!allowedId(id)) throw Object.assign(new Error('INVALID_RUN_ID'), { status: 400 }); return path.join(artifactsRoot, id, 'run.json'); };
const dbUrl = (role) => `postgres://${role}:local-lab-${role.replaceAll('_', '-')}@127.0.0.1:55433/${role}`;

export function demoConfiguration(env = process.env, active = config) {
  const settings = {
    senderPort: Number(env.WEBHOOK_DEMO_SENDER_PORT || 3110),
    receiverPort: Number(env.WEBHOOK_DEMO_RECEIVER_PORT || 3210),
    senderDb: env.WEBHOOK_DEMO_SENDER_DATABASE_URL || dbUrl('webhook_demo_sender'),
    receiverDb: env.WEBHOOK_DEMO_RECEIVER_DATABASE_URL || dbUrl('webhook_demo_receiver'),
  };
  const ports = [settings.senderPort, settings.receiverPort];
  if (ports.some((port) => !Number.isInteger(port) || port < 1024 || port > 65535)
    || new Set(ports).size !== 2 || ports.some((port) => [active.senderPort, active.receiverPort, 3000, 4000].includes(port))) {
    throw new Error('Demo ports must be distinct loopback ports, separate from active APIs');
  }
  for (const [url, role] of [[settings.senderDb, 'webhook_demo_sender'], [settings.receiverDb, 'webhook_demo_receiver']]) {
    const parsed = new URL(url);
    if (!['postgres:', 'postgresql:'].includes(parsed.protocol) || parsed.pathname !== `/${role}` || decodeURIComponent(parsed.username) !== role
      || [active.senderDb, active.receiverDb].some((value) => new URL(value).pathname === parsed.pathname)) {
      throw new Error('Demo database and role must be isolated: ' + role);
    }
  }
  return settings;
}

export async function provisionDemoDatabases(settings = demoConfiguration()) {
  const admin = new pg.Client({ connectionString: process.env.WEBHOOK_ADMIN_DATABASE_URL || 'postgres://webhook_admin:local-lab-admin@127.0.0.1:55433/postgres', connectionTimeoutMillis: 4000 });
  await admin.connect();
  try {
    for (const role of ['webhook_demo_sender', 'webhook_demo_receiver']) {
      if (!(await admin.query('SELECT 1 FROM pg_roles WHERE rolname=$1', [role])).rowCount) {
        await admin.query(`CREATE ROLE ${role} LOGIN PASSWORD 'local-lab-${role.replaceAll('_', '-')}'`);
      }
      if (!(await admin.query('SELECT 1 FROM pg_database WHERE datname=$1', [role])).rowCount) await admin.query(`CREATE DATABASE ${role} OWNER ${role}`);
      await admin.query(`REVOKE CONNECT ON DATABASE ${role} FROM PUBLIC`);
    }
  } finally { await admin.end(); }
  for (const [side, url] of [['sender', settings.senderDb], ['receiver', settings.receiverDb]]) {
    const pool = new pg.Pool({ connectionString: url, connectionTimeoutMillis: 4000 });
    try {
      await tx(pool, async (client) => client.query(await readFile(new URL(`../../webhook/db/${side}.sql`, import.meta.url), 'utf8')));
    } finally { await pool.end(); }
  }
}

async function readJson(file) {
  for (let i = 0; i < 5; i++) {
    try { return JSON.parse(await readFile(file, 'utf8')); }
    catch (error) {
      if (error.code === 'ENOENT') return null;
      if (!(error instanceof SyntaxError) || i === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 15));
    }
  }
}
async function writeJson(file, value) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(value, null, 2) + '\n');
}
export async function readRun(id) { return readJson(fileFor(id)); }
export async function readLatestRun() {
  const latest = await readJson(latestPath);
  return latest ? readRun(latest.run_id) : null;
}
export async function unlock(runId) {
  const lock = await readJson(lockPath);
  if (lock?.run_id === runId) await unlink(lockPath);
}
export async function acquire(runId) {
  await mkdir(runtimeRoot, { recursive: true });
  for (let n = 0; n < 2; n++) {
    try {
      const handle = await open(lockPath, 'wx');
      await handle.writeFile(JSON.stringify({ run_id: runId, owner_pid: process.pid }));
      await handle.close();
      return;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const current = await readJson(lockPath);
      if (current && (isAlive(current.child_pid) || isAlive(current.owner_pid))) {
        throw Object.assign(new Error('RUN_ALREADY_ACTIVE'), { status: 409, run_id: current.run_id });
      }
      await unlink(lockPath);
    }
  }
  throw Object.assign(new Error('RUN_ALREADY_ACTIVE'), { status: 409 });
}
async function runChild(record, settings) {
  const file = fileFor(record.run_id);
  let child, log;
  try {
    await provisionDemoDatabases(settings);
    const serviceRuntime = path.join(runtimeRoot, 'services');
    await mkdir(serviceRuntime, { recursive: true });
    log = await open(path.join(path.dirname(file), 'harness.log'), 'w');
    child = spawn(process.execPath, [path.join(root, 'scripts', 'webhook', 'evidence.js'), '--case', record.scenario_id], {
      cwd: root, windowsHide: true, stdio: ['ignore', log.fd, log.fd], env: {
        ...process.env,
        WEBHOOK_SENDER_PORT: String(settings.senderPort), WEBHOOK_RECEIVER_PORT: String(settings.receiverPort),
        WEBHOOK_SENDER_DATABASE_URL: settings.senderDb, WEBHOOK_RECEIVER_DATABASE_URL: settings.receiverDb,
        WEBHOOK_SECRET: await demoSecret(), WEBHOOK_RUNTIME_DIR: serviceRuntime,
        WEBHOOK_EVIDENCE_DIR: path.dirname(file), WEBHOOK_DEMO_RUN_FILE: file,
        WEBHOOK_DEMO_RUN_ID: record.run_id, WEBHOOK_DEMO_ISOLATED: '1', WEBHOOK_DEMO_CHILD: '1',
      },
    });
    await new Promise((resolve, reject) => { child.once('spawn', resolve); child.once('error', reject); });
    await writeJson(lockPath, { run_id: record.run_id, owner_pid: process.pid, child_pid: child.pid });
    const code = await new Promise((resolve, reject) => { child.once('exit', resolve); child.once('error', reject); });
    const result = await readRun(record.run_id);
    if (!result || result.status === 'RUNNING' || (code !== 0 && result.status === 'PASS')) {
      throw new Error(`Harness exited before complete evidence (exit ${code}). See harness.log.`);
    }
  } catch (error) {
    const result = await readRun(record.run_id) || record;
    result.status = 'BLOCKED'; result.passed = false; result.error = error.message;
    result.phase = 'Chưa chạy được: ' + error.message; result.finished_at = new Date().toISOString();
    result.timeline.push({ sequence: result.timeline.length + 1, at: result.finished_at, component: 'harness', action: result.phase, status: 'ERROR', outcome: 'ERROR', type: 'blocked' });
    await writeJson(file, result);
  } finally {
    if (log) await log.close();
    await unlock(record.run_id);
  }
}

export async function demoSecret() {
  await mkdir(runtimeRoot, { recursive: true });
  const file = path.join(runtimeRoot, 'secret');
  try { return (await readFile(file, 'utf8')).trim(); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const value = randomBytes(32).toString('hex');
  await writeFile(file, value, { mode: 0o600 });
  return value;
}

export async function withDemoLock(fn) {
  const id = randomUUID();
  await acquire(id);
  try { return await fn(); } finally { await unlock(id); }
}

export async function startDemoRun(scenarioId) {
  const scenario = scenarios.find((entry) => entry.id === scenarioId);
  if (!scenario) throw Object.assign(new Error('UNKNOWN_SCENARIO'), { status: 400 });
  const settings = demoConfiguration();
  const runId = randomUUID();
  await acquire(runId);
  const record = { run_id: runId, id: scenarioId, scenario_id: scenarioId, title: scenario.title,
    status: 'RUNNING', passed: false, phase: 'Chuẩn bị môi trường demo riêng', started_at: new Date().toISOString(),
    timeline: [], snapshots: [], checks: [], responses: [], kills: [], processes: {}, process_events: [],
    environment: { isolated: true, sender_port: settings.senderPort, receiver_port: settings.receiverPort,
      databases: ['webhook_demo_sender', 'webhook_demo_receiver'] } };
  record.timeline.push({ sequence: 1, at: record.started_at, component: 'harness', action: record.phase, status: 'RUNNING', outcome: 'RUNNING', type: 'prepare' });
  try {
    await writeJson(fileFor(runId), record);
    await writeJson(latestPath, { run_id: runId });
  } catch (error) { await unlock(runId); throw error; }
  void runChild(record, settings).catch((error) => console.error('demo runner persistence failure', error.message));
  return { run_id: runId, scenario_id: scenarioId, status: 'RUNNING', status_url: `/admin/demo/runs/${runId}` };
}
