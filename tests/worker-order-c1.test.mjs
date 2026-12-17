/* Integration — Tahap C: POST /api/order payload ver 'c1' lewat worker/index.js, dan track.js asli (XT.order / XT.lead) di vm
   terhadap worker yang sama: verifikasi sebelum simpan, 409 price_changed → setujui → 200, 409 duplikat (mine), browser lama,
   deduplikasi Pixel & CAPI Lead. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import worker from '../worker/index.js';
import { _resetCatalog } from '../worker/funnel.js';
import { d1, assets, ctx, capiSpy, rowOf, countOf, productsWith, ROOT, ORIGIN } from './helpers/worker-env.mjs';

const require = createRequire(import.meta.url);
const F = require('./helpers/order-fixtures.js');
const REF = 'W-ABC123', VID = 'VABCDEFGH12';
const KEYS = { META_PIXEL_ID: '123', META_CAPI_TOKEN: 'tok' };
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
  x.items.forEach((it, i) => { it.price = next.items[i]; });
  Object.assign(x, { subtotal: next.subtotal, discount: next.discount, shipping: next.shipping, install: next.install, total: next.total });
  x.expect = F.APP.orderExpect(x);
  return x;
}
const priceUp = (id, key, add) => productsWith((items) => { const p = items.find((x) => x.id === id); (key ? p.variants.find((v) => v.key === key) : p).price += add; });

test.beforeEach(() => _resetCatalog());

test('c1 lengkap & harga sama → 200 { ok, id, ref, verify: verified, value = total server, eid }; tersimpan v3 + verify; Lead CAPI value server', async () => {
  const spy = capiSpy();
  try {
    const env = ENV(KEYS), o = order();
    const r = await post(env, payload(o));
    assert.equal(r.status, 200);
    assert.deepEqual(r.json, { ok: true, id: o.id, ref: REF, verify: 'verified', value: o.expect.total, eid: 'lea-c1uji' });
    const x = rowOf(env, o.id);
    assert.equal(x.status, 'pending'); assert.equal(x.total, o.expect.total);
    assert.equal(x.data.v, 3); assert.deepEqual(x.data.client, o);
    assert.equal(x.data.server.verify.status, 'verified');
    assert.deepEqual(x.data.server.verify.calc, { subtotal: o.expect.subtotal, discount: o.expect.discount, shipping: o.expect.shipping, install: o.expect.install, total: o.expect.total });
    assert.equal(spy.leads().length, 1);
    const ev = spy.leads()[0].body.data[0];
    assert.equal(ev.event_id, 'lea-c1uji');
    assert.deepEqual(ev.custom_data, { currency: 'IDR', value: o.expect.total, content_ids: o.items.map((i) => i.id), content_type: 'product' });
  } finally { spy.restore(); }
});

test('harga berubah di katalog publish → 409 price_changed + rincian terbaru, tidak disimpan, tanpa Lead; disetujui → 200 dengan harga baru', async () => {
  const spy = capiSpy();
  try {
    const env = ENV({ ...KEYS, ASSETS: assets({ '/data/products.json': priceUp('kyrios', 'Faux-BLACK', 150000) }) }), o = order();
    const r = await post(env, payload(o));
    assert.equal(r.status, 409);
    assert.equal(r.json.error, 'price_changed');
    assert.equal(r.json.id, o.id);
    assert.deepEqual(r.json.changes[0], { field: 'item', i: 0, from: 4668000, to: 4818000 });
    assert.equal(r.json.next.items[0], 4818000);
    assert.equal(r.json.items[0].status, 'verified');
    assert.equal(countOf(env), 0, 'tidak disimpan');
    assert.equal(spy.leads().length, 0, 'tanpa Lead');
    // tidak dikirim ulang otomatis: kiriman yang sama tetap 409 sampai pembeli menyetujui
    assert.equal((await post(env, payload(o))).status, 409);
    const ok = await post(env, payload(accept(o, r.json.next)));
    assert.equal(ok.status, 200);
    assert.equal(ok.json.value, r.json.next.total);
    assert.equal(rowOf(env, o.id).total, r.json.next.total);
    assert.equal(spy.leads().length, 1);
    assert.equal(spy.leads()[0].body.data[0].custom_data.value, r.json.next.total);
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
      assert.ok(r.json.detail.length);
    }
    assert.equal(countOf(env), 0); assert.equal(spy.leads().length, 0);
  } finally { spy.restore(); }
});

test('keranjang campuran (produk, kit, CUBIX, ukuran, ukuran+logam, penawaran, Customize) → 200 partial, value null, Lead tanpa value', async () => {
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
    const v = rowOf(env, o.id).data.server.verify;
    assert.equal(v.calc, null);
    assert.deepEqual(v.unverified.map((x) => x.reason), ['dims', 'metal', 'quote', 'custom']);
    assert.deepEqual(v.items.map((x) => x.status), ['verified', 'verified', 'verified', 'unverified', 'unverified', 'unverified', 'unverified']);
    const cd = spy.leads()[0].body.data[0].custom_data;
    assert.equal('value' in cd, false, 'Lead tanpa value bila ada item yang belum bisa dihitung server');
    assert.equal(cd.currency, 'IDR');
  } finally { spy.restore(); }
});

test('ID duplikat terpisah dari konflik harga: kiriman ulang sendiri → 409 mine (hasil pertama), pengunjung lain → 409 bukan mine; data utuh, satu Lead', async () => {
  const spy = capiSpy();
  try {
    const env = ENV(KEYS), o = order();
    const first = await post(env, payload(o));
    assert.equal(first.status, 200);
    const before = env.DB.raw.prepare('SELECT * FROM funnel_order').all();
    const again = await post(env, payload(o, { eid: 'lea-lain' }));
    assert.equal(again.status, 409);
    assert.deepEqual(again.json, { ok: false, error: 'duplikat', id: o.id, mine: true, ref: REF, verify: 'verified', value: first.json.value, eid: 'lea-c1uji' });
    const other = await post(env, payload(o, { vid: 'VZZZZZZZZZZ' }));
    assert.deepEqual(other.json, { ok: false, error: 'duplikat', id: o.id, mine: false });
    const changed = await post(env, payload(Object.assign({}, o, { items: o.items.slice(0, 1), expect: Object.assign({}, o.expect, { items: o.expect.items.slice(0, 1) }) })));
    assert.equal(changed.status, 409);
    assert.deepEqual(env.DB.raw.prepare('SELECT * FROM funnel_order').all(), before);
    assert.equal(spy.leads().length, 1);
  } finally { spy.restore(); }
});

test('browser lama (tanpa ver/sel/expect) → jalur Tahap B tidak berubah: 200 { ok, id, ref }, v2 + shadow, Lead nilai browser', async () => {
  const spy = capiSpy();
  try {
    const env = ENV(KEYS), o = F.orderOf([{ id: 'kyrios', v: 6, s: -1, q: 1 }], { zone: 'jatim' });
    assert.equal(o.ver, undefined); assert.equal(o.items[0].sel, undefined);
    const r = await post(env, payload(o));
    assert.deepEqual(r.json, { ok: true, id: o.id, ref: REF });
    const x = rowOf(env, o.id);
    assert.equal(x.data.v, 2); assert.equal(x.data.server.shadow.status, 'match');
    assert.equal(spy.leads()[0].body.data[0].custom_data.value, o.total);
  } finally { spy.restore(); }
});

test('status dari browser c1 diabaikan; katalog tak terbaca → tetap tersimpan (partial, value null); tanpa Purchase', async () => {
  const spy = capiSpy();
  try {
    const env = ENV({ ...KEYS, ASSETS: assets({ '/data/products.json': () => new Response('x', { status: 500 }) }) }), o = order(null, null, { status: 'paid' });
    const r = await post(env, payload(o));
    assert.equal(r.status, 200);
    assert.deepEqual([r.json.verify, r.json.value], ['partial', null]);
    const x = rowOf(env, o.id);
    assert.equal(x.status, 'pending');
    assert.ok(x.data.server.verify.unverified.every((u) => u.reason === 'catalog'));
    assert.ok(!spy.calls.some((c) => c.body.data[0].event_name === 'Purchase'));
  } finally { spy.restore(); }
});

/* track.js asli di vm: fetch → worker yang sama; fbq & dataLayer dicatat */
function browser(env, fetchOver) {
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
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'v5/js/track.js'), 'utf8'), w);
  return { XT: w.XT, fbq, leads: () => fbq.filter((a) => a[0] === 'track' && a[1] === 'Lead'), dl: () => w.dataLayer.filter((x) => x.event === 'xc_Lead') };
}

test('Pixel & CAPI: Lead hanya setelah server sukses, event_id sama, value dari server, sekali saja (409 harga & kiriman ulang tidak menggandakan)', async () => {
  const spy = capiSpy();
  try {
    const env = ENV({ ...KEYS, ASSETS: assets({ '/data/products.json': priceUp('cameo', null, 0) }) });
    const B = browser(env), o = order();
    const eid = B.XT.eid('Lead');
    assert.match(eid, /^lea-/);
    // harga berubah: tidak ada Lead di mana pun
    env.ASSETS = assets({ '/data/products.json': priceUp('kyrios', 'Faux-BLACK', 50000) }); _resetCatalog();
    const r1 = await B.XT.order(o, eid);
    assert.equal(r1.error, 'price_changed');
    assert.equal(B.leads().length, 0, 'XT.order tidak menembak Pixel'); assert.equal(spy.leads().length, 0);
    // disetujui → sukses → Pixel Lead lewat XT.lead dengan event_id & value dari server
    const o2 = accept(o, r1.next);
    const r2 = await B.XT.order(o2, eid);
    assert.equal(r2.ok, true);
    assert.equal(B.XT.lead(o2, r2), true);
    assert.equal(B.XT.lead(o2, r2), false, 'lead() kedua untuk pesanan yang sama diabaikan');
    assert.equal(B.leads().length, 1); assert.equal(spy.leads().length, 1);
    const px = B.leads()[0], capi = spy.leads()[0].body.data[0];
    assert.equal(px[3].eventID, capi.event_id);
    assert.equal(px[2].value, r2.value); assert.equal(capi.custom_data.value, r2.value);
    assert.deepEqual(px[2].content_ids, capi.custom_data.content_ids);
    assert.equal(B.dl().length, 1); assert.equal(B.dl()[0].order_id, o2.id);
    // respons pertama hilang → kiriman ulang yang sama → 409 mine dengan eid asli → tidak ada Lead baru
    const r3 = await B.XT.order(o2, B.XT.eid('Lead'));
    assert.equal(r3.mine, true); assert.equal(r3.eid, eid);
    assert.equal(B.XT.lead(o2, r3), false);
    assert.equal(spy.leads().length, 1); assert.equal(B.leads().length, 1);
  } finally { spy.restore(); }
});

test('Pixel untuk pesanan partial: tanpa value; jaringan gagal → { ok: false } tanpa Lead', async () => {
  const env = ENV();
  const B = browser(env);
  const o = order([{ id: 'kyrios', v: 6, s: -1, q: 1, pc: { w: 210.6, d: 85, w0: 195, d0: 85, metal: 'brass', metal0: 'brass' } }], { zone: 'jatim' });
  const r = await B.XT.order(o, 'lea-partial1');
  assert.equal(r.verify, 'partial');
  B.XT.lead(o, r);
  assert.equal('value' in B.leads()[0][2], false);
  const off = browser(env, async () => { throw new Error('offline'); });
  const r2 = await off.XT.order(order(), 'lea-off');
  assert.deepEqual([r2.ok, r2.eid], [false, 'lea-off']);
  assert.equal(off.leads().length, 0);
  assert.equal(countOf(env), 1, 'hanya pesanan partial yang tersimpan');
});
