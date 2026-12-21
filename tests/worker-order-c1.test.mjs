/* Integration — POST /api/order payload ver 'c1' lewat worker/index.js (Tahap C + Tahap D verifier d1), dan track.js asli
   (XT.order / XT.lead) di vm terhadap worker yang sama:
   verifikasi sebelum simpan dari indeks harga hasil build · 503 verify_unavailable (indeks hilang / rusak / basi, katalog tak
   terbaca, masterPrice, cache gagal) · 409 price_changed → setujui → 200 · 409 item_unavailable · 400 manipulasi · 409 duplikat
   (mine) · konkurensi · snapshot + versi katalog · browser lama (track.js main) lewat jalur legacy yang ditandai · Pixel & CAPI. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import worker from '../worker/index.js';
import { _resetCatalog } from '../worker/funnel.js';
import { d1, assets, ctx, capiSpy, rowOf, countOf, catalogWith, ROOT, ORIGIN } from './helpers/worker-env.mjs';

const require = createRequire(import.meta.url);
const F = require('./helpers/order-fixtures.js');
const REF = 'W-ABC123', VID = 'VABCDEFGH12';
const KEYS = { META_PIXEL_ID: '123', META_CAPI_TOKEN: 'tok' };
const SHA = crypto.createHash('sha256').update(F.DOC_BUF).digest('hex');
const ENV = (extra = {}) => ({ DB: d1(), ASSETS: assets(), ...extra });
async function post(env, body, opt = {}) {
  const c = ctx();
  const res = await worker.fetch(new Request(ORIGIN + (opt.path || '/api/order'), { method: 'POST', headers: { 'content-type': 'application/json', origin: ORIGIN, 'user-agent': 'uji' }, body: JSON.stringify(body) }), env, c);
  await c.done();
  return { status: res.status, json: await res.json() };
}
const payload = (o, extra) => ({ order: o, vid: VID, ref: REF, eid: 'lea-c1uji', url: ORIGIN + '/v5/#/bayar', fbp: 'fb.1.1.1', ...extra });
const order = (entries, form, extra) => F.orderC1(entries || [{ id: 'kyrios', v: 6, s: -1, q: 2 }, { id: 'cameo', v: 0, s: -1, q: 1 }, { id: 'vazratrack', v: 0, s: -1, q: 1, kit: { rail: 100, eu: 2, usb: 1 } }], form || { zone: 'jatim', install: true, promo: 'XIONCO10' }, extra);
/** sama dengan coAccept() di app.js: angka server menggantikan angka browser, expect dihitung ulang */
function accept(o, next) {
  const x = JSON.parse(JSON.stringify(o));
  x.accepted = { from: o.expect.total };
  x.items.forEach((it, i) => { it.price = next.items[i]; });
  Object.assign(x, { subtotal: next.subtotal, discount: next.discount, shipping: next.shipping, install: next.install, total: next.total });
  x.expect = F.APP.orderExpect(x);
  return x;
}
/** katalog + indeks yang dibangun ulang bersama (deploy normal) */
const priceUp = (id, key, add) => catalogWith((items) => { const p = items.find((x) => x.id === id); (key ? p.variants.find((v) => v.key === key) : p).price += add; });
const resp = (body, status = 200) => () => new Response(body, { status });

test.beforeEach(() => _resetCatalog());

test('c1 lengkap & harga sama → 200 { ok, id, ref, verify: verified, value = total server, eid }; tersimpan v4 + snapshot + versi katalog; Lead CAPI value server', async () => {
  const spy = capiSpy();
  try {
    const env = ENV(KEYS), o = order();
    const r = await post(env, payload(o));
    assert.equal(r.status, 200);
    assert.deepEqual(r.json, { ok: true, id: o.id, ref: REF, verify: 'verified', value: o.expect.total, eid: 'lea-c1uji' });
    const x = rowOf(env, o.id);
    assert.equal(x.status, 'pending'); assert.equal(x.total, o.expect.total);
    assert.equal(x.data.v, 4); assert.deepEqual(x.data.client, o);
    assert.equal(x.data.server.path, 'c1');
    const sn = x.data.server.snapshot;
    assert.deepEqual(sn.catalog, { sha256: SHA, bytes: F.DOC_BUF.length, products: F.CAT.list.length, source: 'static' }, 'versi katalog = sha256 products.json');
    assert.deepEqual([sn.calc.verify, sn.calc.index], ['d2', 'xpi2']);
    assert.deepEqual([sn.verified, sn.subtotal, sn.discount, sn.shipping.cost, sn.install.cost, sn.total], [true, o.expect.subtotal, o.expect.discount, o.expect.shipping, o.expect.install, o.expect.total]);
    assert.deepEqual(sn.items.map((i) => [i.pid, i.label, i.unit]), [['kyrios', 'Faux leather · Black', 4668000], ['cameo', sn.items[1].label, o.items[1].price], ['vazratrack', sn.items[2].label, o.items[2].price]]);
    assert.ok(!isNaN(Date.parse(sn.at)));
    assert.equal(spy.leads().length, 1);
    const ev = spy.leads()[0].body.data[0];
    assert.equal(ev.event_id, 'lea-c1uji');
    assert.deepEqual(ev.custom_data, { currency: 'IDR', value: o.expect.total, content_ids: o.items.map((i) => i.id), content_type: 'product' });
  } finally { spy.restore(); }
});

test('harga berubah di katalog publish (indeks dibangun ulang) → 409 price_changed, tidak disimpan, tanpa Lead; disetujui → 200 dengan harga baru + accepted', async () => {
  const spy = capiSpy();
  try {
    const env = ENV({ ...KEYS, ASSETS: assets(priceUp('kyrios', 'Faux-BLACK', 150000)) }), o = order();
    const r = await post(env, payload(o));
    assert.equal(r.status, 409);
    assert.equal(r.json.error, 'price_changed');
    assert.deepEqual(r.json.changes[0], { field: 'item', i: 0, from: 4668000, to: 4818000 });
    assert.equal(r.json.next.items[0], 4818000);
    assert.equal(countOf(env), 0, 'tidak disimpan'); assert.equal(spy.leads().length, 0, 'tanpa Lead');
    assert.equal((await post(env, payload(o))).status, 409, 'tanpa persetujuan tetap 409');
    const a = accept(o, r.json.next), ok = await post(env, payload(a));
    assert.equal(ok.status, 200);
    assert.equal(ok.json.value, r.json.next.total);
    const sn = rowOf(env, o.id).data.server.snapshot;
    assert.deepEqual([rowOf(env, o.id).total, sn.accepted], [r.json.next.total, { from: o.expect.total }]);
    assert.notEqual(sn.catalog.sha256, SHA, 'versi katalog baru tercatat');
    assert.equal(spy.leads()[0].body.data[0].custom_data.value, r.json.next.total);
  } finally { spy.restore(); }
});

test('FAIL-CLOSED: indeks hilang / JSON rusak / bentuk rusak / basi, katalog tak terbaca, masterPrice → 503 verify_unavailable; tidak disimpan, tanpa Lead, tanpa harga browser', async () => {
  const spy = capiSpy();
  try {
    const good = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'price-index.json'), 'utf8'));
    const broken = JSON.parse(JSON.stringify(good)); broken.products.kyrios.v['Faux-BLACK'].p[0] = -1;
    const cases = [
      ['index_missing', { '/data/price-index.json': resp('tidak ada', 404) }],
      ['index_corrupt', { '/data/price-index.json': resp('{"v":1,"gen":"xpi2","src"') }],
      ['index_corrupt', { '/data/price-index.json': resp(JSON.stringify(broken)) }],
      ['index_stale', { '/data/products.json': catalogWith((items) => { items.find((p) => p.id === 'kyrios').variants[0].price += 1; })['/data/products.json'] }],
      ['catalog_unavailable', { '/data/products.json': resp('x', 500) }],
      ['master_unavailable', { '/data/features.json': resp(JSON.stringify({ features: { masterPrice: true } })) }]   // Phase 4: nyala tanpa MASTER_PRICE_URL
    ];
    for (const [reason, over] of cases) {
      _resetCatalog();
      const env = ENV({ ...KEYS, ASSETS: assets(over) }), o = order();
      const r = await post(env, payload(o));
      assert.deepEqual([r.status, r.json], [503, { ok: false, error: 'verify_unavailable', id: o.id, reason }], reason);
      assert.equal(countOf(env), 0, reason);
    }
    assert.equal(spy.leads().length, 0);
  } finally { spy.restore(); }
});

test('cache gagal tidak disimpan: kegagalan pertama → 503, aset pulih → permintaan berikutnya 200 (tanpa menunggu TTL); indeks rusak setelah sukses tetap memakai cache sah', async () => {
  let down = true;
  const env = ENV({ ASSETS: assets({ '/data/price-index.json': () => (down ? new Response('x', { status: 503 }) : new Response(fs.readFileSync(path.join(ROOT, 'data', 'price-index.json')), { status: 200 })) }) });
  const o = order();
  assert.equal((await post(env, payload(o))).status, 503);
  down = false;
  assert.equal((await post(env, payload(o))).status, 200);
  down = true;   // cache isolate (5 menit) sudah berisi indeks yang sah
  assert.equal((await post(env, payload(order()))).status, 200);
});

test('CPU: jalur c1 tidak mem-parse products.json (hanya byte untuk sha256); indeks dibaca sekali per isolate', async () => {
  let ixReads = 0;
  const env = ENV({ ASSETS: assets({
    '/data/products.json': () => { const r = new Response(F.DOC_BUF, { status: 200 }); r.json = () => { throw new Error('products.json di-parse'); }; r.text = () => { throw new Error('products.json dibaca sebagai teks'); }; return r; },
    '/data/price-index.json': () => { ixReads++; return new Response(fs.readFileSync(path.join(ROOT, 'data', 'price-index.json')), { status: 200 }); }
  }) });
  for (let i = 0; i < 5; i++) assert.equal((await post(env, payload(order()))).status, 200);
  assert.equal(ixReads, 1);
});

test('MANIPULASI lewat worker: jenis item, identitas, nama → 400 payload; produk/varian/kit hilang → 409 item_unavailable; tidak disimpan, tanpa Lead', async () => {
  const spy = capiSpy();
  try {
    const env = ENV(KEYS);
    const bads = [
      (o) => { o.items[0].sel = { t: 'custom' }; },
      (o) => { o.items[0].sel = { t: 'quote', code: 'ZZZZ9999' }; },
      (o) => { o.items[0].sel.pid = 'cameo'; },
      (o) => { o.items[0].name = 'Nama lain'; },
      (o) => { o.items[0].sel.pc = { w: 195, d: 85, w0: 195, d0: 85, metal: 'brass', metal0: 'brass' }; }
    ];
    for (const fn of bads) {
      const o = order(); fn(o);
      const r = await post(env, payload(o));
      assert.deepEqual([r.status, r.json.error], [400, 'payload'], fn.toString());
    }
    _resetCatalog();   // cache indeks per isolate: katalog baru = deploy baru = isolate baru
    const gone = ENV({ ...KEYS, ASSETS: assets(catalogWith((items) => { items.splice(items.findIndex((p) => p.id === 'cameo'), 1); })) });
    const o = order();
    const r = await post(gone, payload(o));
    assert.deepEqual([r.status, r.json.error, r.json.items], [409, 'item_unavailable', [{ i: 1, reason: 'product', name: o.items[1].name }]]);
    const k = order(); k.items[2].sel.kit.rail = 70;
    assert.equal((await post(gone, payload(k))).json.error, 'item_unavailable');
    assert.equal(countOf(env) + countOf(gone), 0); assert.equal(spy.leads().length, 0);
  } finally { spy.restore(); }
});

test('payload c1 tidak lengkap → 400 payload, tidak disimpan, tanpa Lead', async () => {
  const spy = capiSpy();
  try {
    const env = ENV(KEYS);
    const bads = [(o) => { delete o.expect; }, (o) => { delete o.items[0].sel; }, (o) => { o.ver = 'c9'; }, (o) => { o.expect.items = [1]; }, (o) => { o.items[0].price = 1; }, (o) => { o.items = []; }, (o) => { o.ver = null; }];
    for (const fn of bads) {
      const o = order(); fn(o);
      const r = await post(env, payload(o));
      assert.equal(r.status, 400, fn.toString());
      assert.equal(r.json.error, 'payload');
    }
    assert.equal(countOf(env), 0); assert.equal(spy.leads().length, 0);
  } finally { spy.restore(); }
});

test('keranjang campuran (produk, kit, CUBIX, ukuran, ukuran+logam, penawaran, Customize) → 200 partial, value null, Lead tanpa value; snapshot menandai item yang belum terverifikasi', async () => {
  const spy = capiSpy();
  try {
    const env = ENV(KEYS);
    const o = order([{ id: 'kyrios', v: 0, s: -1, q: 1 }, { id: 'vazratrack', v: 0, s: -1, q: 1, kit: { rail: 50, eu: 1, usb: 1 } },
      { id: 'cbx-1', type: 'cubix', title: 'CUBIX', sub: 'x', cfg: { mods: [{ k: 'ac' }, { k: 'al' }, { k: 'ac' }] }, q: 1 },
      { id: 'kyrios', v: 6, s: -1, q: 1, pc: { w: 210.6, d: 85, w0: 195, d0: 85, metal: 'brass', metal0: 'brass' } },
      { id: 'kyrios', v: 6, s: -1, q: 1, pc: { w: 195, d: 85, w0: 195, d0: 85, metal: 'black', metal0: 'brass' } },
      { id: 'q-1', type: 'quote', code: 'ABCD2345', title: 'Meja', sub: 'Meja', price: 9000000, q: 1 }], { zone: 'jabodetabek', install: true });
    o.items.push({ id: 'cz-1', name: 'Sofa custom', variant: 'x', qty: 1, price: 12000000, custom: { kind: 'sofa' }, sel: { t: 'custom' } });
    o.expect.items.push(12000000); o.expect.subtotal += 12000000; o.expect.total += 12000000; o.subtotal += 12000000; o.total += 12000000;
    const r = await post(env, payload(o));
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(r.json.verify, 'partial'); assert.equal(r.json.value, null);
    const sn = rowOf(env, o.id).data.server.snapshot;
    assert.equal(sn.verified, false);
    assert.deepEqual(sn.items.map((x) => [x.kind, x.status, x.reason]), [['product', 'verified', null], ['kit', 'verified', null], ['cubix', 'verified', null],
      ['product', 'unverified', 'dims'], ['product', 'unverified', 'metal'], ['quote', 'unverified', 'quote'], ['custom', 'unverified', 'custom']]);
    assert.deepEqual(sn.items[4].adds, [{ t: 'metal', w: 195, d: 85, w0: 195, d0: 85, from: 'brass', to: 'black' }]);
    const cd = spy.leads()[0].body.data[0].custom_data;
    assert.equal('value' in cd, false, 'Lead tanpa value bila ada item yang belum bisa dihitung server');
  } finally { spy.restore(); }
});

test('KONKURENSI: 10 kiriman identik bersamaan → 1 × 200 + 9 × 409 mine, 1 baris, 1 Lead; 20 pesanan berbeda bersamaan → semua 200', async () => {
  const spy = capiSpy();
  try {
    const env = ENV(KEYS), o = order();
    const rs = await Promise.all(Array.from({ length: 10 }, () => post(env, payload(o))));
    assert.deepEqual(rs.map((r) => r.status).sort(), [200, 409, 409, 409, 409, 409, 409, 409, 409, 409]);
    assert.ok(rs.filter((r) => r.status === 409).every((r) => r.json.mine === true && r.json.value === o.expect.total && r.json.eid === 'lea-c1uji'));
    assert.equal(countOf(env), 1); assert.equal(spy.leads().length, 1);
    const many = Array.from({ length: 20 }, () => order());
    const rr = await Promise.all(many.map((x) => post(env, payload(x))));
    assert.ok(rr.every((r) => r.status === 200));
    assert.equal(countOf(env), 21);
  } finally { spy.restore(); }
});

test('ID duplikat terpisah dari konflik harga: kiriman ulang sendiri → 409 mine (hasil pertama), pengunjung lain / isi lain → 409 bukan mine; data utuh, satu Lead', async () => {
  const spy = capiSpy();
  try {
    const env = ENV(KEYS), o = order();
    const first = await post(env, payload(o));
    assert.equal(first.status, 200);
    const before = env.DB.raw.prepare('SELECT * FROM funnel_order').all();
    const again = await post(env, payload(o, { eid: 'lea-lain' }));
    assert.deepEqual(again.json, { ok: false, error: 'duplikat', id: o.id, mine: true, ref: REF, verify: 'verified', value: first.json.value, eid: 'lea-c1uji' });
    assert.deepEqual((await post(env, payload(o, { vid: 'VZZZZZZZZZZ' }))).json, { ok: false, error: 'duplikat', id: o.id, mine: false });
    const other = order([{ id: 'cameo', v: 0, s: -1, q: 3 }]); other.id = o.id;   // isi berbeda, ID sama
    assert.deepEqual([(await post(env, payload(other))).json.mine], [false]);
    assert.deepEqual(env.DB.raw.prepare('SELECT * FROM funnel_order').all(), before);
    assert.equal(spy.leads().length, 1);
  } finally { spy.restore(); }
});

test('snapshot tidak berubah saat katalog & indeks diperbarui; pesanan baru mencatat versi katalog baru', async () => {
  const env = ENV({ ADMIN_KEY: 'k' }), o = order();
  assert.equal((await post(env, payload(o))).status, 200);
  const before = env.DB.raw.prepare('SELECT * FROM funnel_order WHERE id = ?').get(o.id);
  const up = priceUp('cameo', null, 0); up['/data/products.json'] = (() => { const c = F.catalogWith((items) => { items.find((p) => p.id === 'cameo').variants[0].price += 70000; }); up['/data/price-index.json'] = () => new Response(c.text); return () => new Response(c.buf); })();
  env.ASSETS = assets(up); _resetCatalog();
  const r = await post(env, payload(order()));
  assert.equal(r.status, 409);
  const o2 = accept(order(), r.json.next); o2.id = F.APP.orderId();
  assert.equal((await post(env, payload(o2))).status, 200);
  assert.deepEqual(env.DB.raw.prepare('SELECT * FROM funnel_order WHERE id = ?').get(o.id), before, 'baris lama identik');
  const s1 = rowOf(env, o.id).data.server.snapshot, s2 = rowOf(env, o2.id).data.server.snapshot;
  assert.equal(s1.catalog.sha256, SHA);
  assert.notEqual(s2.catalog.sha256, SHA);
  assert.equal(s1.items[1].unit + 70000, s2.items[1].unit);
});

test('status dari browser c1 diabaikan; tanpa Purchase', async () => {
  const spy = capiSpy();
  try {
    const env = ENV(KEYS), o = order(null, null, { status: 'paid' });
    assert.equal((await post(env, payload(o))).status, 200);
    assert.equal(rowOf(env, o.id).status, 'pending');
    assert.ok(!spy.calls.some((c) => c.body.data[0].event_name === 'Purchase'));
  } finally { spy.restore(); }
});

/* track.js di vm: fetch → worker yang sama; fbq & dataLayer dicatat. src = isi track.js (bawaan: versi kerja) */
function browser(env, fetchOver, src) {
  const fbq = [], w = {
    XV: { TRACK: {} }, XV_API: ORIGIN + '/api/', console,
    location: { search: '', hash: '#/bayar', host: 'xionco.example', href: ORIGIN + '/v5/#/bayar' },
    document: { referrer: '', cookie: '_fbp=fb.1.1.1', addEventListener() {} },
    localStorage: { m: {}, getItem(k) { return this.m[k] || null; }, setItem(k, v) { this.m[k] = String(v); } },
    URLSearchParams, URL, JSON, Date, Math, Promise, Object, String, RegExp, encodeURIComponent, decodeURIComponent,
    fbq: (...a) => fbq.push(a),
    fetch: fetchOver || (async (url, init) => { const c = ctx(); const res = await worker.fetch(new Request(url, init), env, c); await c.done(); return res; })
  };
  w.window = w; vm.createContext(w);
  vm.runInContext(src || fs.readFileSync(path.join(ROOT, 'v5/js/track.js'), 'utf8'), w);
  return { XT: w.XT, fbq, leads: () => fbq.filter((a) => a[0] === 'track' && a[1] === 'Lead'), dl: () => w.dataLayer.filter((x) => x.event === 'xc_Lead') };
}

test('Pixel & CAPI: Lead hanya setelah server sukses, event_id sama, value dari server, sekali saja (409 harga & kiriman ulang tidak menggandakan)', async () => {
  const spy = capiSpy();
  try {
    const env = ENV({ ...KEYS, ASSETS: assets(priceUp('kyrios', 'Faux-BLACK', 50000)) });
    const B = browser(env), o = order();
    const eid = B.XT.eid('Lead');
    const r1 = await B.XT.order(o, eid);
    assert.equal(r1.error, 'price_changed');
    assert.equal(B.leads().length, 0, 'XT.order tidak menembak Pixel'); assert.equal(spy.leads().length, 0);
    const o2 = accept(o, r1.next);
    const r2 = await B.XT.order(o2, eid);
    assert.equal(r2.ok, true);
    assert.equal(B.XT.lead(o2, r2), true);
    assert.equal(B.XT.lead(o2, r2), false, 'lead() kedua untuk pesanan yang sama diabaikan');
    assert.equal(B.leads().length, 1); assert.equal(spy.leads().length, 1);
    const px = B.leads()[0], capi = spy.leads()[0].body.data[0];
    assert.equal(px[3].eventID, capi.event_id);
    assert.equal(px[2].value, r2.value); assert.equal(capi.custom_data.value, r2.value);
    const r3 = await B.XT.order(o2, B.XT.eid('Lead'));
    assert.equal(r3.mine, true); assert.equal(r3.eid, eid);
    assert.equal(B.XT.lead(o2, r3), false);
    assert.equal(spy.leads().length, 1); assert.equal(B.leads().length, 1);
  } finally { spy.restore(); }
});

test('Pixel: 503 verify_unavailable & jaringan gagal → tanpa Lead; pesanan partial → Lead tanpa value', async () => {
  const env = ENV({ ASSETS: assets({ '/data/price-index.json': resp('x', 404) }) });
  const B = browser(env), o = order();
  const r0 = await B.XT.order(o, 'lea-503');
  assert.deepEqual([r0.ok, r0.error, r0.reason], [false, 'verify_unavailable', 'index_missing']);
  assert.equal(B.leads().length, 0);
  const env2 = ENV(), B2 = browser(env2);
  const p = order([{ id: 'kyrios', v: 6, s: -1, q: 1, pc: { w: 210.6, d: 85, w0: 195, d0: 85, metal: 'brass', metal0: 'brass' } }], { zone: 'jatim' });
  const r = await B2.XT.order(p, 'lea-partial1');
  assert.equal(r.verify, 'partial');
  B2.XT.lead(p, r);
  assert.equal('value' in B2.leads()[0][2], false);
  const off = browser(env2, async () => { throw new Error('offline'); });
  const r2 = await off.XT.order(order(), 'lea-off');
  assert.deepEqual([r2.ok, r2.eid], [false, 'lea-off']);
  assert.equal(off.leads().length, 0);
});

/* BROWSER LAMA — track.js dari main (a5a3a4f1, sebelum Tahap C) apa adanya */
let OLD_TRACK = null;
try { OLD_TRACK = execFileSync('git', ['show', 'a5a3a4f1:v5/js/track.js'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { OLD_TRACK = null; }

test('browser lama (track.js main): payload Tahap B diterima lewat jalur legacy yang ditandai — tidak verified, versi katalog tercatat; tetap diterima walau indeks tidak tersedia', { skip: !OLD_TRACK && 'git tidak tersedia' }, async () => {
  const spy = capiSpy();
  try {
    const env = ENV(KEYS), B = browser(env, null, OLD_TRACK);
    const o = F.orderOf([{ id: 'kyrios', v: 6, s: -1, q: 1 }], { zone: 'jatim' });
    assert.equal(typeof B.XT.lead, 'undefined', 'benar versi lama');
    const r = await B.XT.order(o);
    assert.deepEqual(r, { ok: true, id: o.id, ref: B.XT.src().ref }, 'respons legacy tidak berubah');
    const x = rowOf(env, o.id);
    assert.deepEqual([x.data.v, x.data.server.path, x.data.server.verified, x.data.server.catalog], [2, 'legacy', false, { sha256: SHA }]);
    assert.equal(x.data.server.shadow.status, 'match'); assert.equal(x.data.server.shadow.catalog, SHA);
    assert.equal(B.leads().length, 1, 'Pixel lama menembak sendiri sebelum server (perilaku lama)');
    // indeks tidak tersedia: browser lama TIDAK ditolak (tidak membaca respons → menolak = pesanan hilang)
    _resetCatalog();
    const env2 = ENV({ ...KEYS, ASSETS: assets({ '/data/price-index.json': resp('x', 404) }) }), B2 = browser(env2, null, OLD_TRACK);
    const o2 = F.orderOf([{ id: 'cameo', v: 0, s: -1, q: 1 }], { zone: 'jatim' });
    assert.equal((await B2.XT.order(o2)).ok, true);
    assert.deepEqual(rowOf(env2, o2.id).data.server.catalog, { sha256: null, error: 'index_missing' });
  } finally { spy.restore(); }
});
