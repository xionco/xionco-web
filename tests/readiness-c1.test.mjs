/* Tahap C.1 — bukti audit kesiapan production (docs/server-price/tahap-c1-production-readiness.md), diperbarui Tahap D.
   "DITUTUP" = temuan C.1 yang sudah ditutup Tahap D (dulu diterima, sekarang ditolak). "TEMUAN" = masih terbuka (di luar 6 blocker):
   test itu mendokumentasikan perilaku saat ini dan sengaja harus dibalik ketika temuannya ditutup. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import worker from '../worker/index.js';
import { _resetCatalog } from '../worker/funnel.js';
import { d1, assets, ctx, capiSpy, rowOf, countOf, catalogWith, ORIGIN } from './helpers/worker-env.mjs';

const require = createRequire(import.meta.url);
const F = require('./helpers/order-fixtures.js');
const REF = 'W-ABC123', VID = 'VABCDEFGH12', KEYS = { META_PIXEL_ID: '123', META_CAPI_TOKEN: 'tok' };
const ENV = (extra = {}) => ({ DB: d1(), ASSETS: assets(), ...KEYS, ...extra });
async function call(env, p, body, opt = {}) {
  const c = ctx(), headers = { 'content-type': 'application/json', 'user-agent': 'uji', ...(opt.headers || {}) };
  if (opt.origin !== false) headers.origin = ORIGIN;
  const res = await worker.fetch(new Request(ORIGIN + p, { method: opt.method || 'POST', headers, body: body == null ? undefined : JSON.stringify(body) }), env, c);
  await c.done();
  return { status: res.status, json: await res.json() };
}
const payload = (o, extra) => ({ order: o, vid: VID, ref: REF, eid: 'lea-uji1', url: ORIGIN + '/v5/', ...extra });
const c1 = (entries, form) => F.orderC1(entries || [{ id: 'kyrios', v: 6, s: -1, q: 1 }], form || { zone: 'jatim' });
/** ubah harga item i dan sesuaikan semua angka expect agar konsisten (seperti klien hasil rekayasa) */
function setPrice(o, i, price) {
  const d = price - o.items[i].price;
  o.items[i].price = price; o.expect.items[i] = price;
  o.subtotal += d * o.items[i].qty; o.total += d * o.items[i].qty; o.expect.subtotal = o.subtotal; o.expect.total = o.total;
  return o;
}

test.beforeEach(() => _resetCatalog());

test('T1 (BL4, sesuai keputusan): payload lama tetap diterima — DITANDAI legacy, tidak verified; Lead CAPI masih nilai browser (data iklan tidak diubah tanpa persetujuan)', async () => {
  const spy = capiSpy();
  try {
    const env = ENV(), o = F.orderOf([{ id: 'kyrios', v: 6, s: -1, q: 1 }], { zone: 'jatim' });
    o.items[0].price = 1000; o.subtotal = 1000; o.total = 1000;
    const r = await call(env, '/api/order', payload(o));
    assert.equal(r.status, 200);
    assert.equal(rowOf(env, o.id).total, 1000);
    assert.equal(spy.leads()[0].body.data[0].custom_data.value, 1000);
    assert.equal(rowOf(env, o.id).data.server.shadow.status, 'mismatch', 'hanya tercatat sebagai shadow mismatch');
    assert.deepEqual([rowOf(env, o.id).data.server.path, rowOf(env, o.id).data.server.verified], ['legacy', false]);
  } finally { spy.restore(); }
});

test('DITUTUP T2 (BL2): jenis item ditentukan server — produk katalog tidak bisa diklaim Customize / penawaran / ukuran tanpa perubahan untuk harga bebas', async () => {
  const env = ENV();
  const a = setPrice(c1(), 0, 1000); a.items[0].sel = { t: 'custom' };
  const b = setPrice(c1(), 0, 1000); Object.assign(b.items[0].sel, { pc: { w: 195, d: 85, w0: 195, d0: 85, metal: 'brass', metal0: 'brass' } }); b.items[0].adjust = b.items[0].sel.pc;
  const q = setPrice(c1(), 0, 1000); q.items[0].sel = { t: 'quote', code: 'ZZZZ9999' };
  const z = setPrice(c1(), 0, 0); z.items[0].sel = { t: 'custom' };
  const want = [[400, 'payload'], [409, 'price_changed'], [400, 'payload'], [400, 'payload']];
  for (const [i, o] of [a, b, q, z].entries()) {
    const r = await call(env, '/api/order', payload(o));
    assert.deepEqual([r.status, r.json.error], want[i], JSON.stringify(o.items[0].sel));
  }
  assert.equal(countOf(env), 0);
});

test('DITUTUP T3 (BL3): sel.pid & nama terikat ke item — harga produk lain dengan label produk mahal → 400', async () => {
  const env = ENV(), o = c1([{ id: 'kyrios', v: 6, s: -1, q: 1 }]);
  const cheap = F.orderC1([{ id: 'cameo', v: 0, s: -1, q: 1 }], { zone: 'jatim' });
  o.items[0].sel = cheap.items[0].sel; setPrice(o, 0, cheap.items[0].price);
  const r = await call(env, '/api/order', payload(o));
  assert.deepEqual([r.status, r.json.error, r.json.detail], [400, 'payload', ['items[0].sel.pid']]);
  const n = c1(); n.items[0].name = 'CAMEO';
  assert.deepEqual((await call(env, '/api/order', payload(n))).json.detail, ['items[0].name']);
  assert.equal(countOf(env), 0);
});

test('DITUTUP T4 (BL5): katalog gagal dimuat → 503 verify_unavailable, harga browser TIDAK dipakai', async () => {
  const env = ENV({ ASSETS: assets({ '/data/products.json': () => new Response('x', { status: 503 }) }) });
  const o = setPrice(c1(), 0, 1000);
  const r = await call(env, '/api/order', payload(o));
  assert.deepEqual([r.status, r.json.error, r.json.reason, countOf(env)], [503, 'verify_unavailable', 'catalog_unavailable', 0]);
});

test('TEMUAN T5: wilayah ongkir dipilih browser, tidak dicocokkan dengan kota', async () => {
  const env = ENV(), o = c1(null, { zone: 'jabodetabek' }); o.address.city = 'Jayapura';
  const r = await call(env, '/api/order', payload(o));
  assert.equal(r.status, 200); assert.equal(r.json.verify, 'verified');
});

test('TEMUAN T6: /api/t menerima Purchase & Lead dari klien mana pun (tanpa Origin) dan meneruskan value browser ke CAPI', async () => {
  const spy = capiSpy();
  try {
    const env = ENV();
    for (const ev of ['Purchase', 'Lead']) {
      const r = await call(env, '/api/t', { vid: VID, ref: REF, ev, eid: 'pur-palsu', d: { value: 987654321, ids: ['kyrios'] } }, { origin: false });
      assert.equal(r.status, 200, ev);
    }
    const names = spy.calls.map((c) => [c.body.data[0].event_name, c.body.data[0].custom_data.value]);
    assert.deepEqual(names, [['Purchase', 987654321], ['Lead', 987654321]]);
    // Origin lain ditolak — satu-satunya pagar, dan hanya bila header Origin dikirim
    assert.equal((await call(env, '/api/t', { vid: VID, ref: REF, ev: 'Purchase', eid: 'x' }, { headers: { origin: 'https://lain.example' }, origin: false })).status, 403);
  } finally { spy.restore(); }
});

test('race: dua kiriman identik bersamaan → tepat satu 200 dan satu 409 mine, satu baris, satu Lead', async () => {
  const spy = capiSpy();
  try {
    const env = ENV(), o = c1();
    const rs = await Promise.all([call(env, '/api/order', payload(o)), call(env, '/api/order', payload(o))]);
    assert.deepEqual(rs.map((r) => r.status).sort(), [200, 409]);
    assert.equal(rs.find((r) => r.status === 409).json.mine, true);
    assert.equal(countOf(env), 1); assert.equal(spy.leads().length, 1);
    // ID sama, isi berbeda (dua tab) → bukan mine, data pertama utuh
    const other = JSON.parse(JSON.stringify(o)); other.items[0].qty = 2; other.expect.items = [other.items[0].price];
    const r3 = await call(env, '/api/order', payload(Object.assign(other, { subtotal: o.subtotal * 2, total: o.subtotal * 2 + o.shipping, expect: Object.assign(other.expect, { subtotal: o.subtotal * 2, total: o.subtotal * 2 + o.shipping }) })));
    assert.deepEqual([r3.status, r3.json.error, r3.json.mine], [409, 'duplikat', false]);
  } finally { spy.restore(); }
});

test('500: D1 gagal saat menyimpan → { ok:false, error:"server" } 500, tanpa Lead; browser mengulang dengan ID sama', async () => {
  const spy = capiSpy();
  try {
    const env = ENV(), real = env.DB.prepare;
    env.DB.prepare = (sql) => (/INSERT INTO funnel_order/.test(sql) ? { bind: () => ({ first: async () => { throw new Error('D1_ERROR'); } }) } : real(sql));
    const o = c1();
    const r = await call(env, '/api/order', payload(o));
    assert.deepEqual([r.status, r.json], [500, { ok: false, error: 'server' }]);
    assert.equal(spy.leads().length, 0);
    env.DB.prepare = real;
    assert.equal((await call(env, '/api/order', payload(o))).status, 200);
  } finally { spy.restore(); }
});

test('DITUTUP T10 (BL6): snapshot lengkap + versi katalog (sha256); pesanan lama tidak berubah saat katalog & indeks diperbarui', async () => {
  const env = ENV({ ADMIN_KEY: 'k' }), o = c1();
  assert.equal((await call(env, '/api/order', payload(o))).status, 200);
  const before = env.DB.raw.prepare('SELECT * FROM funnel_order WHERE id = ?').get(o.id);
  env.ASSETS = assets(catalogWith((items) => { items.find((p) => p.id === 'kyrios').variants.forEach((v) => { v.price += 500000; }); })); _resetCatalog();
  const r2 = await call(env, '/api/order', payload(c1()));
  assert.equal(r2.status, 409, 'pesanan baru memakai harga baru');
  assert.deepEqual(env.DB.raw.prepare('SELECT * FROM funnel_order WHERE id = ?').get(o.id), before);
  const ref = await call(env, '/api/ref/' + REF, null, { method: 'GET', headers: { 'x-admin-key': 'k' } });
  assert.equal(ref.json.orders[0].total, o.total);
  const snap = rowOf(env, o.id).data.server.snapshot;
  assert.deepEqual(Object.keys(snap).sort(), ['accepted', 'at', 'calc', 'catalog', 'discount', 'install', 'items', 'master', 'promo', 'shipping', 'subtotal', 'total', 'v', 'verified']);
  assert.match(snap.catalog.sha256, /^[0-9a-f]{64}$/);
  assert.deepEqual(Object.keys(snap.items[0]).sort(), ['adds', 'base', 'i', 'kind', 'label', 'line', 'name', 'pid', 'qty', 'reason', 'sl', 'src', 'status', 'unit', 'vk']);
});
