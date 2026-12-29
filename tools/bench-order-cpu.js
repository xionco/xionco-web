/* XIONCO — ukur CPU /api/order (Tahap D, 17-12-2026): cold start (proses Node baru ≈ isolate baru) & warm request.
   node tools/bench-order-cpu.js [jumlahProses=7]
   Membandingkan jalur Tahap C (parse + normalisasi katalog penuh) dengan jalur Tahap D (indeks hasil build + sha256),
   dan mengukur handler worker/index.js utuh (D1 = SQLite memori, aset dari memori → I/O disk tidak ikut terhitung).
   Waktu = performance.now() (resolusi µs) pada kode sinkron tanpa I/O (aset & D1 di memori) ≈ waktu CPU; process.cpuUsage di Windows
   hanya ±15,6 ms. Sebelum request pertama, API platform Node (Request/Response, SQLite, WebCrypto) dipanaskan dengan data lain —
   di workerd API itu native & sudah termuat; KODE KITA (modul, indeks, verifikasi) tetap dingin.
   Angka indikatif (V8 Node ≈ V8 workerd, perangkat keras berbeda) — konfirmasi di Cloudflare: Workers Observability › cpuTime. */
'use strict';
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');

async function child() {
  const { performance } = require('perf_hooks');
  const crypto = require('crypto');
  const cpu = () => performance.now();
  const files = {};
  for (const f of ['data/products.json', 'data/price-index.json', 'data/features.json']) files['/' + f] = fs.readFileSync(path.join(ROOT, f));
  const out = {};
  const t = async (k, fn) => { const c0 = cpu(); const r = await fn(); out[k] = { cpu: cpu() - c0 }; return r; };
  const mode = process.argv[3];
  if (mode === 'parts') {
    const XPI = require('../shared/price-index.js'), XOC = require('../shared/order-calc.js');
    await t('D.indexParse', () => XPI.open(JSON.parse(files['/data/price-index.json'].toString('utf8'))));
    await t('D.indexCheck', () => XPI.check(JSON.parse(files['/data/price-index.json'].toString('utf8'))));
    await t('D.sha256.subtle', async () => crypto.webcrypto.subtle.digest('SHA-256', XPI.canon(files['/data/products.json'])));
    await t('D.sha256.sync', () => crypto.createHash('sha256').update(XPI.canon(files['/data/products.json'])).digest('hex'));
    await t('C.parse', () => JSON.parse(files['/data/products.json'].toString('utf8')));
    await t('C.prepare', () => XOC.prepare(JSON.parse(files['/data/products.json'].toString('utf8'))));
    out.heapMB = process.memoryUsage().heapUsed / 1048576;
  } else {
    // pemanasan platform (bukan kode XIONCO): Request/Response, SQLite, WebCrypto
    { const r = new Request('https://w.example/', { method: 'POST', body: '{"a":1}' }); await r.json(); await new Response('x').arrayBuffer(); await crypto.webcrypto.subtle.digest('SHA-256', new Uint8Array(64));
      const { DatabaseSync } = require('node:sqlite'); const db = new DatabaseSync(':memory:'); db.exec('CREATE TABLE t (a)'); db.prepare('INSERT INTO t VALUES (?)').run(1); db.close(); }
    const { d1 } = await import('../tests/helpers/worker-env.mjs');
    const F = require('../tests/helpers/order-fixtures.js');
    const m0 = performance.now(); const worker = (await import('../worker/index.js')).default; out.moduleLoad = { cpu: performance.now() - m0 };   // startup (batas terpisah 1 s di Cloudflare)
    // webserver HIG tiruan (fitur masterPrice nyala): semua price1 dari snapshot, tanpa jaringan
    const snap = require('../docs/master-price/data/master-price1-2026-12-17.json').price1;
    globalThis.fetch = async (u) => new Response(JSON.stringify({ ok: true, items: new URL(u).searchParams.get('ids').split(',').map(Number).filter((no) => snap[no]).map((no) => ({ no, price1: snap[no] })) }), { status: 200 });
    const env = { MASTER_PRICE_URL: 'https://hig.example/x', MASTER_PRICE_KEY: 'k'.repeat(40), DB: d1(), ASSETS: { fetch: async (req) => { const b = files[new URL(req.url).pathname]; return b ? new Response(b, { status: 200 }) : new Response('x', { status: 404 }); } } };
    const legacy = mode === 'legacy';
    const mk = () => (legacy ? F.orderOf : F.orderC1)([{ id: 'kyrios', v: 6, s: -1, q: 2 }, { id: 'cameo', v: 0, s: -1, q: 1 }, { id: 'vazratrack', v: 0, s: -1, q: 1, kit: { rail: 100, eu: 2, usb: 1 } }], { zone: 'jatim', install: true, promo: 'XIONCO10' });
    const orders = Array.from({ length: 41 }, mk);
    const run = async (o) => {
      const w = [], c = { waitUntil: (p) => w.push(p) };
      const res = await worker.fetch(new Request('https://x.example/api/order', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://x.example' }, body: JSON.stringify({ order: o, vid: 'VABCDEFGH12', ref: 'W-ABC123', eid: 'lea-b' }) }), env, c);
      await Promise.all(w);   // waitUntil (shadow legacy) ikut dihitung
      if (res.status !== 200) throw new Error('status ' + res.status + ' ' + (await res.text()));
    };
    await t('cold', () => run(orders[0]));
    const c0 = cpu(); for (let i = 1; i < orders.length; i++) await run(orders[i]);
    out.warm = { cpu: (cpu() - c0) / (orders.length - 1) };
    out.heapMB = process.memoryUsage().heapUsed / 1048576;
  }
  process.stdout.write(JSON.stringify(out));
}

function main() {
  const n = +process.argv[2] || 7, res = { parts: [], c1: [], legacy: [] };
  for (let i = 0; i < n; i++) for (const m of Object.keys(res)) {
    res[m].push(JSON.parse(execFileSync(process.execPath, ['--no-warnings', __filename, '--child', m], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })));
  }
  const stat = (xs) => { xs = xs.slice().sort((a, b) => a - b); return { min: xs[0], med: xs[xs.length >> 1], max: xs[xs.length - 1] }; };
  const f = (s) => s.min.toFixed(2) + ' / ' + s.med.toFixed(2) + ' / ' + s.max.toFixed(2);
  console.log('ms (min / median / maks) dari ' + n + ' proses baru · Node ' + process.version + '\n');
  for (const k of Object.keys(res.parts[0]).filter((k) => k !== 'heapMB')) console.log(('  ' + k).padEnd(24) + f(stat(res.parts.map((r) => r[k].cpu))));
  console.log('\n  handler /api/order utuh (validasi + indeks + sha256 + verifikasi + snapshot + D1 + Lead):');
  console.log('  modul worker (startup)'.padEnd(24) + f(stat(res.c1.map((r) => r.moduleLoad.cpu))));
  console.log('  c1 cold'.padEnd(24) + f(stat(res.c1.map((r) => r.cold.cpu))));
  console.log('  c1 warm'.padEnd(24) + f(stat(res.c1.map((r) => r.warm.cpu))));
  console.log('  legacy cold (+shadow)'.padEnd(24) + f(stat(res.legacy.map((r) => r.cold.cpu))));
  console.log('  legacy warm (+shadow)'.padEnd(24) + f(stat(res.legacy.map((r) => r.warm.cpu))));
  console.log('\n  heap MB (bagian / c1 / legacy): ' + [res.parts, res.c1, res.legacy].map((x) => f(stat(x.map((r) => r.heapMB)))).join(' · '));
}

if (process.argv[2] === '--child') child().catch((e) => { console.error(e); process.exit(1); });
else main();
