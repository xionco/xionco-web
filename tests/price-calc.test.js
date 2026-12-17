/* Test — shared/price-calc.js (XPC) + komponen di katalog nyata.  Jalankan: node --test tests/ */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const XPC = require('../shared/price-calc.js');
const XMP = require('../shared/master-price.js');
const { curate } = require('../tools/curate');
const { readCatalogJs } = require('../tools/hig-map');
const { OPTIONS } = require('../tools/price-options');

const ROOT = path.resolve(__dirname, '..');
const clone = (o) => JSON.parse(JSON.stringify(o));
const M = require('../docs/master-price/data/master-price1-2026-12-16.json').price1;
const DBI = () => clone(require('../data/products.json').items);
const CJS = () => readCatalogJs(path.join(ROOT, 'v5/js/catalog.js')).products;

function walk(list, fn) {
  list.forEach((p) => { fn(p, p, null); (p.variants || []).forEach((v) => { fn(v, p, v); (v.subs || []).forEach((s) => fn(s, p, v)); }); });
}
const prices = (list) => { const o = []; walk(list, (n) => o.push([n.price, n.was])); return JSON.stringify(o); };

/* ------------------------------------------------------------------ unit: aturan kalkulasi */
const P = () => ({
  id: 'sofa', price: 4000000, was: 8000000, variant: 0, variants: [
    { key: 'Fabric-A', label: 'A', group: 'Fabric', price: 4000000, was: 8000000, higprodukID: 1, subs: [] },
    { key: 'Faux-B', label: 'B', group: 'Faux leather', price: 4500000, was: 9000000, higprodukID: 1, priceAdd: [{ k: 'material.fauxleather', add: 500000 }], subs: [] },
    { key: 'Rev', label: 'Rev', price: 3000000, higprodukID: 2, priceLock: true, subs: [] },
    { key: 'Elite-EC01', label: 'EC01', auto: 'elite', price: 4250000, was: 8250000, priceFrom: ['Fabric-A'], priceAdd: [{ k: 'elite.fb.3', add: 250000 }], subs: [] },
    { key: 'EliteFX-EL01', label: 'EL01', auto: 'elite', price: 4825000, priceFrom: ['Faux-B'], priceAdd: [{ k: 'elite.fx.3', add: 325000 }], subs: [] },
    { key: 'Std-Foto', label: 'Seperti foto', auto: 'std', price: 4000000, priceFrom: ['Fabric-A'], subs: [] },
  ] });

test('Final = price1 + priceAdd; turunan = Final dasar + priceAdd; terkunci statis; harga coret tetap', () => {
  const p = P(), st = XPC.applyProduct(p, { 1: 5000000, 2: 1000 });
  assert.deepEqual(p.variants.map((v) => v.price), [5000000, 5500000, 3000000, 5250000, 5825000, 5000000]);
  assert.deepEqual(p.variants.map((v) => v.was), [8000000, 9000000, undefined, 8250000, undefined, undefined]);
  assert.equal(p.price, 5000000, 'listing ikut varian bawaan');
  assert.equal(st.locked, 1); assert.equal(st.derived, 3); assert.equal(st.errors.length, 0);
});

test('API gagal / price1 tidak sah → price cadangan, tanpa menambah priceAdd lagi (tidak double counting)', () => {
  for (const m of [null, {}, { 1: 0 }, { 1: -1 }, { 1: 'x' }, { 1: 1.5e12 }]) {
    const p = P(), before = JSON.stringify(p);
    XPC.applyProduct(p, m);
    assert.equal(JSON.stringify(p), before, JSON.stringify(m));
  }
});

test('priceLock: true tidak pernah ditimpa, juga tidak dimuat ke /api/master-price', () => {
  const p = P();
  assert.deepEqual(XPC.uses(p).map((u) => u.id), [1, 1]);   // Fabric-A & Faux-B; Rev terkunci, turunan & produk bervarian tidak
  assert.deepEqual(XMP.collectIds([p]), [1]);
});

test('referensi & komponen tidak sah → ditolak check() dan harga tetap statis (tidak pernah 0)', () => {
  const cases = [
    ['priceFrom tidak ada', (p) => { p.variants[3].priceFrom = ['Tidak-ada']; }],
    ['priceFrom ambigu (kunci ganda)', (p) => { p.variants.push(Object.assign({}, p.variants[0])); }],
    ['priceFrom ke diri sendiri', (p) => { p.variants[3].priceFrom = ['Elite-EC01']; }],
    ['priceFrom berputar', (p) => { p.variants[3].priceFrom = ['Std-Foto']; p.variants[5].priceFrom = ['Elite-EC01']; }],
    ['priceAdd ganda', (p) => { p.variants[1].priceAdd = [{ k: 'a', add: 250000 }, { k: 'a', add: 250000 }]; }],
    ['priceAdd negatif', (p) => { p.variants[1].priceAdd = [{ k: 'a', add: -500000 }]; }],
    ['priceAdd desimal', (p) => { p.variants[1].priceAdd = [{ k: 'a', add: 0.5 }]; }],
    ['priceAdd kunci buruk', (p) => { p.variants[1].priceAdd = [{ k: '__proto__', add: 500000 }]; }],
    ['priceAdd bukan daftar', (p) => { p.variants[1].priceAdd = 500000; }],
    ['price ≠ dasar + priceAdd', (p) => { p.variants[3].priceAdd = [{ k: 'elite.fb.3', add: 999 }]; }],
    ['priceLock bukan true', (p) => { p.variants[2].priceLock = 'ya'; }],
  ];
  for (const [name, mut] of cases) {
    const p = P(); mut(p);
    assert.ok(XPC.check(p).length > 0, name + ': check() harus menolak');
    const st = XPC.applyProduct(p, { 1: 5000000, 2: 1000 });
    p.variants.forEach((v) => assert.ok(v.price > 0, name + ': tidak boleh 0'));
    if (!/priceLock|ambigu/.test(name)) assert.ok(st.errors.length > 0 || name === 'priceFrom berputar' || name === 'priceFrom ke diri sendiri', name);
  }
  // varian rusak tidak ikut berubah; Faux-B dengan priceAdd rusak tetap statis
  const p = P(); p.variants[1].priceAdd = [{ k: 'a', add: -1 }];
  XPC.applyProduct(p, { 1: 5000000 });
  assert.equal(p.variants[1].price, 4500000);
});

test('produk tanpa varian asli: harga produk = dasar (priceFrom: []), listing tetap konsisten', () => {
  const p = { id: 'x', price: 1000000, higprodukID: 9, variant: 0, variants: [
    { key: 'Std-Foto', auto: 'std', price: 1000000, priceFrom: [], subs: [] },
    { key: 'Elite-EC01', auto: 'elite', price: 1250000, priceFrom: [], priceAdd: [{ k: 'elite.fb.3', add: 250000 }], subs: [] }] };
  assert.deepEqual(XPC.uses(p).map((u) => u.id), [9]);
  XPC.applyProduct(p, { 9: 1100000 });
  assert.deepEqual([p.price, p.variants[0].price, p.variants[1].price], [1100000, 1100000, 1350000]);
  const q = clone(p); q.priceLock = true; q.price = 1000000; q.variants[0].price = 1000000; q.variants[1].price = 1250000;
  XPC.applyProduct(q, { 9: 1100000 });
  assert.deepEqual([q.price, q.variants[0].price, q.variants[1].price], [1000000, 1000000, 1250000], 'dasar terkunci → turunan tetap');
});

test('anomali > 50% tetap memakai harga cadangan (pengaman lama dipertahankan)', () => {
  const p = P(), st = XPC.applyProduct(p, { 1: 100 });
  assert.equal(p.variants[0].price, 4000000);
  assert.equal(st.kept.length, 2);
});

/* ------------------------------------------------------------------ regression: katalog nyata */
for (const [name, get] of [['data/products.json', DBI], ['v5/js/catalog.js', CJS]]) {
  test(name + ': check() tanpa kesalahan', () => {
    const errs = []; get().forEach((p) => XPC.check(p).forEach((e) => errs.push(e)));
    assert.deepEqual(errs, []);
  });

  test(name + ': harga pelanggan identik dengan price1 snapshot & saat API gagal (0 berubah, 0 nol)', () => {
    for (const m of [M, null]) {
      const L = get(), before = prices(L);
      const st = XMP.apply(L, m);
      assert.equal(prices(L), before);
      assert.equal(st.applied, 0); assert.equal(st.listing, 0); assert.deepEqual(st.errors, []);
      walk(L, (n) => { if (n.price != null) assert.ok(n.price > 0); });
    }
  });

  test(name + ': price1 berubah → hanya simpul bebas yang bergerak; opsi tetap +tambahan; terkunci & harga coret tetap', () => {
    const up = {}; Object.keys(M).forEach((k) => { up[k] = Math.round(M[k] * 1.1); });
    const L = get(), S = clone(L);
    XMP.apply(L, up);
    const a = [], b = [], own = [];
    walk(L, (n, p) => { a.push(n); own.push(p); }); walk(S, (n) => b.push(n));
    const seen = { locked: 0, free: 0, option: 0, derived: 0 };
    a.forEach((n, i) => {
      const o = b[i], p = own[i];
      assert.equal(n.was, o.was);
      const listing = n === p && p.variants && p.variants.length && !XPC.productIsBase(p);
      if (o.priceLock === true || !o.price) { assert.equal(n.price, o.price); seen.locked++; }
      else if (listing) return;
      else if (o.priceFrom == null && !o.auto && o.higprodukID && up[o.higprodukID]) {
        const add = (o.priceAdd || []).reduce((s, c) => s + c.add, 0);
        assert.equal(n.price, up[o.higprodukID] + add, 'price1 baru + tambahan');
        seen.free++; if (add) seen.option++;
      } else if (o.priceFrom != null) {
        const base = XPC.refOf(p, o.priceFrom), add = (o.priceAdd || []).reduce((s, c) => s + c.add, 0);
        assert.equal(n.price, base.price + add, 'turunan = dasar baru + tambahan'); seen.derived++;
      }
    });
    assert.ok(seen.locked > 150 && seen.free > 300 && seen.option === 42, JSON.stringify(seen));
  });
}

test('data/products.json: setiap priceAdd varian asli ada di daftar opsi terbukti; tidak ada pola ×1,15', () => {
  const ok = new Set(OPTIONS.map((o) => o.product + '|' + o.k + '|' + o.add));
  let n = 0;
  walk(DBI(), (node, p) => {
    if (node.auto || !node.priceAdd) return;
    node.priceAdd.forEach((c) => { assert.ok(ok.has(p.id + '|' + c.k + '|' + c.add), p.id + ' ' + c.k); n++; });
    const m = M[node.higprodukID];
    assert.equal(node.price, m + node.priceAdd[0].add);
    assert.ok(Math.abs(m / node.price - 1 / 1.15) > 0.001);
  });
  assert.equal(n, 42);
});

test('data/products.json: varian buatan = rumus tools/curate.js (curate di memori menghasilkan priceFrom/priceAdd yang sama)', () => {
  const L = DBI(), C = clone(L);
  curate(C);
  const key = (p, v, s) => p.id + '|' + v.key + '|' + (s ? s.label : '');
  const got = new Map();
  walk(C, (n, p, v) => { if (n.auto) got.set(key(p, v, n === v ? null : n), JSON.stringify([n.price, n.priceFrom, n.priceAdd || null])); });
  let n = 0;
  walk(L, (node, p, v) => {
    if (!node.auto) return;
    assert.equal(JSON.stringify([node.price, node.priceFrom, node.priceAdd || null]), got.get(key(p, v, node === v ? null : node)), p.id + ' ' + node.key);
    n++;
  });
  assert.ok(n > 1000);
});

test('data/products.json: semua status NEEDS REVIEW / tanpa mapping terkunci; tidak ada harga yang terbuka tanpa bukti', () => {
  walk(DBI(), (node, p) => {
    if (node.auto || !node.price || node.priceLock === true) return;
    if (p.variants && p.variants.length && node === p && !XPC.productIsBase(p)) return;   // kartu listing, bukan simpul harga
    assert.ok(node.higprodukID, p.id + ': simpul tanpa ID harus terkunci');
    const m = M[node.higprodukID], add = (node.priceAdd || []).reduce((s, c) => s + c.add, 0);
    assert.equal(node.price, m + add, p.id + ' ' + (node.label || node.key || '') + ': terbuka berarti price = price1 + priceAdd');
  });
});

test('pricing.json, features.json & Customize Studio tidak memakai komponen baru', () => {
  for (const f of ['data/pricing.json', 'data/features.json', 'v5/js/custom-spec.js', 'v5/js/app.js', 'v5/js/pay.js']) {
    assert.ok(!/priceAdd|priceFrom|priceLock/.test(fs.readFileSync(path.join(ROOT, f), 'utf8')), f);
  }
});
