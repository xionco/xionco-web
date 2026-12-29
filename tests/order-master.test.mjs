/* Test — Phase 4 (18-12-2026): verifikasi pesanan di server dengan Master Price (verifier d2, indeks xpi2).
   Unit: indeks (daftar ID = browser, kerangka, check), view harga master = pipeline penuh (paritas acak), pidsOf.
   Integrasi: POST /api/order lewat worker/index.js dengan masterPrice nyala — upstream webserver tiruan + caches.default tiruan:
   base / add-on / turunan / kunci / pengaman 50% / hidden, price1 berubah → 409 → setujui → 200, master gagal → 503 tanpa simpan,
   produk statis tetap jalan, snapshot (sumber, price1, waktu) tidak berubah setelahnya, browser & server berbagi cache. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import worker from '../worker/index.js';
import { _resetCatalog } from '../worker/funnel.js';
import { masterPricesFor, CHUNK } from '../worker/master-price.js';
import { d1, assets, ctx, capiSpy, rowOf, countOf, ORIGIN } from './helpers/worker-env.mjs';

const require = createRequire(import.meta.url);
const F = require('./helpers/order-fixtures.js');
const H = require('./helpers/app-pricing-harness.js');
const legacy = require('./fixtures/legacy-pricing.js');
const XOC = require('../shared/order-calc.js');
const XOV = require('../shared/order-verify.js');
const XPI = require('../shared/price-index.js');
const XMP = require('../shared/master-price.js');
const SNAP = require('../docs/master-price/data/master-price1-2026-12-17.json');

const LK = F.lockedCatalog();   // katalog nyata + beberapa harga dikunci (menguji priceLock)
const IXJ = JSON.parse(LK.text);
const IX = XPI.open(IXJ);
const clone = (o) => JSON.parse(JSON.stringify(o));
const REF = 'W-ABC123', VID = 'VABCDEFGH12', KEY = 'k'.repeat(40);
const UP = 'https://hig.example/api/public/master-price';

/* ------------------------------------------------------------------ unit: indeks */
test('indeks: daftar ID master = yang diminta browser (XMP.collectIds produk aktif); setiap produk yang memakai price1 punya kerangka', () => {
  const act = clone(LK.doc.items).map(XOC.normProduct).filter((p) => p.status === 'aktif');
  assert.deepEqual(IXJ.m.all, XMP.collectIds(act));
  act.forEach((p) => {
    if (!XMP.collectIds([p]).length) return;
    const g = XOC.KIT_ID === p.id || IXJ.products[p.id] ? p.id : 'poel';
    assert.ok(IX.dep(g), p.id);
    XMP.collectIds([p]).forEach((id) => assert.ok(IX.ids([g]).includes(id), p.id + ' #' + id));
  });
  assert.deepEqual(IX.ids(['kyrios', 'nora', 'kyrios', 'tidak-ada']), [69, 90]);
  assert.deepEqual(IX.ids(['cameo']), [], 'produk terkunci penuh tidak butuh price1');
  // kerangka tidak memuat kolom yang tidak memengaruhi harga
  const txt = JSON.stringify(IXJ.m.dep);
  for (const k of ['"name"', '"img"', '"was"', '"status"', '"priceLockReason"', '"desc"', '"group"']) assert.ok(!txt.includes(k), k);
});

test('check(): bagian m rusak → indeks ditolak', () => {
  const bad = [
    (ix) => { delete ix.m; },
    (ix) => { ix.m.all = ix.m.all.slice().reverse(); },
    (ix) => { ix.m.all = [0]; },
    (ix) => { ix.m.dep['tidak-ada'] = clone(ix.m.dep.kyrios); },
    (ix) => { ix.m.dep.kyrios.ids = [999999]; },
    (ix) => { ix.m.dep.kyrios.ids = []; },
    (ix) => { ix.m.dep.kyrios.sk = []; },
    (ix) => { ix.m.dep.kyrios.sk[0].status = 'arsip'; },
  ];
  assert.deepEqual(XPI.check(IXJ), []);
  bad.forEach((mut, i) => { const ix = clone(IXJ); mut(ix); assert.ok(XPI.check(ix).length > 0, 'kasus ' + i); });
});

/* view master = pipeline penuh (prepare dengan price1 → indeks) untuk SEMUA pilihan, kit & CUBIX */
function fullView(prices) { return XPI.open(XPI.build(XOC.prepare(LK.doc, { prices }).list, { sha256: IXJ.src.sha256 })); }
let seed = 11;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
test('paritas: view harga master = kalkulator penuh — price1 kosong, snapshot, dan acak (termasuk melewati pengaman 50%)', () => {
  const rand = {}; Object.keys(SNAP.price1).forEach((k) => { rand[k] = Math.round(SNAP.price1[k] * (0.4 + rnd() * 1.4) / 1000) * 1000; });
  for (const prices of [{}, SNAP.price1, rand]) {
    const V = IX.master(prices), W = fullView(prices);
    let n = 0;
    Object.keys(IXJ.products).forEach((id) => {
      const e = IXJ.products[id];
      const sels = e.v ? Object.keys(e.v).flatMap((vk) => (e.v[vk].s ? Object.keys(e.v[vk].s).map((sl) => [vk, sl]) : [[vk, null]])) : [[null, null]];
      sels.forEach(([vk, sl]) => { n++; assert.deepEqual(V.sel(id, vk, sl), W.sel(id, vk, sl), id + ' ' + vk + ' ' + sl); });
      assert.equal(V.sel(id, 'tidak-ada', null), null);
    });
    assert.ok(n > 1500);
    for (const rail of [0, 50, 100]) for (let eu = 0; eu <= 10; eu++) for (let usb = 0; usb <= 10; usb++) assert.deepEqual(V.kit('vazratrack', { rail, eu, usb }), W.kit('vazratrack', { rail, eu, usb }));
    const mods = Object.keys(XOC.CBX_MOD);
    for (let i = 0; i < 200; i++) { const m = Array.from({ length: 1 + Math.floor(rnd() * 7) }, () => mods[Math.floor(rnd() * mods.length)]); assert.deepEqual(V.cbx(m), W.cbx(m), m.join(',')); }
  }
  // price1 kosong = indeks statis persis
  const V0 = IX.master({});
  Object.keys(IXJ.products).forEach((id) => { const e = IXJ.products[id]; if (!e.v) assert.deepEqual(V0.sel(id, null, null), IX.sel(id, null, null)); });
});

test('pidsOf: produk, kit, sumber CUBIX; penawaran & Customize tidak', () => {
  const o = { items: [{ id: 'kyrios' }, { id: 'vazratrack' }, { id: 'cbx-1', custom: { mods: [] } }, { id: 'Q-1', quote: 'Q-1' }, { id: 'cz-1' }, { id: 'kyrios' }] };
  const p = XOV.pidsOf(o);
  assert.deepEqual(p.slice(0, 2), ['kyrios', 'vazratrack']);
  Object.keys(XOC.CBX_MOD).forEach((k) => assert.ok(p.includes(XOC.CBX_MOD[k].pid)));
  assert.ok(!p.includes('Q-1') && !p.includes('cz-1'));
  assert.equal(p.filter((x) => x === 'kyrios').length, 1);
});

/* ------------------------------------------------------------------ integrasi: worker /api/order */
const upstream = { prices: Object.assign({}, SNAP.price1), hidden: new Set(SNAP.hidden), down: 0, calls: [] };
function memCache() { const m = new Map(); return { m, match: async (r) => { const e = m.get(r.url); return e ? e.clone() : undefined; }, put: async (r, res) => { m.set(r.url, res.clone()); } }; }
let edge = memCache();
globalThis.caches = { get default() { return edge; } };
async function hig(url, init) {   // webserver (patch Phase 3) tiruan
  const u = new URL(url);
  upstream.calls.push(u.searchParams.get('ids'));
  if (init.headers['x-master-price-key'] !== KEY) return new Response('{"ok":false,"error":"kunci"}', { status: 401 });
  if (upstream.down) return new Response('{"ok":false,"error":"server"}', { status: upstream.down });
  const items = u.searchParams.get('ids').split(',').map(Number).filter((no) => upstream.prices[no] && !upstream.hidden.has(no)).map((no) => ({ no, price1: upstream.prices[no] }));
  return new Response(JSON.stringify({ ok: true, items, at: new Date().toISOString() }), { status: 200, headers: { 'content-type': 'application/json' } });
}
const FILES = { '/data/products.json': () => new Response(LK.buf, { status: 200 }), '/data/price-index.json': () => new Response(LK.text, { status: 200 }) };
const FEAT = { ...FILES, '/data/features.json': () => new Response(JSON.stringify({ features: { masterPrice: true } }), { status: 200 }) };
const ENV = (extra = {}) => ({ DB: d1(), ASSETS: assets(FEAT), MASTER_PRICE_URL: UP, MASTER_PRICE_KEY: KEY, META_PIXEL_ID: '1', META_CAPI_TOKEN: 't', ...extra });
async function post(env, o) {
  const c = ctx();
  const res = await worker.fetch(new Request(ORIGIN + '/api/order', { method: 'POST', headers: { 'content-type': 'application/json', origin: ORIGIN },
    body: JSON.stringify({ order: o, vid: VID, ref: REF, eid: 'lea-m1', url: ORIGIN + '/v5/#/bayar' }) }), env, c);
  await c.done();
  return { status: res.status, json: await res.json() };
}
/** pesanan browser yang memuat harga master — app.js asli di atas katalog yang sudah diterapkan price1 (seperti XVDB.activeProducts) */
function browserOrder(entries, prices, form) {
  const APP = H.app(XOC.prepare(LK.doc, { prices }).byId, { XPAY: legacy().XPAY, XC: F.XC });
  const k = APP.calc(clone(entries), form || {});
  const o = { id: APP.orderId(), ver: APP.ORDER_VER, created: 1, account: null,
    items: k.lines.map((l) => ({ id: l.p.id, name: l.p.name, variant: l.c.label, qty: l.q, price: l.c.price, custom: l.custom ? l.e.cfg : undefined, adjust: l.e.pc || undefined, quote: l.quote ? l.e.code : undefined, quoteRef: l.ref })),
    subtotal: k.sub, discount: k.disc || 0, promo: k.disc ? k.promo.code : undefined, shipping: k.ship, install: k.inst, total: k.total,
    customer: { name: 'Uji', phone: '081234567890', email: 'uji@example.test' }, address: { name: 'Uji', address: 'Jl. Uji 1', city: 'Jakarta', zip: '12345', zone: (form || {}).zone },
    method: 'va', eta: '1–3 hari', src: { first: null, last: null }, status: 'pending' };
  o.items.forEach((it, i) => { it.sel = APP.lineSel(k.lines[i]); });
  o.expect = APP.orderExpect(o);
  return { o: clone(o), APP };
}
function accept(o, next, APP) {
  const x = clone(o);
  x.accepted = { from: o.expect.total };
  x.items.forEach((it, i) => { it.price = next.items[i]; });
  Object.assign(x, { subtotal: next.subtotal, discount: next.discount, shipping: next.shipping, install: next.install, total: next.total });
  x.expect = APP.orderExpect(x);
  return x;
}
const kyr = LK.doc.items.find((p) => p.id === 'kyrios');
const iOf = (p, key) => p.variants.findIndex((v) => v.key === key);
const FAUX = iOf(kyr, 'Faux-BLACK'), FAB = iOf(kyr, 'Fabric-BLACK'), ELITE = kyr.variants.findIndex((v) => v.auto === 'elite' && v.priceFrom);
const FAUX_ADD = kyr.variants[FAUX].priceAdd[0].add, ELITE_ADD = kyr.variants[ELITE].priceAdd.reduce((s, c) => s + c.add, 0);
const ELITE_BASE = kyr.variants.find((v) => v.key === kyr.variants[ELITE].priceFrom[0]);
const ENTRIES = [{ id: 'kyrios', v: FAB, s: -1, q: 1 }, { id: 'kyrios', v: FAUX, s: -1, q: 2 }, { id: 'kyrios', v: ELITE, s: -1, q: 1 }, { id: 'cameo', v: 0, s: -1, q: 1 }, { id: 'nora', v: -1, s: -1, q: 4 }];

test.beforeEach(() => { _resetCatalog(); edge = memCache(); upstream.prices = Object.assign({}, SNAP.price1); upstream.hidden = new Set(SNAP.hidden); upstream.down = 0; upstream.calls = []; });

test('masterPrice nyala, price1 = snapshot: harga sama dengan statis → 200 verified; snapshot sumber master + price1 yang dipakai', async () => {
  const spy = capiSpy(hig);
  try {
    const env = ENV(), { o } = browserOrder(ENTRIES, SNAP.price1);
    const r = await post(env, o);
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(r.json.verify, 'verified');
    const sn = rowOf(env, o.id).data.server.snapshot;
    assert.equal(sn.catalog.source, 'master');
    assert.deepEqual(sn.calc.verify, 'd2');
    assert.deepEqual(sn.master.prices, { 69: SNAP.price1[69], 90: SNAP.price1[90] }, 'hanya price1 yang dibutuhkan pesanan');
    assert.ok(!Number.isNaN(Date.parse(sn.master.at)));
    assert.deepEqual(sn.items.map((x) => x.src), ['master', 'master', 'master', 'static', 'master']);
    assert.equal(spy.leads()[0].body.data[0].custom_data.value, sn.total);
  } finally { spy.restore(); }
});

test('admin menaikkan price1: base, add-on, turunan ikut; kunci tetap; browser lama → 409 price_changed → setujui → 200', async () => {
  const spy = capiSpy(hig);
  try {
    const env = ENV(), { o, APP } = browserOrder(ENTRIES, SNAP.price1);   // pembeli melihat harga lama (cache perangkat)
    upstream.prices[69] += 100000; upstream.prices[90] += 50000; upstream.prices[17] += 77000;
    const r = await post(env, o);
    assert.equal(r.status, 409);
    assert.equal(r.json.error, 'price_changed');
    const p69 = upstream.prices[69];
    assert.deepEqual(r.json.next.items, [p69, p69 + FAUX_ADD, ELITE_BASE.priceAdd ? p69 + ELITE_BASE.priceAdd[0].add + ELITE_ADD : p69 + ELITE_ADD, o.items[3].price, upstream.prices[90]]);
    assert.equal(r.json.next.items[3], o.items[3].price, 'CAMEO terkunci: price1 #17 berubah, harga tetap');
    assert.equal(countOf(env), 0, 'tidak disimpan');
    const ok = await post(env, accept(o, r.json.next, APP));
    assert.equal(ok.status, 200, JSON.stringify(ok.json));
    const sn = rowOf(env, o.id).data.server.snapshot;
    assert.equal(sn.total, r.json.next.total);
    assert.equal(sn.master.prices[69], p69);
    // pesanan tersimpan tidak berubah walau price1 berubah lagi
    const before = JSON.stringify(rowOf(env, o.id));
    upstream.prices[69] += 1; edge = memCache();
    assert.equal((await post(env, browserOrder(ENTRIES, upstream.prices).o)).status, 200);
    assert.equal(JSON.stringify(rowOf(env, o.id)), before);
  } finally { spy.restore(); }
});

test('pembeli yang sudah melihat harga baru → 200 langsung (browser & server memakai price1 yang sama)', async () => {
  const spy = capiSpy(hig);
  try {
    upstream.prices[69] += 100000;
    const env = ENV(), { o } = browserOrder(ENTRIES, upstream.prices);
    const r = await post(env, o);
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(rowOf(env, o.id).data.server.snapshot.items[1].unit, upstream.prices[69] + FAUX_ADD);
  } finally { spy.restore(); }
});

test('pengaman 50%: price1 melonjak → harga statis dipakai server (sama dengan browser)', async () => {
  const spy = capiSpy(hig);
  try {
    upstream.prices[69] = SNAP.price1[69] * 3;
    const env = ENV(), { o } = browserOrder(ENTRIES, upstream.prices);
    assert.equal(o.items[0].price, kyr.variants[FAB].price, 'browser menahan harga statis');
    const r = await post(env, o);
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(rowOf(env, o.id).data.server.snapshot.items[0].unit, kyr.variants[FAB].price);
  } finally { spy.restore(); }
});

test('item hidden / price1 tidak dikirim webserver → harga statis simpul itu (browser & server sama)', async () => {
  const spy = capiSpy(hig);
  try {
    upstream.hidden.add(69);
    const env = ENV(), { o } = browserOrder(ENTRIES, Object.fromEntries(Object.entries(upstream.prices).filter(([k]) => +k !== 69)));
    const r = await post(env, o);
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(rowOf(env, o.id).data.server.snapshot.items[1].unit, kyr.variants[FAUX].price);
    assert.deepEqual(rowOf(env, o.id).data.server.snapshot.master.prices, { 90: SNAP.price1[90] });
  } finally { spy.restore(); }
});

test('master tidak tersedia → 503 verify_unavailable master_unavailable: tidak disimpan, tanpa Lead, tanpa harga browser/statis diam-diam', async () => {
  for (const [name, setup] of [
    ['webserver 500', () => { upstream.down = 500; return {}; }],
    ['kunci salah', () => ({ MASTER_PRICE_KEY: 'x'.repeat(40) })],
    ['MASTER_PRICE_URL kosong', () => ({ MASTER_PRICE_URL: '' })],
    ['tidak terjangkau', () => ({ MASTER_PRICE_URL: 'https://mati.example/x' })],
  ]) {
    _resetCatalog(); edge = memCache(); upstream.down = 0;
    const spy = capiSpy((url, init) => (String(url).includes('mati.example') ? Promise.reject(new TypeError('fetch failed')) : hig(url, init)));
    try {
      const env = ENV(setup()), { o } = browserOrder(ENTRIES, SNAP.price1);
      const r = await post(env, o);
      assert.deepEqual([r.status, r.json], [503, { ok: false, error: 'verify_unavailable', id: o.id, reason: 'master_unavailable' }], name);
      assert.equal(countOf(env), 0, name);
      assert.equal(spy.leads().length, 0, name);
    } finally { spy.restore(); }
  }
});

test('pesanan tanpa produk master tetap jalan saat master mati (tidak ada price1 yang dibutuhkan)', async () => {
  const spy = capiSpy(hig);
  try {
    upstream.down = 500;
    const env = ENV(), { o } = browserOrder([{ id: 'cameo', v: 0, s: -1, q: 1 }], {});
    const r = await post(env, o);
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(upstream.calls.length, 0);
    const sn = rowOf(env, o.id).data.server.snapshot;
    assert.equal(sn.catalog.source, 'static');
    assert.equal(sn.master, null);
  } finally { spy.restore(); }
});

test('masterPrice mati (bawaan) → harga statis, tanpa permintaan ke webserver (perilaku Tahap D)', async () => {
  const spy = capiSpy(hig);
  try {
    const env = ENV({ ASSETS: assets(FILES) }), { o } = browserOrder(ENTRIES, {});
    const r = await post(env, o);
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(upstream.calls.length, 0);
    assert.equal(rowOf(env, o.id).data.server.snapshot.catalog.source, 'static');
  } finally { spy.restore(); }
});

test('browser & server berbagi cache edge: potongan ID sama dengan shared/master-price.js → pesanan memakai entri cache browser', async () => {
  const spy = capiSpy(hig);
  try {
    const env = ENV();
    // browser memuat katalog: XMP.load dengan potongan 100 ID lewat worker yang sama
    const ld = await XMP.load({ ids: IXJ.m.all, endpoint: ORIGIN + '/api/master-price', fetch: (u) => worker.fetch(new Request(u), env, ctx()), timeout: 5000 });
    assert.equal(ld.ok, true);
    const before = upstream.calls.length;
    assert.equal(before, Math.ceil(IXJ.m.all.length / CHUNK));
    const { o } = browserOrder(ENTRIES, ld.prices);
    const r = await post(env, o);
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(upstream.calls.length, before, 'server tidak meminta ulang ke webserver (HIT cache yang sama)');
  } finally { spy.restore(); }
});

test('masterPricesFor: hanya potongan yang memuat ID dibutuhkan; ID di luar daftar diminta terpisah; respons rusak → gagal', async () => {
  const seen = [];
  const env = { MASTER_PRICE_URL: UP, MASTER_PRICE_KEY: KEY };
  const all = Array.from({ length: 250 }, (_, i) => i + 1);
  const fetchUp = async (url) => { const ids = new URL(url).searchParams.get('ids'); seen.push(ids); return new Response(JSON.stringify({ ok: true, items: ids.split(',').map((x) => ({ no: +x, price1: +x * 10 })), at: '2026-12-18T00:00:00.000Z' }), { status: 200 }); };
  const r = await masterPricesFor(env, null, ORIGIN, all, [150, 5, 9999], { cache: null, fetch: fetchUp });
  assert.equal(r.ok, true);
  assert.deepEqual(r.prices, { 5: 50, 150: 1500, 9999: 99990 });
  assert.deepEqual(seen.map((s) => s.split(',').length), [100, 100, 1]);
  assert.equal(seen[0].split(',')[0], '1'); assert.equal(seen[1].split(',')[0], '101');
  assert.deepEqual(await masterPricesFor(env, null, ORIGIN, all, [], { cache: null, fetch: fetchUp }), { ok: true, prices: {}, at: null, cache: [] });
  const broken = await masterPricesFor(env, null, ORIGIN, all, [5], { cache: null, fetch: async () => new Response('{"ok":true,"items":[{"no":5,"price1":1},{"no":5,"price1":2}]}') });
  assert.equal(broken.ok, false);
});

/* ------------------------------------------------------------------ Phase 5: keranjang campuran & jalur legacy */
const MIX = [{ id: 'kyrios', v: FAB, s: -1, q: 1 }, { id: 'vazratrack', v: 0, s: -1, q: 1, kit: { rail: 50, eu: 1, usb: 1 } },
  { id: 'cbx-1', type: 'cubix', title: 'CUBIX', sub: 'x', cfg: { mods: [{ k: 'ac' }, { k: 'al' }, { k: 'ac' }] }, q: 1 },
  { id: 'poel', v: 0, s: 2, q: 1 }, { id: 'poel', v: 1, s: 0, q: 1 },   // POEL dilebur (XCN): Headboard › 160 · No headboard › 90
  { id: 'kyrios', v: FAUX, s: -1, q: 1, pc: { w: 210.6, d: 85, w0: 195, d0: 85, metal: 'brass', metal0: 'brass' } },
  { id: 'q-1', type: 'quote', code: 'ABCD2345', title: 'Meja', sub: 'Meja', price: 9000000, q: 1 }];
const bumpAll = (pct) => Object.fromEntries(Object.entries(SNAP.price1).map(([k, v]) => [k, Math.round(v * (1 + pct) / 1000) * 1000]));

test('keranjang campuran (produk, kit VAZRA, CUBIX, POEL + POEL tanpa headboard, ukuran, penawaran) — semua price1 naik 7%: server = app.js dengan harga baru', async () => {
  const spy = capiSpy(hig);
  try {
    const env = ENV(), old = browserOrder(MIX, SNAP.price1, { zone: 'jabodetabek', install: true });
    upstream.prices = bumpAll(0.07);
    const neu = browserOrder(MIX, upstream.prices, { zone: 'jabodetabek', install: true });
    const r = await post(env, old.o);
    assert.equal(r.status, 409); assert.equal(r.json.error, 'price_changed');
    const st = r.json.items.map((x) => x.status);
    assert.deepEqual(st, ['verified', 'verified', 'verified', 'verified', 'verified', 'unverified', 'unverified']);
    st.forEach((s, i) => { if (s === 'verified') assert.equal(r.json.next.items[i], neu.o.items[i].price, 'item ' + i + ' ' + MIX[i].id); });
    assert.notEqual(r.json.next.items[0], old.o.items[0].price, 'KYRIOS naik');
    assert.notEqual(r.json.next.items[1], old.o.items[1].price, 'kit VAZRA naik (price1 #163–166)');
    assert.notEqual(r.json.next.items[2], old.o.items[2].price, 'CUBIX naik (price1 modul & paket)');
    assert.notEqual(r.json.next.items[3], old.o.items[3].price, 'POEL headboard naik');
    assert.notEqual(r.json.next.items[4], old.o.items[4].price, 'POEL tanpa headboard (produk asal dilebur) naik');
    assert.equal(countOf(env), 0);
    // browser yang sudah memuat harga baru → langsung diterima (partial: ukuran & penawaran tetap ditandai)
    const ok = await post(env, neu.o);
    assert.equal(ok.status, 200, JSON.stringify(ok.json));
    assert.equal(ok.json.verify, 'partial');
    const sn = rowOf(env, neu.o.id).data.server.snapshot;
    assert.deepEqual(sn.items.map((x) => x.src), ['master', 'master', 'master', 'master', 'master', 'master', 'client']);
    assert.deepEqual(Object.keys(sn.master.prices).map(Number).sort((a, b) => a - b), IX.ids(XOV.pidsOf(neu.o)), 'snapshot menyimpan tepat price1 yang dibutuhkan pesanan');
    assert.ok([69, 94, 163, 164, 165, 166].every((id) => sn.master.prices[id] === upstream.prices[id]));
  } finally { spy.restore(); }
});

test('browser lama (payload Tahap B, jalur legacy) saat masterPrice nyala: tetap diterima & ditandai legacy, tanpa permintaan price1, shadow dilewati', async () => {
  const spy = capiSpy(hig);
  try {
    const env = ENV(), o = F.orderOf([{ id: 'kyrios', v: FAB, s: -1, q: 1 }], { zone: 'jatim' });
    const r = await post(env, o);
    assert.equal(r.status, 200, JSON.stringify(r.json));
    const d = rowOf(env, o.id).data;
    assert.deepEqual([d.server.path, d.server.verified], ['legacy', false]);
    assert.equal(d.server.shadow.status, 'skipped');
    assert.equal(upstream.calls.length, 0);
  } finally { spy.restore(); }
});

/* ------------------------------------------------------------------ keputusan fail-closed (18-12-2026)
   1 tanpa fallback statis untuk produk master · 2 tidak disimpan · 3 tanpa Lead · 5 pilihan terkunci tetap bisa dipesan tanpa
   webserver · 6 keranjang campuran tidak diterima dengan harga statis · 7 coba lagi dengan ID sama · 8 harga berubah selama
   gangguan → konfirmasi (409) sebelum disimpan. (4 keranjang utuh = browser, dibuktikan E2E: docs/master-price/pengujian.md) */
test('masterDep: pilihan yang dinyatakan bebas price1 TIDAK PERNAH berubah oleh price1 (semua pilihan × 8 peta harga); kit & CUBIX bergantung, pilihan terkunci tidak', () => {
  const rand = () => { const m = {}; IXJ.m.all.forEach((id) => { m[id] = Math.round((SNAP.price1[id] || 1000000) * (0.55 + rnd() * 0.9) / 1000) * 1000; }); return m; };
  const views = [{}, SNAP.price1, rand(), rand(), rand(), rand(), rand(), rand()].map((m) => IX.master(m));
  let dep = 0, free = 0;
  Object.keys(IXJ.products).forEach((id) => {
    const e = IXJ.products[id];
    const sels = e.v ? Object.keys(e.v).flatMap((vk) => (e.v[vk].s ? Object.keys(e.v[vk].s).map((sl) => [vk, sl]) : [[vk, null]])) : [[null, null]];
    sels.forEach(([vk, sl]) => {
      if (IX.masterDep('product', { pid: id, vk, sl })) { dep++; return; }
      free++;
      views.forEach((V) => assert.deepEqual(V.sel(id, vk, sl), IX.sel(id, vk, sl), id + ' ' + vk + ' ' + sl));
    });
  });
  assert.ok(dep > 1400 && free > 10, dep + ' / ' + free);
  assert.equal(IX.masterDep('product', { pid: 'somno', vk: 'Fabric-IVORY', sl: '90cm' }), false, 'SOMNO Ivory 90 terkunci (typo)');
  assert.equal(IX.masterDep('product', { pid: 'somno', vk: 'Fabric-BLACK', sl: '90cm' }), true);
  assert.equal(IX.masterDep('kit', { pid: 'vazratrack', kit: { rail: 100, eu: 2, usb: 1 } }), true);
  assert.equal(IX.masterDep('cubix', { mods: ['ac', 'al'] }), true);
  assert.equal(IX.masterDep('quote', { code: 'X' }), false);
  const o = { items: [{ id: 'somno', sel: { t: 'product', pid: 'somno', vk: 'Fabric-IVORY', sl: '90cm' } }, { id: 'cameo', sel: { t: 'product', pid: 'cameo', vk: 'Pet Friendly', sl: null } }] };
  assert.deepEqual(XOV.pidsOf(o, IX), [], 'hanya pilihan terkunci → tidak butuh price1');
  o.items.push({ id: 'nora', sel: { t: 'product', pid: 'nora', vk: null, sl: null } });
  assert.deepEqual(XOV.pidsOf(o, IX), ['nora']);
});

const SOM = (sl) => ({ id: 'somno', v: 1, s: sl, q: 1 });   // Fabric-IVORY: s 0 = 90cm (terkunci), s 1 = 120cm (master)
test('ketentuan 5: pilihan terkunci dari produk campuran (SOMNO Ivory 90) tetap bisa dipesan saat webserver mati — harga katalog, tanpa permintaan price1', async () => {
  const spy = capiSpy(hig);
  try {
    upstream.down = 500;
    const env = ENV(), { o } = browserOrder([SOM(0)], {});
    assert.equal(o.items[0].price, 20240000);
    const r = await post(env, o);
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(upstream.calls.length, 0);
    const sn = rowOf(env, o.id).data.server.snapshot;
    assert.deepEqual([sn.catalog.source, sn.master, sn.items[0].src, sn.items[0].unit], ['static', null, 'static', 20240000]);
    // ukuran lain produk yang sama memakai price1 → ditolak sementara
    const r2 = await post(env, browserOrder([SOM(1)], {}).o);
    assert.deepEqual([r2.status, r2.json.reason], [503, 'master_unavailable']);
  } finally { spy.restore(); }
});

test('ketentuan 1, 2, 3, 6: keranjang campuran (terkunci + master) saat webserver mati → 503 untuk SELURUH pesanan, tidak disimpan, tanpa Lead', async () => {
  const spy = capiSpy(hig);
  try {
    upstream.down = 500;
    const env = ENV(), { o } = browserOrder([SOM(0), { id: 'cameo', v: 0, s: -1, q: 1 }, { id: 'nora', v: -1, s: -1, q: 1 }], SNAP.price1);
    const r = await post(env, o);
    assert.deepEqual([r.status, r.json], [503, { ok: false, error: 'verify_unavailable', id: o.id, reason: 'master_unavailable' }]);
    assert.equal(countOf(env), 0);
    assert.equal(spy.leads().length, 0);
    assert.ok(!JSON.stringify(r.json).includes('next'), 'tidak ada angka statis yang ditawarkan');
  } finally { spy.restore(); }
});

test('ketentuan 7 & 8: setelah webserver pulih, pesanan YANG SAMA (ID sama) diterima; bila harga berubah selama gangguan → 409 konfirmasi dulu, lalu ID sama disimpan', async () => {
  const spy = capiSpy(hig);
  try {
    const env = ENV(), { o, APP } = browserOrder([{ id: 'nora', v: -1, s: -1, q: 1 }, SOM(0)], SNAP.price1);
    upstream.down = 500;
    assert.equal((await post(env, o)).status, 503);
    // 7: pulih tanpa perubahan harga → kiriman ulang identik diterima dengan ID yang sama
    upstream.down = 0;
    const ok = await post(env, o);
    assert.equal(ok.status, 200, JSON.stringify(ok.json));
    assert.equal(ok.json.id, o.id); assert.ok(rowOf(env, o.id));
    assert.equal(spy.leads().length, 1);
    // 8: gangguan, admin mengubah harga, pulih → 409 dengan angka baru; belum disimpan sampai pembeli menyetujui
    _resetCatalog(); edge = memCache();
    const b = browserOrder([{ id: 'nora', v: -1, s: -1, q: 1 }, SOM(0)], SNAP.price1);
    upstream.down = 500;
    assert.equal((await post(env, b.o)).status, 503);
    upstream.prices[90] += 50000; upstream.down = 0;
    const r = await post(env, b.o);
    assert.equal(r.status, 409); assert.equal(r.json.error, 'price_changed');
    assert.deepEqual(r.json.next.items, [upstream.prices[90], 20240000], 'NORA ikut price1 baru, SOMNO Ivory 90 terkunci tetap');
    assert.equal(rowOf(env, b.o.id), null, 'belum disimpan sebelum konfirmasi');
    const acc = accept(b.o, r.json.next, b.APP);
    assert.equal(acc.id, b.o.id);
    const saved = await post(env, acc);
    assert.equal(saved.status, 200, JSON.stringify(saved.json));
    assert.equal(rowOf(env, b.o.id).data.server.snapshot.total, r.json.next.total);
    assert.equal(spy.leads().length, 2, 'Lead hanya untuk pesanan yang tersimpan');
  } finally { spy.restore(); }
});
