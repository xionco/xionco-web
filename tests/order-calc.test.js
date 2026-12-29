/* Parity — shared/order-calc.js (XOC) vs fungsi harga ASLI v5/js/app.js (cur, kitCur, pcPrice, cbxPrice, line, coCalc)
   yang dijalankan dari sumbernya (tests/helpers/app-pricing-harness.js), di atas katalog nyata data/products.json.
   Jalankan: node --test tests/ */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const XOC = require('../shared/order-calc.js');
const XCR = require('../shared/checkout-rules.js');
const XMP = require('../shared/master-price.js');
const H = require('./helpers/app-pricing-harness.js');
const legacy = require('./fixtures/legacy-pricing.js');

const clone = (o) => JSON.parse(JSON.stringify(o));
const DOC = require('../data/products.json');
const PRICING = require('../data/pricing.json');
const XC = H.customSpec(PRICING);
const matPrice = XC.matPrice;

/* normalize() + EXTRA asli dari shared/db.js (dipotong dari sumbernya) */
const dbNormalize = (() => {
  const src = fs.readFileSync(path.join(H.ROOT, 'shared/db.js'), 'utf8');
  const a = src.indexOf('  var EXTRA = {'), b = src.indexOf('  var DEFAULTS =');
  const ctx = {}; vm.createContext(ctx); vm.runInContext(src.slice(a, b) + '\nthis.normalize = normalize;', ctx);
  return ctx.normalize;
})();
/* jalur browser: fromFile → activeProducts (filter aktif + master) → normCatalog (kode lama) */
function browserCatalog(prices) {
  let l = clone(DOC.items).map(dbNormalize).filter((p) => p.status === 'aktif');
  if (prices) XMP.apply(l, prices);
  const L = legacy(); l = L.poelMerge(l); l.forEach((p) => { if (p && p.id === 'geom' && !p._geom) L.geomVariants(p); });
  const byId = {}; l.forEach((p) => { byId[p.id] = p; });
  return { list: l, byId };
}
const XPAY_OLD = legacy().XPAY;
function pair(prices) {
  const B = browserCatalog(prices), S = XOC.prepare(DOC, prices ? { prices } : {});
  return { B, S, app: H.app(B.byId, { XPAY: XPAY_OLD, XC }), ctx: { byId: S.byId, matPrice, customUnit: (cfg, fb) => fb } };
}
/** satu entri tas: hasil app.js line() vs XOC.line() */
function same(P, e, msg) {
  let a, aThrew = false;
  try { a = P.app.line(clone(e)); } catch (err) { aThrew = true; }
  const b = XOC.line(clone(e), P.ctx);
  if (aThrew) { assert.equal(b, null, 'app.js melempar → XOC menolak (null): ' + msg); return 'throw'; }
  if (a === null) { assert.equal(b, null, msg); return 'null'; }
  assert.ok(b, msg);
  assert.equal(b.key, a.key, 'key ' + msg);
  assert.equal(b.unit, a.c.price, 'harga ' + msg);
  assert.equal(b.q, a.q, 'qty ' + msg);
  assert.equal(b.total, a.total, 'total ' + msg);
  if (!e.pc && !e.type) assert.equal(b.was, a.c.was, 'coret ' + msg);
  return 'ok';
}
const nodesOf = (p) => {
  const out = [];
  if (!(p.variants || []).length) out.push({ v: -1, s: -1 });
  (p.variants || []).forEach((v, vi) => { if (!(v.subs || []).length) out.push({ v: vi, s: -1 }); (v.subs || []).forEach((s, si) => out.push({ v: vi, s: si })); });
  return out;
};
const rnd = (seed) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

test('katalog server (XOC.prepare) identik dengan katalog browser (db.js + activeProducts + normCatalog)', () => {
  const { B, S } = pair();
  assert.equal(S.list.length, 187);
  assert.deepEqual(clone(S.list), clone(B.list));   // clone: objek browser dibuat di realm vm
});

test('setiap produk × varian × sub × qty: harga, coret, key & total identik dengan line() app.js', () => {
  const P = pair(); let n = 0;
  for (const p of P.S.list) for (const s of nodesOf(p)) for (const q of [1, 2, 3]) {
    const e = { id: p.id, v: s.v, s: s.s, q };
    if (p.id === XOC.KIT_ID) e.kit = { rail: 100, eu: 0, usb: 0 };
    same(P, e, `${p.id} ${s.v}/${s.s} ×${q}`); n++;
  }
  assert.ok(n > 4000, 'jumlah kasus ' + n);
  for (const p of P.S.list) assert.deepEqual([XOC.cur(p).price, XOC.cur(p).was], (() => { const c = P.app.cur(P.B.byId[p.id]); return [c.price, c.was]; })(), 'pilihan bawaan ' + p.id);
});

test('produk/varian tidak ada & indeks di luar rentang: hasil identik (null / jatuh ke harga varian/produk)', () => {
  const P = pair();
  for (const e of [{ id: 'tidak-ada', v: 0, s: -1, q: 1 }, { id: 'kyrios', v: 999, s: -1, q: 1 }, { id: 'kyrios', v: 0, s: 999, q: 1 }, { id: 'kyrios', v: -1, s: -1, q: 1 }, { id: 'poel', v: 1, s: 7, q: 2 }])
    same(P, e, JSON.stringify(e));
});

test('kit VAZRA: rel × jumlah soket (termasuk di luar batas & bukan bilangan bulat) identik', () => {
  const P = pair(); let n = 0;
  const vals = [-1, 0, 1, 2, 3, 5, 9, 10, 11, 2.7, '3'];
  for (const rail of [0, 50, 100]) for (const eu of vals) for (const usb of vals) { same(P, { id: 'vazratrack', v: 0, s: -1, q: 2, kit: { rail, eu, usb } }, `kit ${rail}/${eu}/${usb}`); n++; }
  assert.equal(n, 3 * vals.length * vals.length);
  const k = XOC.kitCur(P.S.byId.vazratrack, { rail: 100, eu: 2, usb: 1 });
  assert.equal(k.price, 2460000, 'PW 100 + 2 EU + 1 USB (harga katalog)');
});

test('Sesuaikan ukuran: rasio lebar/dalam × warna logam (faktor Customize asli) identik; ukuran rusak → null', () => {
  const P = pair(); let n = 0;
  const metals = XC.METAL.map((m) => m.id);
  for (const p of P.S.list) {
    const s = nodesOf(p)[0], e0 = { id: p.id, v: s.v, s: s.s, q: 1 };
    if (p.id === XOC.KIT_ID) continue;
    for (const [w0, d0] of [[200, 90], [187.3, 84.6]]) for (const rw of [0.75, 0.9, 1, 1.08, 1.35]) for (const rd of [0.85, 1, 1.2]) for (const m0 of ['brass', 'black']) for (const m of metals) {
      same(P, Object.assign({}, e0, { pc: { w: Math.round(w0 * rw * 10) / 10, d: Math.round(d0 * rd), w0, d0, metal: m, metal0: m0 } }), `${p.id} pc`); n++;
    }
  }
  assert.ok(n > 50000, 'jumlah kasus ' + n);
  for (const pc of [{ w: 'x', d: 85, w0: 200, d0: 85 }, { w: 200, d: 85, w0: 0, d0: 85 }, { w: -200, d: 85, w0: 200, d0: 85 }, { w: 200, d: 85 }])
    assert.equal(same(P, { id: 'kyrios', v: 6, s: -1, q: 1, pc }, JSON.stringify(pc)), 'null');
  assert.equal(XOC.line({ id: 'kyrios', v: 6, s: -1, q: 1, pc: { w: 210.6, d: 85, w0: 195, d0: 85, metal: 'x', metal0: 'x' } }, P.ctx).unit, 5041400, 'contoh laporan: Faux leather ×1,08');
});

test('CUBIX: seluruh kombinasi modul (paket 3 seater, 2 seater, sisa per unit) identik; konfigurasi tidak sah', () => {
  const P = pair(); let n = 0;
  for (let ac = 0; ac <= 4; ac++) for (let al = 0; al <= 3; al++) for (let ot = 0; ot <= 2; ot++) for (let ct = 0; ct <= 1; ct++) for (let st = 0; st <= 1; st++) {
    const mods = [].concat(Array(ac).fill('ac'), Array(al).fill('al'), Array(ot).fill('ot'), Array(ct).fill('ct'), Array(st).fill('st')).map((k, i) => ({ uid: 'm' + i, k }));
    for (const q of [1, 2]) { same(P, { id: 'cbx-t' + n, type: 'cubix', cfg: { wood: 'Terang', mods }, q }, `cubix ${ac}${al}${ot}${ct}${st}`); n++; }
    const a = P.app.cbxPrice({ mods }), b = XOC.cbxPrice({ mods }, P.S.byId);
    assert.equal(b.total, a.total); assert.equal(b.save, a.save); assert.deepEqual(b.n, clone(a.n));
  }
  assert.equal(XOC.cbxPrice({ mods: [{ k: 'ac' }, { k: 'ac' }, { k: 'al' }] }, P.S.byId).total, 3670800, 'paket 3 seater = price1 #35');
  // tidak sah: modul tak dikenal / kunci prototipe → diabaikan (sama); mods bukan array → app.js melempar, XOC menolak
  for (const cfg of [{ mods: [{ k: 'zz' }] }, { mods: [{ k: 'constructor' }, { k: 'ac' }] }, { mods: [] }, {}, { mods: 'rusak' }, { mods: [null, { k: 'ac' }] }])
    same(P, { id: 'cbx-x', type: 'cubix', cfg, q: 1 }, JSON.stringify(cfg));
});

test('warna bantal CUBIX (pil) & entri penawaran / custom: key dan harga identik; penawaran & custom ditandai untrusted', () => {
  const P = pair();
  const fab = P.S.list.filter((p) => /^cubix/.test(p.id) && (p.variants || []).some((v) => (v.subs || []).length));
  for (const p of fab) for (const pil of [-1, 0, 1, 2]) same(P, { id: p.id, v: 0, s: 0, q: 1, pil }, p.id + ' pil ' + pil);
  const q = { id: 'q-ABCD', type: 'quote', code: 'ABCD2345', price: 1234000, q: 2 };
  assert.equal(same(P, q, 'quote'), 'ok'); assert.equal(XOC.line(q, P.ctx).untrusted, 'quote');
  const c = { id: 'c-1', type: 'custom', cfg: null, price: 5000000, q: 1 };
  assert.equal(same(P, c, 'custom'), 'ok'); assert.equal(XOC.line(c, P.ctx).untrusted, 'custom');
});

test('total checkout (subtotal, promo, ongkir, pasang): 600 keranjang acak × promo × zona × pasang identik dengan coCalc()', () => {
  const P = pair(), r = rnd(42), ids = P.S.list.map((p) => p.id);
  const promos = ['', 'XIONCO10', 'welcome500', 'SALAH'], zones = XCR.zones.map((z) => z.id).concat(['', 'tidak-ada']);
  let n = 0;
  for (let i = 0; i < 600; i++) {
    const items = [];
    for (let j = 0, m = 1 + Math.floor(r() * 5); j < m; j++) {
      const p = P.S.byId[ids[Math.floor(r() * ids.length)]], nd = nodesOf(p), s = nd[Math.floor(r() * nd.length)];
      const e = { id: p.id, v: s.v, s: s.s, q: 1 + Math.floor(r() * 4) };
      if (p.id === XOC.KIT_ID) e.kit = { rail: [0, 50, 100][Math.floor(r() * 3)], eu: Math.floor(r() * 4), usb: Math.floor(r() * 4) };
      if (r() < 0.1) e.pc = { w: 210, d: 90, w0: 200, d0: 85, metal: 'black', metal0: 'brass' };
      items.push(e);
    }
    if (r() < 0.2) items.push({ id: 'cbx-' + i, type: 'cubix', cfg: { mods: [{ k: 'ac' }, { k: 'al' }, { k: 'ac' }, { k: 'ot' }] }, q: 1 });
    if (r() < 0.1) items.push({ id: 'q-' + i, type: 'quote', code: 'X', price: 900000, q: 1 });
    const form = { promo: promos[i % promos.length], zone: zones[Math.floor(r() * zones.length)], install: r() < 0.5 };
    const a = P.app.calc(clone(items), form);
    const lines = items.map((e) => XOC.line(clone(e), P.ctx)).filter(Boolean), b = XOC.totals(lines, form, XCR);
    assert.equal(lines.length, a.lines.length);
    for (const k of ['sub', 'ship', 'inst', 'disc', 'total']) assert.equal(b[k], a[k], `${k} keranjang ${i}`);
    assert.deepEqual(clone(b.promo), clone(a.promo)); assert.deepEqual(clone(b.zone), clone(a.zone));
    n++;
  }
  assert.equal(n, 600);
});

test('dengan harga master (price1 ×1,1): seluruh baris tetap identik dengan browser; EORDE ikut, Elite = dasar + tambahan', () => {
  const snap = require('../docs/master-price/data/master-price1-2026-12-17.json').price1, prices = {};
  Object.keys(snap).forEach((k) => { prices[k] = Math.round(snap[k] * 1.1); });
  const P = pair(prices);
  assert.deepEqual(clone(P.S.list), clone(P.B.list));
  for (const p of P.S.list) for (const s of nodesOf(p)) same(P, Object.assign({ id: p.id, v: s.v, s: s.s, q: 1 }, p.id === XOC.KIT_ID ? { kit: { rail: 50, eu: 1, usb: 1 } } : {}), 'master ' + p.id);
  const ky = P.S.byId.kyrios, fx = ky.variants.findIndex((v) => v.key === 'EliteFX-EL01'), faux = ky.variants.findIndex((v) => v.key === 'Faux-BLACK');
  assert.equal(XOC.line({ id: 'kyrios', v: fx, s: -1, q: 1 }, P.ctx).unit, XOC.line({ id: 'kyrios', v: faux, s: -1, q: 1 }, P.ctx).unit + 325000);
  const eo = P.S.byId.eorde, e0 = XOC.prepare(DOC).byId.eorde;
  eo.variants.filter((v) => !v.auto).forEach((v, i) => assert.equal(v.price, Math.round(e0.variants.filter((x) => !x.auto)[i].price * 1.1), 'EORDE mengikuti price1: ' + v.key));
});

test('findSel: kunci varian + label sub → indeks yang sama, untuk setiap simpul katalog; kunci salah → null', () => {
  const { list } = XOC.prepare(DOC); let n = 0;
  for (const p of list) {
    for (const s of nodesOf(p)) {
      const v = (p.variants || [])[s.v], sb = v && (v.subs || [])[s.s];
      assert.deepEqual(XOC.findSel(p, { vk: v ? v.key : null, sl: sb ? sb.label : null }), s, p.id); n++;
    }
    if ((p.variants || []).length) assert.equal(XOC.findSel(p, { vk: '__tidak_ada__' }), null);
  }
  assert.ok(n > 1500);
  assert.deepEqual(XOC.findSel(XOC.prepare(DOC).byId.poel, { vk: 'no-headboard', sl: '120cm' }), { v: 1, s: 1 });
  assert.equal(XOC.findSel(XOC.prepare(DOC).byId.poel, { vk: 'no-headboard' }), null, 'varian bersub wajib menyebut sub');
});

test('definisi CUBIX (produk sumber modul & paket) identik dengan app.js', () => {
  const P = pair();
  assert.deepEqual(Object.keys(XOC.CBX_MOD), Object.keys(P.app.CBX));
  Object.keys(XOC.CBX_MOD).forEach((k) => assert.equal(XOC.CBX_MOD[k].pid, P.app.CBX[k].pid, k));
  assert.deepEqual(clone(XOC.CBX_PACK), clone(P.app.CBX_PACK));
});

test('katalog tidak sah ditolak (bukan dokumen produk / bukan daftar)', () => {
  for (const bad of [null, {}, { app: 'XIONCO', kind: 'pricing', items: [] }, 'x', 5]) assert.throws(() => XOC.prepare(bad), /katalog tidak sah/);
  assert.equal(XOC.prepare([]).list.length, 0);
});
