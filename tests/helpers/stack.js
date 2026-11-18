// Công cụ dùng chung cho test tự động và script demo: gọi API, đọc DB, đếm message, điều khiển container.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const execFileP = promisify(execFile);
pg.types.setTypeParser(20, (v) => Number(v));

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const API = 'http://127.0.0.1:3000';
export const MOCK = 'http://127.0.0.1:4000';
export const MGMT = 'http://127.0.0.1:15672';
export const QUEUES = ['summaries', 'summaries.retry.1s', 'summaries.retry.3s', 'summaries.retry.9s', 'summaries.dlq'];
const MGMT_AUTH = 'Basic ' + Buffer.from('app:app').toString('base64');

export const db = new pg.Pool({ connectionString: 'postgres://app:app@127.0.0.1:55432/app', max: 4 });
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- docker compose ----
export async function compose(args, env = {}) {
  try {
    const { stdout, stderr } = await execFileP('docker', ['compose', ...args], { cwd: ROOT, env: { ...process.env, ...env }, maxBuffer: 50e6 });
    return `${stdout}${stderr}`.trim();
  } catch (err) {
    throw new Error(`docker compose ${args.join(' ')} thất bại: ${err.stderr || err.message}`);
  }
}

// ---- HTTP ----
async function http(method, url, body, headers = {}) {
  const started = performance.now();
  const res = await fetch(url, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, body: json, ms: Math.round((performance.now() - started) * 10) / 10 };
}
export const api = {
  get: (p) => http('GET', API + p),
  post: (p, b, h) => http('POST', API + p, b, h),
};
export const mock = {
  get: (p) => http('GET', MOCK + p),
  post: (p, b) => http('POST', MOCK + p, b),
  del: (p) => http('DELETE', MOCK + p),
  fault: (rule) => http('POST', MOCK + '/admin/faults', rule),
  clearFaults: () => http('DELETE', MOCK + '/admin/faults'),
  latency: (ms) => http('POST', MOCK + '/admin/config', { latency_ms: ms }),
  calls: async (jobId) => (await http('GET', `${MOCK}/admin/calls${jobId === undefined ? '' : `?job_id=${jobId}`}`)).body,
};

// ---- Đếm message ----
// Dùng `rabbitmqctl list_queues` (hỏi thẳng các queue process, số liệu tức thời) thay cho management API:
// số liệu của management API với queue đang rảnh có thể cũ hàng chục giây, làm snapshot sai.
export async function queueStats() {
  const out0 = await compose(['exec', '-T', '-u', 'rabbitmq', 'rabbitmq', 'rabbitmqctl', 'list_queues', '-q', '--formatter', 'json',
    'name', 'messages_ready', 'messages_unacknowledged', 'consumers']);
  const list = JSON.parse(out0.slice(out0.indexOf('[')));
  const out = {};
  for (const name of QUEUES) {
    const q = list.find((x) => x.name === name);
    out[name] = { ready: q?.messages_ready ?? 0, unacked: q?.messages_unacknowledged ?? 0, consumers: q?.consumers ?? 0 };
  }
  return out;
}

export async function purgeQueues() {
  for (const name of QUEUES) {
    await fetch(`${MGMT}/api/queues/%2F/${encodeURIComponent(name)}/contents`, { method: 'DELETE', headers: { authorization: MGMT_AUTH } });
  }
}

// ---- chờ ----
export async function waitFor(fn, { timeout = 30000, interval = 200, desc = 'điều kiện' } = {}) {
  const deadline = Date.now() + timeout;
  let last;
  for (;;) {
    try { last = await fn(); if (last) return last; } catch (err) { last = err.message; }
    if (Date.now() > deadline) throw new Error(`Hết ${timeout / 1000} s mà chưa đạt: ${desc} (lần đọc cuối: ${JSON.stringify(last)})`);
    await sleep(interval);
  }
}

export async function jobStatus(id) {
  const { rows } = await db.query('SELECT status FROM jobs WHERE id = $1', [id]);
  return rows[0]?.status;
}
export const waitJob = (id, status, timeout = 30000) =>
  waitFor(async () => (await jobStatus(id)) === status, { timeout, desc: `job ${id} chuyển sang ${status}` });

export async function waitConsumers(n, timeout = 30000) {
  return waitFor(async () => (await queueStats()).summaries.consumers === n, { timeout, desc: `queue summaries có ${n} consumer` });
}

export async function waitBrokerReadyInApi(timeout = 40000) {
  return waitFor(async () => (await api.get('/health')).body.broker === 'ok', { timeout, desc: 'API nối lại được broker' });
}

export async function waitLog(service, pattern, { timeout = 30000 } = {}) {
  return waitFor(async () => {
    const out = await compose(['logs', '--no-color', '--no-log-prefix', service]);
    return out.split('\n').find((l) => l.includes(pattern));
  }, { timeout, interval: 300, desc: `log ${service} có "${pattern}"` });
}

// ---- reset: mỗi ca chạy trên dữ liệu mới (QĐ-24) ----
export async function reset({ workers = 2, latencyMs } = {}) {
  await compose(['start', 'rabbitmq']);
  await waitFor(async () => { await queueStats(); return true; }, { timeout: 60000, desc: 'RabbitMQ sẵn sàng' });
  await waitFor(async () => (await fetch(`${MGMT}/api/overview`, { headers: { authorization: MGMT_AUTH } })).ok, { timeout: 60000, desc: 'RabbitMQ management API sẵn sàng' });
  await waitBrokerReadyInApi();
  // Đưa hai worker về cấu hình chuẩn (không marker). Compose chỉ tạo lại container nếu cấu hình khác.
  await compose(['up', '-d', '--no-deps', 'worker1', 'worker2'], { W1_PAUSE_AT: '', W2_PAUSE_AT: '' });
  await purgeQueues();
  await db.query('TRUNCATE replays, processing_attempts, summaries, jobs, videos RESTART IDENTITY CASCADE');
  await db.query(await readFile(new URL('../../data/seed.sql', import.meta.url), 'utf8'));
  await mock.post('/admin/reset');
  if (latencyMs !== undefined) await mock.latency(latencyMs);
  if (workers < 2) await compose(['stop', 'worker2']);
  if (workers < 1) await compose(['stop', 'worker1']);
  await waitFor(async () => {
    const q = await queueStats();
    return q.summaries.consumers === workers && QUEUES.every((n) => q[n].ready === 0 && q[n].unacked === 0);
  }, { timeout: 40000, interval: 300, desc: `mọi queue trống và queue summaries có ${workers} consumer` });
}

// ---- snapshot: một hàm dùng cho cả kiểm tra lẫn xuất bằng chứng (QĐ-25) ----
export async function snapshot({ settle = true } = {}) {
  if (settle) await sleep(300); // để ack vừa gửi kịp tới broker
  const q = (sql) => db.query(sql).then((r) => r.rows);
  const jobs = await q(`SELECT id, video_id, version, status, last_error_type, message_id, correlation_id, created_at, done_at FROM jobs ORDER BY id`);
  const summaries = await q(`SELECT s.job_id, j.video_id, j.version, left(s.content, 70) AS content FROM summaries s JOIN jobs j ON j.id = s.job_id ORDER BY s.job_id`);
  const attempts = await q(`SELECT job_id, message_id, attempt_no, worker_id, redelivered, started_at, finished_at, outcome, error_code
                              FROM processing_attempts ORDER BY job_id NULLS LAST, attempt_no`);
  const replays = await q(`SELECT message_id, job_id, replayed_at FROM replays ORDER BY id`);
  const videos = await q(`SELECT id, last_version, current_version, current_job_id FROM videos WHERE last_version > 0 ORDER BY id`);
  let queues = null;
  try { queues = await queueStats(); } catch { queues = null; } // broker đang dừng (F6)
  let llm = null;
  try { const c = await mock.calls(); llm = { total: c.total, by_job: c.by_job }; } catch { llm = null; }
  return { at: new Date().toISOString(), jobs, summaries, attempts, replays, videos, queues, llm };
}

// Tiện ích đọc snapshot
export const outcomes = (snap, jobId) => snap.attempts.filter((a) => a.job_id === jobId).map((a) => a.outcome);
export const llmCalls = (snap, jobId) => (jobId === undefined ? snap.llm?.total : snap.llm?.by_job?.[jobId] ?? 0);
export const qReady = (snap, name = 'summaries') => snap.queues?.[name]?.ready;
export const qUnacked = (snap, name = 'summaries') => snap.queues?.[name]?.unacked;
export const allQueuesEmpty = (snap) => !!snap.queues && QUEUES.every((n) => snap.queues[n].ready === 0 && snap.queues[n].unacked === 0);

// Khoảng cách (giây) giữa lúc kết thúc lần n và lúc bắt đầu lần n+1 của một job.
export function retryGaps(snap, jobId) {
  const a = snap.attempts.filter((x) => x.job_id === jobId).sort((x, y) => x.attempt_no - y.attempt_no);
  const gaps = [];
  for (let i = 1; i < a.length; i++) {
    if (!a[i - 1].finished_at) continue;
    gaps.push(Math.round((new Date(a[i].started_at) - new Date(a[i - 1].finished_at)) / 10) / 100);
  }
  return gaps;
}
