// npm run report: docs/slides.html (19 slide thuyết trình, đã chèn số liệu) + report/extra-slides.html (slide giải thích
// các lựa chọn của nhóm) + report/notes.json (giải thích cho từng slide gốc) → REPORT.html ở gốc repo.
// Một file duy nhất, mở offline. Hai chế độ: Trình chiếu (← →, N hiện giải thích) và Đọc tài liệu (D: mọi slide kèm
// giải thích, có mục lục, in ra PDF được). Số liệu trong slide bổ sung lấy từ evidence/ lúc build, không gõ tay.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (p) => readFileSync(path.join(ROOT, p), 'utf8');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const SECTION = /<section class="slide[\s\S]*?<\/section>/g;

const deck = read('docs/slides.html');
const style = deck.match(/<style>([\s\S]*?)<\/style>/)[1];
const dataScript = deck.match(/<script id="evidence-data">[\s\S]*?<\/script>/)[0];
const renderScript = deck.match(/<script id="render">[\s\S]*?<\/script>/)[0];
const original = deck.match(SECTION);
const notes = JSON.parse(read('report/notes.json'));
if (original.length !== 19) throw new Error(`build-report: mong đợi 19 slide gốc, thấy ${original.length}`);

// ---- số liệu cho slide bổ sung, lấy từ evidence/ ----
const ORDER = ['B0', 'H0', 'H1', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8'];
const ev = {};
for (const id of ORDER) {
  const f = path.join(ROOT, 'evidence', id, 'latest.json');
  ev[id] = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
}
const fmt = (n, d = 0) => (n === undefined || n === null || Number.isNaN(Number(n)) ? '?' : Number(n).toLocaleString('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d }));
const lastSnap = (id) => ev[id]?.snapshots?.at(-1);
const ran = ORDER.filter((id) => ev[id]);
const testOut = existsSync(path.join(ROOT, 'evidence', 'test-output.txt')) ? read('evidence/test-output.txt') : '';
const testCount = (key) => (testOut.match(new RegExp(`ℹ ${key} (\\d+)`)) || [])[1] ?? '?';
const V = {
  cases: `${ran.filter((id) => ev[id].passed).length}/${ORDER.length}`,
  checks: `${ran.reduce((s, id) => s + ev[id].checks.filter((c) => c.ok).length, 0)}/${ran.reduce((s, id) => s + ev[id].checks.length, 0)}`,
  tests: `${testCount('pass')}/${testCount('tests')}`,
  b0_sync: fmt(ev.B0?.metrics.sync_avg_ms),
  b0_queue: fmt(ev.B0?.metrics.queue_avg_ms, 1),
  b0_ratio: fmt(ev.B0 ? ev.B0.metrics.sync_avg_ms / ev.B0.metrics.queue_avg_ms : null),
  h0_ms: fmt(ev.H0?.metrics.response_ms, 1),
  h1_total: fmt(ev.H1 ? ev.H1.metrics.total_ms / 1000 : null, 1),
  h1_split: ev.H1 ? `${ev.H1.metrics.jobs_per_worker?.W1 ?? 0}/${ev.H1.metrics.jobs_per_worker?.W2 ?? 0}` : '?',
  h1_running: ev.H1 ? `${ev.H1.metrics.running_queue?.ready ?? '?'} ready / ${ev.H1.metrics.running_queue?.unacked ?? '?'} unacked` : '?',
  f1_llm: lastSnap('F1')?.llm?.total ?? '?',
  f5_llm: lastSnap('F5')?.llm?.total ?? '?',
  f8_llm: lastSnap('F8')?.llm?.total ?? '?',
  f2_gaps: (ev.F2?.metrics.retry_gaps_s ?? []).map((g) => fmt(g, 2)).join(' / ') || '?',
  f4_gaps: (ev.F4?.metrics.retry_gaps_s ?? []).map((g) => fmt(g, 2)).join(' / ') || '?',
  f4_llm: lastSnap('F4')?.llm?.total ?? '?',
  f6_503: fmt(ev.F6?.metrics['503_response_ms'], 1),
  run_at: ev.H0 ? new Date(ev.H0.started_at).toLocaleDateString('vi-VN') : '?',
};
const fill = (html) => html.replace(/\{\{(\w+)\}\}/g, (m, k) => {
  if (!(k in V)) throw new Error(`build-report: không có số liệu cho {{${k}}}`);
  return esc(V[k]);
});
const extra = fill(read('report/extra-slides.html')).match(SECTION);

// Ghép giải thích vào slide gốc (slide bổ sung đã có <aside class="notes"> sẵn).
const withNotes = original.map((s, i) => {
  const n = notes[String(i + 1)];
  if (!n) throw new Error(`build-report: thiếu giải thích cho slide ${i + 1}`);
  return s.replace(/<\/section>$/, `  <aside class="notes">${esc(n)}</aside>\n</section>`);
});
// Thứ tự: slide thuyết trình 1–18 → phần bổ sung (các lựa chọn) → slide kết thúc
const slides = [...withNotes.slice(0, 18), ...extra, withNotes[18]];
const FIRST_EXTRA = 19; // số thứ tự (1-based) của slide bổ sung đầu tiên

const pages = slides.map((s, i) => {
  const m = s.match(/<aside class="notes">([\s\S]*?)<\/aside>/);
  const note = m ? m[1].trim() : '';
  if (!note) throw new Error(`build-report: slide ${i + 1} không có giải thích`);
  const body = s.replace(/\s*<aside class="notes">[\s\S]*?<\/aside>/, '');
  const title = (body.match(/data-title="([^"]*)"/) || [])[1] || `Slide ${i + 1}`;
  return { title, html: `<div class="page" id="p${i + 1}" data-title="${title}">\n${body}\n<div class="rnote"><b>Giải thích · ${i + 1}. ${title}</b><p>${note}</p></div>\n</div>` };
});

const toc = pages
  .map((p, i) => `${i + 1 === FIRST_EXTRA ? '<li class="sep">Phần bổ sung: các lựa chọn của nhóm và lý do</li>' : ''}${i + 1 === pages.length ? '<li class="sep">Kết thúc</li>' : ''}<li><a href="#p${i + 1}" data-go="${i + 1}">${i + 1}. ${p.title}</a></li>`)
  .join('');

const out = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>REPORT · Block 8 Message broker · Nhóm 07</title>
<meta name="description" content="Báo cáo dạng slide của Nhóm 07, Block 8: dịch vụ tóm tắt video bằng LLM qua RabbitMQ. Gồm bộ slide thuyết trình, phần bổ sung giải thích từng lựa chọn của nhóm, và chế độ đọc tài liệu.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<style>
${style}
/* ===== REPORT: slide lựa chọn ===== */
.page{display:contents}
.slide.choice h2{margin-bottom:6px}
.slide.choice .lead{font-size:16px;color:var(--muted);margin-bottom:14px}
.slide.choice .grid{grid-template-columns:1.05fr 1.1fr .85fr}
.slide.choice .card{display:flex;flex-direction:column;gap:6px;border-top-width:5px}
.slide.choice .card h3{font-size:15px;letter-spacing:.06em;text-transform:uppercase;margin-bottom:2px}
.slide.choice .card li,.slide.choice .card p{font-size:15px;line-height:1.45}
.slide.choice .card li{margin:3px 0}
.card.c-ok{border-top-color:var(--ok)} .card.c-ok h3{color:var(--ok)}
.card.c-bad{border-top-color:var(--bad)} .card.c-bad h3{color:var(--bad)}
.card.c-warn{border-top-color:var(--warn);background:#fffaf0} .card.c-warn h3{color:var(--warn)}
.slide .dense td,.slide .dense th{padding:4px 9px;font-size:12.5px;line-height:1.3}
/* ===== REPORT: khung trình chiếu + chế độ đọc tài liệu ===== */
.page .rnote{display:none}
#bar{position:fixed;right:12px;top:10px;z-index:6;display:flex;gap:6px}
#bar button,#nav button{background:#1f2a44;color:#dbe4f5;border:1px solid #33415f;border-radius:7px;padding:5px 11px;font:13px var(--sans);cursor:pointer;opacity:.6}
#bar button:hover,#nav button:hover{opacity:1}
#nav{position:fixed;left:50%;bottom:8px;transform:translateX(-50%);z-index:6;display:flex;gap:8px;align-items:center;font:13px var(--sans);color:#0009}
#overlay{position:fixed;left:50%;bottom:44px;transform:translateX(-50%);width:min(1100px,92vw);background:#fffbe6;color:#3b3200;border:1px solid #e9d27a;border-radius:10px;padding:12px 16px;font:15px/1.55 var(--sans);z-index:7;box-shadow:0 6px 24px rgba(0,0,0,.35);display:none;max-height:40vh;overflow:auto}
#overlay.on{display:block}
#toc{display:none}
html.doc,body.doc{overflow:auto;height:auto;background:#e6e2d9}
body.doc #deck{position:static;transform:none!important;width:auto;height:auto;padding:64px 0 40px}
body.doc .page{display:block;width:calc(1280px * var(--z));margin:0 auto 34px}
body.doc .slide{display:flex!important;position:relative;inset:auto;width:1280px;height:720px;zoom:var(--z);border-radius:6px 6px 0 0}
body.doc .page .rnote{display:block;background:#fff;border:1px solid var(--line);border-left:4px solid var(--accent);border-radius:0 0 10px 10px;padding:12px 16px;font:15px/1.65 var(--sans);color:#26304a}
body.doc .page .rnote p{margin:6px 0 0}
body.doc #toc{display:block;width:calc(1280px * var(--z));margin:0 auto 30px;background:#fff;border:1px solid var(--line);border-radius:12px;padding:18px 24px;font:15px/1.6 var(--sans)}
body.doc #toc h1{font-size:24px;margin:0 0 4px}
body.doc #toc ol{columns:2;margin:10px 0 0;padding-left:0;list-style:none}
body.doc #toc li.sep{font-weight:700;color:var(--accent);margin-top:6px;break-after:avoid}
body.doc #toc a{color:#26304a;text-decoration:none}
body.doc #toc a:hover{color:var(--accent);text-decoration:underline}
body.doc #nav,body.doc #overlay{display:none!important}
@media print{
  #bar,#nav,#overlay{display:none!important}
  body.doc{background:#fff} body.doc #deck{padding:0}
  body.doc .page{width:1280px;--z:1;page-break-after:always;margin:0}
  body.doc #toc{width:1280px;page-break-after:always}
}
</style>
</head>
<body>
<div id="bar"><button id="mode" title="Đổi chế độ (D)">📖 Đọc tài liệu</button><button id="shownote" title="Giải thích slide hiện tại (N)">💬 Giải thích</button></div>
<div id="overlay"></div>
<div id="deck">
<nav id="toc"><h1>REPORT · Block 8: Message broker và xử lý bất đồng bộ</h1><div>Nhóm 07 · 23127045 · 23127102 · 23127159 · 23127183 · 23127393. Chế độ đọc tài liệu: mỗi slide kèm giải thích. Slide 1–18 là bộ slide thuyết trình; slide ${FIRST_EXTRA}–${pages.length - 1} là phần bổ sung giải thích các lựa chọn của nhóm. Báo cáo chi tiết: REPORT.md.</div><ol>${toc}</ol></nav>
${pages.map((p) => p.html).join('\n')}
</div>
<div id="nav"><button id="prev">←</button><span id="count"></span><button id="next">→</button><button id="full" title="Toàn màn hình (F)">⛶</button></div>
${dataScript}
${renderScript}
<script>
(() => {
  const pages = [...document.querySelectorAll('.page')];
  const slides = pages.map((p) => p.querySelector('.slide'));
  const deck = document.getElementById('deck');
  const overlay = document.getElementById('overlay');
  slides.forEach((s, i) => {
    const f = document.createElement('div'); f.className = 'foot';
    f.innerHTML = '<span class="seg">' + (i + 1 >= ${FIRST_EXTRA} && i < slides.length - 1 ? 'REPORT · phần bổ sung' : 'REPORT · ' + (s.dataset.seg ? 'thuyết trình ' + s.dataset.seg : 'thuyết trình')) + '</span><span>Block 8 · Nhóm 07 · ' + s.dataset.title + '</span><span class="num">' + (i + 1) + ' / ' + slides.length + '</span>';
    s.appendChild(f);
  });
  let cur = 0, doc = false;
  function show(i) {
    cur = Math.max(0, Math.min(slides.length - 1, i));
    slides.forEach((s, k) => s.classList.toggle('on', k === cur));
    document.getElementById('count').textContent = (cur + 1) + ' / ' + slides.length;
    overlay.innerHTML = pages[cur].querySelector('.rnote').innerHTML;
    if (!doc && location.hash !== '#' + (cur + 1)) history.replaceState(null, '', '#' + (cur + 1));
  }
  function fit() {
    deck.style.setProperty('--s', Math.min(innerWidth / 1300, innerHeight / 740));
    document.documentElement.style.setProperty('--z', Math.min(1, (innerWidth - 48) / 1280).toFixed(4));
  }
  function setDoc(on) {
    doc = on; document.body.classList.toggle('doc', on); document.documentElement.classList.toggle('doc', on);
    document.getElementById('mode').textContent = on ? '🖥 Trình chiếu' : '📖 Đọc tài liệu';
    overlay.classList.remove('on'); fit();
    if (on) pages[cur].scrollIntoView(); else { scrollTo(0, 0); show(cur); }
  }
  addEventListener('resize', fit);
  addEventListener('hashchange', () => { const n = parseInt(location.hash.slice(1), 10); if (n && !doc) show(n - 1); });
  document.getElementById('toc').addEventListener('click', (e) => { const a = e.target.closest('a[data-go]'); if (!a) return; e.preventDefault(); cur = +a.dataset.go - 1; pages[cur].scrollIntoView({ behavior: 'smooth' }); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'd' || e.key === 'D') return setDoc(!doc);
    if (doc) return;
    if (['ArrowRight', 'PageDown', ' ', 'ArrowDown'].includes(e.key)) { e.preventDefault(); show(cur + 1); }
    else if (['ArrowLeft', 'PageUp', 'ArrowUp'].includes(e.key)) { e.preventDefault(); show(cur - 1); }
    else if (e.key === 'Home') show(0);
    else if (e.key === 'End') show(slides.length - 1);
    else if (e.key === 'n' || e.key === 'N') overlay.classList.toggle('on');
    else if (e.key === 'f' || e.key === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); }
  });
  document.getElementById('mode').onclick = () => setDoc(!doc);
  document.getElementById('shownote').onclick = () => { if (!doc) overlay.classList.toggle('on'); };
  document.getElementById('prev').onclick = () => show(cur - 1);
  document.getElementById('next').onclick = () => show(cur + 1);
  document.getElementById('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  fit(); show((parseInt(location.hash.slice(1), 10) || 1) - 1);
  if (new URLSearchParams(location.search).get('mode') === 'doc') setDoc(true);
})();
</script>
</body>
</html>
`;
writeFileSync(path.join(ROOT, 'REPORT.html'), out);
console.log(`Đã ghi REPORT.html: ${slides.length} slide (${original.length} thuyết trình + ${extra.length} bổ sung), ${Math.round(out.length / 1024)} KB`);
