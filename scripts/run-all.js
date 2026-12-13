// Chạy trọn bộ 11 ca (5 test tự động + B0 + 5 demo ở chế độ --auto), rồi tổng hợp bằng chứng và dữ liệu cho slide.
// Dùng: npm run evidence:all   (stack phải đang chạy: npm run up)
import { spawn } from 'node:child_process';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { ROOT } from '../tests/helpers/stack.js';

const node = process.execPath;
const UNIT = (await readdir(path.join(ROOT, 'tests', 'unit'))).filter((n) => n.endsWith('.test.js')).map((n) => `tests/unit/${n}`);
const INTEGRATION = ['h0', 'f2', 'f3', 'f4', 'f7'].map((n) => `tests/integration/${n}.test.js`);
// Kết quả test ghi cả ra màn hình lẫn evidence/test-output.txt (để nộp kèm).
const REPORTERS = ['--test-reporter=spec', '--test-reporter-destination=stdout', '--test-reporter=spec', '--test-reporter-destination=evidence/test-output.txt'];
const PLAN = [
  ['Unit test + 5 test tích hợp H0, F2, F3, F4, F7', [node, '--test', '--test-concurrency=1', ...REPORTERS, ...UNIT, ...INTEGRATION]],
  ['B0: đo bản đồng bộ và bản queue', [node, 'scripts/b0-measure.js', '--auto']],
  ['H1: 20 job, hai worker', [node, 'scripts/demo/h1.js', '--auto']],
  ['F1: tắt worker tại before_llm_call', [node, 'scripts/demo/f1.js', '--auto']],
  ['F5: tắt worker tại after_commit_before_ack', [node, 'scripts/demo/f5.js', '--auto']],
  ['F8: tắt worker tại after_llm_before_commit', [node, 'scripts/demo/f8.js', '--auto']],
  ['F6: broker dừng rồi chạy lại', [node, 'scripts/demo/f6.js', '--auto']],
];
const ORDER = ['B0', 'H0', 'H1', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8'];

function run([cmd, ...args]) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { cwd: ROOT, stdio: 'inherit', env: { ...process.env, EVIDENCE_QUIET: '1' } });
    p.on('close', (code) => resolve(code));
  });
}

const started = Date.now();
let commandFailed = false;
for (const [label, cmd] of PLAN) {
  console.log(`\n\x1b[1m\x1b[35m▶▶ ${label}\x1b[0m`);
  const code = await run(cmd);
  if (code !== 0) { commandFailed = true; console.log(`\x1b[31m   (kết thúc với mã ${code})\x1b[0m`); }
}

const rows = [];
for (const id of ORDER) {
  try {
    const d = JSON.parse(await readFile(path.join(ROOT, 'evidence', id, 'latest.json'), 'utf8'));
    if (Date.parse(d.finished_at) < started || !Number.isFinite(Date.parse(d.finished_at))) throw new Error('Stale evidence');
    rows.push([id, d.title, d.kind, d.passed ? 'ĐẠT' : 'CHƯA ĐẠT', `${d.checks.filter((c) => c.ok).length}/${d.checks.length}`, d.finished_at]);
  } catch {
    rows.push([id, '(chưa có bằng chứng)', '', 'THIẾU', '', '']);
  }
}
let md = `# Tổng hợp bằng chứng 11 tình huống\n\nChạy lúc ${new Date().toISOString()}, mất ${Math.round((Date.now() - started) / 1000)} s.\n\n`;
md += '| Ca | Tình huống | Loại | Kết quả | Phép kiểm | Thời điểm | Chi tiết |\n|---|---|---|---|---|---|---|\n';
md += rows.map((r) => `| ${r[0]} | ${r[1]} | ${r[2]} | ${r[3] === 'ĐẠT' ? '✅ ĐẠT' : '❌ ' + r[3]} | ${r[4]} | ${r[5]} | [${r[0]}/latest.md](${r[0]}/latest.md) |`).join('\n') + '\n';
await writeFile(path.join(ROOT, 'evidence', 'SUMMARY.md'), md);

console.log('\n\x1b[1m══ Tổng hợp ══\x1b[0m');
for (const r of rows) console.log(`  ${r[3] === 'ĐẠT' ? '\x1b[32m✔' : '\x1b[31m✘'} ${r[0].padEnd(3)} ${r[1].padEnd(42)} ${r[4]}\x1b[0m`);
console.log('\nĐã ghi evidence/SUMMARY.md');

console.log('\n\x1b[1m\x1b[35m▶▶ Cập nhật số liệu cho slide và REPORT.html\x1b[0m');
if (await run([node, 'scripts/build-slides-data.js']) !== 0) commandFailed = true;
if (await run([node, 'scripts/build-report.js']) !== 0) commandFailed = true;
process.exitCode = commandFailed || rows.some((row) => row[3] !== 'ĐẠT') ? 1 : 0;
