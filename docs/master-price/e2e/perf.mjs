// Phase 5 — performa & beban terhadap worker ASLI di workerd lokal (wrangler dev :8787) + webserver tiruan (:5390, kontrol :5391).
// Waktu = wall clock dari klien (termasuk proxy wrangler, D1 lokal, I/O aset) → batas atas, bukan CPU Cloudflare.
// pakai: node docs/master-price/e2e/perf.mjs <cold|stampede|slow|warm> [folder-xionco-web]
import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';
const WEB = process.argv[3] || process.cwd();   // folder xionco-web
const require = createRequire(WEB.replace(/\\/g, '/') + '/tests/x.js');
const F = require('./helpers/order-fixtures.js');
const IX = require('../data/price-index.json');
const BASE = 'http://127.0.0.1:8787', CTL = 'http://127.0.0.1:5391';
const ENT = [{ id: 'kyrios', v: 6, s: -1, q: 2 }, { id: 'nora', v: -1, s: -1, q: 1 }, { id: 'vazratrack', v: 0, s: -1, q: 1, kit: { rail: 100, eu: 2, usb: 1 } }];
const ctl = async (q = '') => (await fetch(CTL + '/?' + q)).json();
async function order(ent = ENT) {
  const o = F.orderC1(ent, { zone: 'jatim' }), t = performance.now();
  const r = await fetch(BASE + '/api/order', { method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ order: o, vid: 'VABCDEFGH12', ref: 'W-ABC123' }) });
  const text = await r.text();
  return { status: r.status, ms: performance.now() - t, err: r.status === 200 ? '' : text.slice(0, 160) };
}
async function pageLoad() {
  const all = IX.m.all, t = performance.now();
  const rs = await Promise.all([0, 100, 200].map((i) => fetch(BASE + '/api/master-price?ids=' + all.slice(i, i + 100).join(','))));
  await Promise.all(rs.map((r) => r.text()));
  return { ms: performance.now() - t, st: rs.map((r) => r.status), cache: rs.map((r) => r.headers.get('x-master-price-cache')) };
}
const q = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return +s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))].toFixed(1); };
const stat = (xs) => ({ n: xs.length, min: q(xs, 0), p50: q(xs, 0.5), p95: q(xs, 0.95), max: q(xs, 1) });
const up = async () => (await ctl()).queries;
const mode = process.argv[2];
await ctl('reset=1');   // price1 = snapshot 17 Des (= harga statis) → pesanan fixture terverifikasi
const out = { mode };
if (mode === 'cold' || mode === 'warm') {
  let u0 = await up();
  const first = await order(); out.first = { status: first.status, ms: +first.ms.toFixed(1), upstream: (await up()) - u0, err: first.err };
  u0 = await up();
  const second = await order(); out.second = { status: second.status, ms: +second.ms.toFixed(1), upstream: (await up()) - u0 };
  const seq = []; for (let i = 0; i < 40; i++) { const r = await order(); if (r.status !== 200) out.seqErr = r; seq.push(r.ms); }
  out.seq = stat(seq);
  u0 = await up();
  const t = performance.now(); const par = await Promise.all(Array.from({ length: 30 }, () => order()));
  out.par30 = { wallMs: +(performance.now() - t).toFixed(1), status: [...new Set(par.map((r) => r.status))], lat: stat(par.map((r) => r.ms)), upstream: (await up()) - u0 };
  const pl = []; for (let i = 0; i < 20; i++) pl.push((await pageLoad()).ms);
  out.pageLoadHit = stat(pl);
}
if (mode === 'stampede') {
  const u0 = await up(), t = performance.now();
  const rs = await Promise.all(Array.from({ length: 100 }, () => pageLoad()));
  out.stampede = { visitors: 100, requests: 300, wallMs: +(performance.now() - t).toFixed(1), status: [...new Set(rs.flatMap((r) => r.st))],
    miss: rs.flatMap((r) => r.cache).filter((c) => c === 'MISS').length, upstreamQueries: (await up()) - u0, lat: stat(rs.map((r) => r.ms)) };
  const u1 = await up(); const again = await Promise.all(Array.from({ length: 100 }, () => pageLoad()));
  out.after = { upstreamQueries: (await up()) - u1, miss: again.flatMap((r) => r.cache).filter((c) => c === 'MISS').length, lat: stat(again.map((r) => r.ms)) };
}
if (mode === 'slow') {
  await ctl('delay=5000'); let r = await order(); out.delay5000 = { status: r.status, ms: +r.ms.toFixed(0), err: r.err };
  await ctl('delay=1500'); r = await order(); out.delay1500 = { status: r.status, ms: +r.ms.toFixed(0), err: r.err };
  await ctl('delay=0'); r = await order(); out.hitAfter = { status: r.status, ms: +r.ms.toFixed(1) };
}
console.log(JSON.stringify(out, null, 1));
