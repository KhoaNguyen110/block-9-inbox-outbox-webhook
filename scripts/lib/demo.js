// Khung chạy demo từng bước (QĐ-26).
// - Chạy tay:   node scripts/demo/f5.js         → dừng trước mỗi bước, chờ Enter để người demo kịp giải thích.
// - Tự động:    node scripts/demo/f5.js --auto  → chạy liền một mạch, kiểm kết quả, dùng để tự kiểm trước buổi demo.
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { compose, db } from '../../tests/helpers/stack.js';
import { Evidence } from '../../tests/helpers/evidence.js';

const C = { dim: '\x1b[2m', green: '\x1b[32m', red: '\x1b[31m', cyan: '\x1b[36m', yellow: '\x1b[33m', bold: '\x1b[1m', magenta: '\x1b[35m', reset: '\x1b[0m' };
const pad = (s, n) => { s = String(s ?? ''); return s.length >= n ? s.slice(0, n) : s + ' '.repeat(n - s.length); };
const t = (v) => (v ? new Date(v).toISOString().slice(11, 23) : '');

export function createDemo({ id, title, kind, expected }) {
  const auto = process.argv.includes('--auto') || process.env.DEMO_AUTO === '1';
  const ev = new Evidence(id, title, { kind, expected });
  const rl = auto ? null : readline.createInterface({ input: stdin, output: stdout });
  // Terminal thật: Enter bấm thừa trong lúc một bước đang chạy bị bỏ qua, không làm nhảy bước.
  // Stdin là pipe/file (dùng để tự kiểm): xếp các dòng vào hàng chờ; hết dữ liệu thì chạy tiếp không dừng.
  const buffered = [];
  let waiter = null;
  let closed = false;
  rl?.on('line', (line) => {
    if (waiter) { const w = waiter; waiter = null; w(line); } else if (!stdin.isTTY) buffered.push(line);
  });
  rl?.on('close', () => { closed = true; if (waiter) { const w = waiter; waiter = null; w(''); } });
  const nextEnter = () => {
    stdout.write(`${C.dim}   (Enter để chạy)${C.reset} `);
    if (buffered.length) return Promise.resolve(buffered.shift());
    if (closed) return Promise.resolve('');
    return new Promise((resolve) => { waiter = resolve; });
  };
  let n = 0;

  console.log(`\n${C.bold}${C.magenta}══ ${id}: ${title} ══${C.reset}`);
  if (expected) console.log(`${C.dim}Kết quả mong đợi (theo đề): ${expected}${C.reset}`);
  console.log(`${C.dim}${auto ? 'Chế độ tự động (--auto)' : 'Chế độ trình bày: nhấn Enter trước mỗi bước'}${C.reset}`);

  async function step(text, fn) {
    n += 1;
    console.log(`\n${C.bold}${C.cyan}━━ Bước ${n}: ${text}${C.reset}`);
    if (rl) { await nextEnter(); stdout.write('\n'); }
    ev.step(`Bước ${n}: ${text}`);
    return fn ? fn() : undefined;
  }

  // Chạy một lệnh docker compose và ghi lại làm bằng chứng (đề yêu cầu ghi lệnh tắt/bật và thời điểm).
  async function run(args, env = {}) {
    const envText = Object.entries(env).map(([k, v]) => `${k}=${v}`).join(' ');
    const cmd = `${envText ? envText + ' ' : ''}docker compose ${args.join(' ')}`;
    const out = await compose(args, env);
    ev.command(cmd, out);
    return out;
  }

  function show(label, s, { jobs = true, attempts = true, queues = true } = {}) {
    console.log(`${C.bold}   ┌ Snapshot: ${label} (${t(s.at)})${C.reset}`);
    if (jobs) {
      console.log(`   │ ${C.dim}jobs${C.reset}`);
      for (const j of s.jobs.slice(0, 12)) console.log(`   │   job ${pad(j.id, 3)} ${pad(j.video_id, 3)} v${pad(j.version, 2)} ${pad(j.status, 14)} ${j.done_at ? 'done ' + t(j.done_at) : ''}`);
      if (s.jobs.length > 12) console.log(`   │   … và ${s.jobs.length - 12} job khác`);
      console.log(`   │ ${C.dim}summaries:${C.reset} ${s.summaries.length} bản`);
    }
    if (attempts) {
      console.log(`   │ ${C.dim}processing_attempts${C.reset}`);
      for (const a of s.attempts.slice(0, 14)) console.log(`   │   job ${pad(a.job_id, 3)} lần ${pad(a.attempt_no, 2)} ${pad(a.worker_id, 3)} ${pad(a.redelivered ? 'giao lại' : '', 9)} ${pad(a.outcome ?? '(đang chạy)', 16)} ${a.error_code ?? ''}`);
      if (s.attempts.length > 14) console.log(`   │   … và ${s.attempts.length - 14} dòng khác`);
    }
    if (queues) {
      if (!s.queues) console.log(`   │ ${C.dim}queue:${C.reset} ${C.red}không đọc được, broker đang dừng${C.reset}`);
      else console.log(`   │ ${C.dim}queue (ready/unacked):${C.reset} ${Object.entries(s.queues).map(([k, q]) => `${k.replace('summaries', 'S')} ${q.ready}/${q.unacked}`).join('  ')}`);
    }
    console.log(`   └ ${C.dim}mock-llm được gọi:${C.reset} ${s.llm?.total ?? '?'} lần`);
  }

  async function finish() {
    await ev.save();
    const ok = ev.passed;
    console.log(`\n${C.bold}${ok ? C.green + '✔ ĐẠT' : C.red + '✘ CHƯA ĐẠT'}${C.reset} ${id}: ${ev.data.checks.filter((c) => c.ok).length}/${ev.data.checks.length} phép kiểm. Bằng chứng: evidence/${id}/latest.md`);
    rl?.close();
    await db.end();
    process.exitCode = ok ? 0 : 1;
  }

  async function fail(err) {
    console.error(`${C.red}Lỗi: ${err.message}${C.reset}`);
    ev.expect(`Demo chạy hết các bước (lỗi: ${err.message})`, false, true);
    await finish();
  }

  return { ev, step, run, show, finish, fail, auto };
}
