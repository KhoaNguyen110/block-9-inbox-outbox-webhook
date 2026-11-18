// mock-llm: LLM giả (QĐ-21). Không gọi LLM thật, không cần API key.
// - Độ trễ cấu hình được.
// - Luật lỗi khớp theo video_id / version / job_id: 429 N lần, 503 kéo dài, timeout, hoặc chỉ đổi độ trễ.
// - Đếm MỌI lời gọi, kể cả lời gọi bị trả lỗi (F2 cần ra 3, F4 cần ra 4 rồi 5).
import express from 'express';
import { createLogger } from '../../shared/log.js';

const log = createLogger('mock-llm');
const app = express();
app.use(express.json({ limit: '1mb' }));
// Cho phép Swagger UI (phục vụ ở cổng 3000) gọi "Try it out" sang cổng 4000. Chỉ là dịch vụ giả, chỉ mở trên 127.0.0.1.
app.use((req, res, next) => {
  res.set({ 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS', 'Access-Control-Allow-Headers': 'content-type' });
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

const DEFAULT_LATENCY = Number(process.env.LATENCY_MS ?? 300);
const state = { latencyMs: DEFAULT_LATENCY, calls: [], faults: [], nextFaultId: 1 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function matches(rule, req) {
  const m = rule.match ?? {};
  if (m.video_id !== undefined && m.video_id !== req.video_id) return false;
  if (m.version !== undefined && Number(m.version) !== Number(req.version)) return false;
  if (m.job_id !== undefined && Number(m.job_id) !== Number(req.job_id)) return false;
  return true;
}
const hasBudget = (rule) => rule.times === 'always' || rule.times === undefined || rule.used < rule.times;

app.post('/v1/summarize', async (req, res) => {
  const body = req.body ?? {};
  const call = { n: state.calls.length + 1, job_id: body.job_id ?? null, video_id: body.video_id ?? null, version: body.version ?? null, at: new Date().toISOString(), result: 'pending' };
  state.calls.push(call); // đếm trước khi quyết định trả lỗi

  // Luật lỗi đầu tiên còn lượt và khớp với request.
  const fault = state.faults.find((r) => r.type && matches(r, body) && hasBudget(r));
  if (fault) {
    fault.used += 1;
    call.result = fault.type;
    log('FAULT', { type: fault.type, job_id: call.job_id, video_id: call.video_id, version: call.version, used: fault.used });
    if (fault.type === '429') return res.status(429).set('Retry-After', '1').json({ error: 'rate_limited', message: 'Vượt giới hạn số request mỗi phút' });
    if (fault.type === '503') return res.status(503).json({ error: 'overloaded', message: 'Dịch vụ đang quá tải' });
    if (fault.type === '500') return res.status(500).json({ error: 'internal', message: 'Lỗi nội bộ' });
    if (fault.type === '400') return res.status(400).json({ error: 'bad_request', message: 'Request không hợp lệ' });
    if (fault.type === 'timeout') { await sleep(fault.hang_ms ?? 60000); return res.status(504).json({ error: 'timeout' }); }
  }

  const delayRule = state.faults.find((r) => !r.type && r.delay_ms !== undefined && matches(r, body));
  const latency = delayRule ? delayRule.delay_ms : state.latencyMs;
  await sleep(latency);

  const text = String(body.text ?? '');
  const summary = `[mock-llm] Tóm tắt ${body.video_id} (version ${body.version}): ${text.slice(0, 90)}${text.length > 90 ? '…' : ''}`;
  call.result = 'ok';
  call.latency_ms = latency;
  log('SUMMARIZED', { job_id: call.job_id, video_id: call.video_id, version: call.version, latency_ms: latency, call_no: call.n });
  res.json({ summary, model: 'mock-llm-1', tokens: Math.ceil(text.length / 4) + 40 });
});

// ---- quản trị cho test và demo ----
app.get('/admin/calls', (req, res) => {
  const byJob = {};
  for (const c of state.calls) byJob[c.job_id] = (byJob[c.job_id] ?? 0) + 1;
  if (req.query.job_id !== undefined) {
    const id = Number(req.query.job_id);
    return res.json({ job_id: id, count: state.calls.filter((c) => Number(c.job_id) === id).length });
  }
  res.json({ total: state.calls.length, by_job: byJob, calls: state.calls });
});

app.get('/admin/faults', (_req, res) => res.json(state.faults));
app.post('/admin/faults', (req, res) => {
  const rule = { id: state.nextFaultId++, used: 0, ...req.body };
  if (rule.type !== undefined) rule.type = String(rule.type);
  state.faults.push(rule);
  log('FAULT_ADDED', { id: rule.id, type: rule.type, times: rule.times, delay_ms: rule.delay_ms, match: JSON.stringify(rule.match ?? {}) });
  res.status(201).json(rule);
});
app.delete('/admin/faults', (_req, res) => {
  state.faults = [];
  log('FAULTS_CLEARED');
  res.json({ ok: true });
});

app.post('/admin/config', (req, res) => {
  if (req.body?.latency_ms !== undefined) state.latencyMs = Number(req.body.latency_ms);
  log('CONFIG', { latency_ms: state.latencyMs });
  res.json({ latency_ms: state.latencyMs });
});

app.post('/admin/reset', (_req, res) => {
  state.calls = [];
  state.faults = [];
  state.latencyMs = DEFAULT_LATENCY;
  log('RESET');
  res.json({ ok: true, latency_ms: state.latencyMs });
});

app.get('/health', (_req, res) => res.json({ status: 'ok', latency_ms: state.latencyMs, calls: state.calls.length, faults: state.faults.length }));

const port = Number(process.env.PORT ?? 4000);
app.listen(port, '0.0.0.0', () => log('LISTENING', { port, latency_ms: state.latencyMs }));
