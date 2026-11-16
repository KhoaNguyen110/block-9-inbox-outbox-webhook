// Ghi bằng chứng cho từng ca: các bước, lệnh đã chạy kèm giờ, snapshot dữ liệu, các phép kiểm.
// Xuất ra evidence/<CA>/latest.json (máy đọc, slide dùng) và latest.md (người đọc, chèn vào báo cáo).
import { mkdir, writeFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import path from 'node:path';
import { ROOT } from './stack.js';

const C = { dim: '\x1b[2m', green: '\x1b[32m', red: '\x1b[31m', cyan: '\x1b[36m', yellow: '\x1b[33m', bold: '\x1b[1m', reset: '\x1b[0m' };
const quiet = () => process.env.EVIDENCE_QUIET === '1';
const hhmmss = (iso) => iso.slice(11, 23);

export class Evidence {
  constructor(id, title, { kind, expected } = {}) {
    this.data = { id, title, kind, expected, started_at: new Date().toISOString(), finished_at: null, steps: [], commands: [], metrics: {}, checks: [], snapshots: [] };
  }

  step(text) {
    const at = new Date().toISOString();
    this.data.steps.push({ at, text });
    if (!quiet()) console.log(`${C.cyan}${hhmmss(at)}${C.reset} ${text}`);
  }

  command(cmd, output = '') {
    const at = new Date().toISOString();
    this.data.commands.push({ at, cmd, output: String(output).slice(0, 2000) });
    if (!quiet()) console.log(`${C.yellow}${hhmmss(at)} $ ${cmd}${C.reset}`);
  }

  metric(key, value) {
    this.data.metrics[key] = value;
  }

  snap(label, snapshot) {
    this.data.snapshots.push({ label, ...snapshot });
    return snapshot;
  }

  expect(desc, actual, expected) {
    const ok = isDeepStrictEqual(actual, expected);
    this.data.checks.push({ desc, actual, expected, ok });
    if (!quiet()) console.log(`  ${ok ? C.green + '✓' : C.red + '✗'} ${desc}${C.reset} ${C.dim}(thực tế: ${JSON.stringify(actual)}${ok ? '' : `, mong đợi: ${JSON.stringify(expected)}`})${C.reset}`);
    return ok;
  }

  expectTrue(desc, cond, actual) {
    return this.expect(desc, actual === undefined ? !!cond : { ok: !!cond, giá_trị: actual }, actual === undefined ? true : { ok: true, giá_trị: actual });
  }

  get passed() {
    return this.data.checks.length > 0 && this.data.checks.every((c) => c.ok);
  }

  failures() {
    return this.data.checks.filter((c) => !c.ok);
  }

  async save() {
    this.data.finished_at = new Date().toISOString();
    this.data.passed = this.passed;
    const dir = path.join(ROOT, 'evidence', this.data.id);
    await mkdir(dir, { recursive: true });
    const stamp = this.data.started_at.replace(/[:.]/g, '-');
    const json = JSON.stringify(this.data, null, 2);
    await writeFile(path.join(dir, `run-${stamp}.json`), json);
    await writeFile(path.join(dir, 'latest.json'), json);
    await writeFile(path.join(dir, 'latest.md'), toMarkdown(this.data));
    return dir;
  }
}

// ---------------------------------------------------------------------------------------------
const cell = (v) => (v === null || v === undefined ? '' : String(v).replace(/\|/g, '\\|').replace(/\n/g, ' '));
const time = (v) => (v ? new Date(v).toISOString().slice(11, 23) : '');
function table(headers, rows) {
  if (!rows.length) return '_(trống)_\n';
  return `| ${headers.join(' | ')} |\n| ${headers.map(() => '---').join(' | ')} |\n${rows.map((r) => `| ${r.map(cell).join(' | ')} |`).join('\n')}\n`;
}

export function snapshotMarkdown(s) {
  let md = '';
  md += `**jobs**\n\n${table(['id', 'video', 'version', 'status', 'lỗi', 'message_id', 'created', 'done'], s.jobs.map((j) => [j.id, j.video_id, j.version, j.status, j.last_error_type, j.message_id.slice(0, 8) + '…', time(j.created_at), time(j.done_at)]))}\n`;
  md += `**summaries**: ${s.summaries.length} bản\n\n${table(['job_id', 'video', 'version', 'nội dung (cắt ngắn)'], s.summaries.map((x) => [x.job_id, x.video_id, x.version, x.content]))}\n`;
  md += `**processing_attempts**\n\n${table(['job', 'lần', 'worker', 'giao lại', 'bắt đầu', 'kết thúc', 'kết quả', 'mã lỗi'], s.attempts.map((a) => [a.job_id, a.attempt_no, a.worker_id, a.redelivered ? 'có' : '', time(a.started_at), time(a.finished_at), a.outcome ?? '(đang chạy)', a.error_code]))}\n`;
  if (s.replays?.length) md += `**replays**\n\n${table(['message_id', 'job', 'lúc'], s.replays.map((r) => [r.message_id.slice(0, 8) + '…', r.job_id, time(r.replayed_at)]))}\n`;
  if (s.videos?.length) md += `**videos (bản hiện tại)**\n\n${table(['video', 'last_version', 'current_version', 'current_job_id'], s.videos.map((v) => [v.id, v.last_version, v.current_version, v.current_job_id]))}\n`;
  md += s.queues
    ? `**queue (RabbitMQ)**\n\n${table(['queue', 'ready', 'unacked', 'consumers'], Object.entries(s.queues).map(([n, q]) => [n, q.ready, q.unacked, q.consumers]))}\n`
    : `**queue (RabbitMQ)**: không đọc được, broker đang dừng\n\n`;
  md += `**mock-llm**: tổng ${s.llm?.total ?? '?'} lời gọi; theo job: ${s.llm ? JSON.stringify(s.llm.by_job) : '?'}\n`;
  return md;
}

export function toMarkdown(d) {
  let md = `# ${d.id}: ${d.title}\n\n`;
  md += `- Loại: ${d.kind ?? ''}\n- Bắt đầu: ${d.started_at}\n- Kết thúc: ${d.finished_at}\n- Kết quả: **${d.passed ? 'ĐẠT' : 'CHƯA ĐẠT'}** (${d.checks.filter((c) => c.ok).length}/${d.checks.length} phép kiểm)\n`;
  if (d.expected) md += `- Kết quả mong đợi (theo đề): ${d.expected}\n`;
  md += '\n## Các bước\n\n' + d.steps.map((s) => `- \`${time(s.at)}\` ${s.text}`).join('\n') + '\n';
  if (d.commands.length) md += '\n## Lệnh đã chạy\n\n' + d.commands.map((c) => `- \`${time(c.at)}\` \`${c.cmd}\``).join('\n') + '\n';
  if (Object.keys(d.metrics).length) md += '\n## Số đo\n\n' + table(['chỉ số', 'giá trị'], Object.entries(d.metrics).map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v) : v]));
  md += '\n## Phép kiểm\n\n' + table(['', 'phép kiểm', 'thực tế', 'mong đợi'], d.checks.map((c) => [c.ok ? '✅' : '❌', c.desc, JSON.stringify(c.actual), JSON.stringify(c.expected)]));
  for (const s of d.snapshots) md += `\n## Snapshot: ${s.label} (${time(s.at)})\n\n${snapshotMarkdown(s)}`;
  return md;
}
