// Demonstration adapter: run the existing summary API, then import its committed
// result as a READY sender job. This is an explicit demo step, not a distributed transaction.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';
import path from 'node:path';
import { config } from '../../webhook/shared/config.js';
import { database, tx } from '../../webhook/shared/db.js';
import { start, stop, state, alive, wait, root } from './runtime.js';

const args = process.argv.slice(2);
const automatic = args.includes('--auto');
const videoId = args.find((arg) => !arg.startsWith('--')) || 'V7';
if (!/^[A-Za-z0-9_-]{1,128}$/.test(videoId)) throw new Error('Video ID không hợp lệ');
if (!automatic && !process.stdin.isTTY) throw new Error('Chạy trong terminal tương tác hoặc thêm -- --auto');
const summaryBase = 'http://127.0.0.1:3000';
const senderBase = `http://127.0.0.1:${config.senderPort}`;
const receiverBase = `http://127.0.0.1:${config.receiverPort}`;
const db = database(config.senderDb);
const terminal = automatic ? null : createInterface({ input: process.stdin, output: process.stdout });
const output = path.join(root, 'evidence', 'webhook');
const record = { title: 'Tóm tắt video rồi giao kết quả qua webhook', started_at: new Date().toISOString(),
  video_id: videoId, source_jobs: [], responses: [], snapshots: [], process_events: [], checks: [] };
let managed = false;
async function http(base, method, route, body) {
  const response = await fetch(base + route, { method, signal: AbortSignal.timeout(8000),
    headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const result = { at: new Date().toISOString(), method, url: base + route, status: response.status, body: await response.json() };
  if (method !== 'GET') record.responses.push(result);
  return result;
}
async function get(base, route) {
  const response = await http(base, 'GET', route);
  if (response.status !== 200) throw new Error(`GET ${route}: HTTP ${response.status}`);
  return response.body;
}
async function control(action, role) {
  const info = await (action === 'start' ? start(role) : stop(role));
  record.process_events.push({ action, role, pid: info?.pid, at: new Date().toISOString(), command: `npm run webhook:${action} -- ${role}` });
}
async function snapshot(stage) {
  const data = await get(senderBase, '/admin/snapshot');
  if (data.receiver.error) throw new Error('Receiver snapshot unavailable: ' + data.receiver.error);
  const snap = { stage, ...data };
  record.snapshots.push(snap);
  return snap;
}
function check(label, observed, expected) {
  const ok = JSON.stringify(observed) === JSON.stringify(expected);
  record.checks.push({ label, expected, observed, ok });
  assert.deepEqual(observed, expected, label);
}
async function pause(message) {
  console.log(message);
  if (terminal) await terminal.question(`Mở ${senderBase} và bấm Làm mới. Nhấn Enter để sang bước tiếp theo... `);
}
try {
  const health = await get(summaryBase, '/health');
  if (health.status !== 'ok') throw new Error('Stack tóm tắt chưa sẵn sàng; chạy npm run up');
  await get(senderBase, '/health'); await get(receiverBase, '/health');
  const before = await snapshot('Before demo');
  const sourceVideo = await http(summaryBase, 'GET', `/videos/${encodeURIComponent(videoId)}/summary`);
  if (![200, 404].includes(sourceVideo.status)) throw new Error('Không đọc được version nguồn');
  const targetVersions = before.sender.jobs.filter((j) => j.video_id === videoId).map((j) => j.version);
  const existingProjection = before.receiver.video_summaries.find((v) => v.video_id === videoId);
  const floor = Math.max(0, existingProjection?.version || 0, ...targetVersions);
  const currentSourceVersion = sourceVideo.status === 200 ? sourceVideo.body.version : 0;
  if (floor - currentSourceVersion >= 8) throw new Error('Chênh lệch version quá lớn cho demo. Chọn video khác để tránh tạo quá nhiều job.');
  console.log(`Video ${videoId}; version đã dùng ở phía webhook: ${floor}.`);
  console.log('Bước 1: gọi API tóm tắt, chờ publisher confirm và job DONE (mock-llm của bài cũ).');
  let source;
  for (let n = 0; n < 8; n++) {
    const response = await http(summaryBase, 'POST', '/summaries', { video_id: videoId });
    check('Summary API confirms publication with 202', response.status, 202);
    const created = response.body;
    await wait(async () => {
      source = await get(summaryBase, `/summaries/${created.job_id}`);
      if (source.status === 'DEAD_LETTERED') throw new Error(`Source job ${created.job_id} DEAD_LETTERED`);
      return source.status === 'DONE';
    }, `source job ${created.job_id} DONE`, 45000);
    record.source_jobs.push(source);
    console.log(`  Job ${source.job_id}: DONE, ${videoId} version ${source.version}`);
    if (source.version > floor) break;
    console.log(`  Version ${source.version} đã có ở webhook; tạo lượt tiếp theo qua API cấp version của bài cũ.`);
  }
  if (!source || source.version <= floor) throw new Error('Không cấp được version mới trong giới hạn demo');
  record.source = source;
  record.source_attempts = await get(summaryBase, `/summaries/${source.job_id}/attempts`);
  const jobId = `J-MQ-${source.message_id}`;
  record.sender_job_id = jobId;
  await tx(db, async (client) => {
    await client.query('INSERT INTO jobs(job_id,video_id,version,summary) VALUES($1,$2,$3,$4) ON CONFLICT(job_id) DO NOTHING',
      [jobId, source.video_id, source.version, source.summary]);
    const imported = (await client.query('SELECT * FROM jobs WHERE job_id=$1', [jobId])).rows[0];
    check('Imported sender job preserves source content and version',
      [imported.video_id, imported.version, imported.summary], [source.video_id, source.version, source.summary]);
  });
  managed = true;
  await control('stop', 'relay'); await control('stop', 'receiver-worker');
  const completed = await http(senderBase, 'POST', `/jobs/${jobId}/complete`, {});
  check('Complete sender job returns 200 after commit', completed.status, 200);
  const eventId = completed.body.event_id;
  record.event_id = eventId;
  const pending = await snapshot('Outbox PENDING; relay and worker stopped');
  check('Outbox PENDING before delivery', pending.sender.outbox.find((e) => e.event_id === eventId)?.status, 'PENDING');
  check('No inbox for this event before delivery', pending.receiver.inbox.filter((e) => e.event_id === eventId).length, 0);
  await pause(`Bước 2: event ${eventId} đang PENDING trong outbox; receiver chưa nhận.`);
  await control('start', 'relay');
  await wait(async () => (await get(senderBase, `/events/${eventId}`)).status === 'DELIVERED', 'DELIVERED', 45000);
  const received = await snapshot('Outbox DELIVERED; inbox RECEIVED; worker stopped');
  check('Inbox is RECEIVED after durable HTTP acceptance', received.receiver.inbox.find((e) => e.event_id === eventId)?.status, 'RECEIVED');
  check('Worker has not yet applied the new version', received.receiver.video_summaries.find((v) => v.video_id === videoId)?.version || 0, existingProjection?.version || 0);
  await pause('Bước 3: outbox DELIVERED, inbox RECEIVED. Worker đang tắt nên bản tóm tắt hiện tại chưa đổi.');
  await control('start', 'receiver-worker');
  await wait(async () => (await get(receiverBase, `/inbox/${eventId}`)).status === 'PROCESSED', 'PROCESSED');
  const final = await snapshot('Outbox DELIVERED; inbox PROCESSED; summary matches source');
  const projection = final.receiver.video_summaries.find((v) => v.video_id === videoId);
  check('Projection exactly matches the source summary and version', [projection.version, projection.summary, projection.event_id], [source.version, source.summary, eventId]);
  check('Projection applied exactly one additional version', projection.applied_count, (existingProjection?.applied_count || 0) + 1);
  check('Inbox payload preserves source summary', final.receiver.inbox.find((e) => e.event_id === eventId).payload.data.summary, source.summary);
  record.passed = true;
  console.log(`Bước 4: PROCESSED. ${videoId} version ${projection.version}, applied_count ${projection.applied_count}.`);
  console.log(`Kết quả gốc: ${source.summary}`);
  console.log(`Dashboard: ${senderBase}`);
  console.log(`Nguồn: ${summaryBase}/summaries/${source.job_id}`);
  console.log(`Receiver: ${receiverBase}/videos/${videoId}/summary`);
} catch (error) {
  record.passed = false; record.error = error.stack;
  console.error(error.message); process.exitCode = 1;
} finally {
  terminal?.close();
  if (managed) for (const role of ['relay', 'receiver-worker']) {
    try { const info = await state(role); if (!info || !alive(info.pid)) await control('start', role); }
    catch (error) { record.passed = false; record.cleanup_error = error.message; process.exitCode = 1; }
  }
  await db.end();
  record.finished_at = new Date().toISOString();
  await mkdir(output, { recursive: true });
  await writeFile(path.join(output, 'PIPELINE.json'), JSON.stringify(record, null, 2) + '\n');
  const md = `# Tóm tắt video → outbox → webhook → inbox\n\n${record.passed ? 'ĐẠT' : 'CHƯA ĐẠT'} · ${record.finished_at}\n\n`
    + `Video: ${videoId}. Source job: ${record.source?.job_id || 'n/a'}. Sender job: ${record.sender_job_id || 'n/a'}. Event: ${record.event_id || 'n/a'}.\n\n`
    + '| Phép kiểm | Expected | Observed | Kết quả |\n|---|---|---|---|\n'
    + record.checks.map((c) => `| ${c.label} | ${JSON.stringify(c.expected)} | ${JSON.stringify(c.observed)} | ${c.ok ? 'ĐẠT' : 'CHƯA ĐẠT'} |`).join('\n')
    + '\n\nDemo dùng adapter nhập kết quả đã commit từ API cũ vào job READY của sender; chưa tự động tích hợp trong transaction của worker RabbitMQ.\n\n'
    + '```json\n' + JSON.stringify(record, null, 2) + '\n```\n';
  await writeFile(path.join(output, 'PIPELINE.md'), md);
}
