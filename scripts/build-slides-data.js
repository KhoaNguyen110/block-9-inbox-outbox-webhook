// Gom evidence/*/latest.json rồi chèn thẳng vào docs/slides.html (thẻ <script id="evidence-data">),
// để slide là MỘT file tự chứa, mở ở đâu cũng hiện đúng số liệu của lần chạy gần nhất.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const ORDER = ['B0', 'H0', 'H1', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8'];

const slimSnap = (s) => ({
  label: s.label,
  at: s.at,
  jobs: s.jobs.map((j) => ({ id: j.id, video_id: j.video_id, version: j.version, status: j.status, err: j.last_error_type, created_at: j.created_at, done_at: j.done_at })),
  summaries: s.summaries.length,
  attempts: s.attempts.map((a) => ({ job_id: a.job_id, n: a.attempt_no, w: a.worker_id, re: a.redelivered, start: a.started_at, end: a.finished_at, out: a.outcome, code: a.error_code })),
  replays: s.replays?.length ?? 0,
  videos: s.videos,
  queues: s.queues,
  llm: s.llm,
});

const cases = {};
for (const id of ORDER) {
  try {
    const d = JSON.parse(await readFile(path.join(ROOT, 'evidence', id, 'latest.json'), 'utf8'));
    cases[id] = {
      id: d.id, title: d.title, kind: d.kind, expected: d.expected, passed: d.passed,
      started_at: d.started_at, finished_at: d.finished_at,
      checks: d.checks.map((c) => ({ desc: c.desc, ok: c.ok, actual: c.actual })),
      metrics: d.metrics,
      commands: d.commands.map((c) => ({ at: c.at, cmd: c.cmd })),
      steps: d.steps,
      snapshots: d.snapshots.map(slimSnap),
    };
  } catch {
    cases[id] = null;
  }
}

const data = JSON.stringify({ generated_at: new Date().toISOString(), cases }).replace(/<\//g, '<\\/');
const file = path.join(ROOT, 'docs', 'slides.html');
const html = await readFile(file, 'utf8');
const re = /(<script id="evidence-data">)[\s\S]*?(<\/script>)/;
if (!re.test(html)) throw new Error('Không tìm thấy thẻ <script id="evidence-data"> trong docs/slides.html');
await writeFile(file, html.replace(re, (_m, open, close) => `${open}window.EVIDENCE = ${data};${close}`));
console.log(`Đã chèn số liệu vào docs/slides.html (${ORDER.filter((id) => cases[id]).length}/${ORDER.length} ca có dữ liệu, ${Math.round(data.length / 1024)} KB)`);
