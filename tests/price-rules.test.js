/* Test — Phase 2 (17-12-2026): aturan harga eksplisit (XPC.ruleOf), alasan kunci (priceLockReason) & koreksi mapping (ID_FIXES).
   Jalankan: node --test tests/ */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const XPC = require('../shared/price-calc.js');
const { annotate, shopIndex, fixId, ID_FIXES } = require('../tools/hig-ids');
const { readCatalogJs } = require('../tools/hig-map');

const ROOT = path.resolve(__dirname, '..');
const clone = (o) => JSON.parse(JSON.stringify(o));
const M = require('../docs/master-price/data/master-price1-2026-12-17.json').price1;
const DBI = () => clone(require('../data/products.json').items);
const CJS = () => readCatalogJs(path.join(ROOT, 'v5/js/catalog.js')).products;
const nodesOf = (p) => { const o = [p]; (p.variants || []).forEach((v) => { o.push(v); (v.subs || []).forEach((s) => o.push(s)); }); return o; };

/* Satu produk dengan setiap kategori rekonsiliasi Phase 1. */
const P = () => ({
  id: 'sofa', price: 4000000, was: 8000000, variant: 0, variants: [
    { key: 'A', label: 'A', group: 'Fabric', price: 4000000, was: 8000000, higprodukID: 1, subs: [] },                                    // EXACT_MATCH
    { key: 'B', label: 'B', group: 'Faux leather', price: 4500000, higprodukID: 1, priceAdd: [{ k: 'material.fauxleather', add: 500000 }], subs: [] },   // ADDON_REQUIRED
    { key: 'C', label: 'C', price: 4600000, higprodukID: 3, priceLock: true, priceLockReason: 'pattern_x115', subs: [] },                // NEEDS_CONFIRMATION
    { key: 'D', label: 'D', price: 2500000, priceLock: true, priceLockReason: 'missing_mapping', subs: [] },                              // MISSING_MAPPING
    { key: 'E', label: 'E', price: 900000, higprodukID: 4, priceLock: true, priceLockReason: 'invalid_mapping', subs: [] },              // INVALID_MAPPING
    { key: 'F', label: 'F', price: 7000000, higprodukID: 5, priceLock: true, priceLockReason: 'approved', subs: [] },                    // LOCKED_PRICE
    { key: 'Elite-EC01', label: 'EC01', auto: 'elite', price: 4250000, priceFrom: ['A'], priceAdd: [{ k: 'elite.fb.3', add: 250000 }], subs: [] },      // DERIVED_PRICE
    { key: 'Elite-X', label: 'X', auto: 'elite', price: 4850000, priceFrom: ['C'], priceAdd: [{ k: 'elite.fb.3', add: 250000 }], priceLock: true, priceLockReason: 'base_locked', subs: [] },
    { key: 'Quote', label: 'Q', higprodukID: 6, subs: [] },                                                                              // melalui penawaran
  ] });
const PRICES = { 1: 4000000, 3: 5290000, 4: 120000, 5: 6000000, 6: 999 };

test('ruleOf: setiap simpul punya tepat satu aturan eksplisit', () => {
  const p = P();
  assert.deepEqual(p.variants.map((v) => XPC.ruleOf(p, v)), ['base', 'addon', 'locked', 'locked', 'locked', 'locked', 'derived', 'locked', 'none']);
  assert.equal(XPC.ruleOf(p, p), 'static', 'kartu listing produk bervarian tidak memakai master sendiri');
  const solo = { id: 's', price: 100, higprodukID: 2 }, noId = { id: 'n', price: 100 };
  assert.equal(XPC.ruleOf(solo, solo), 'base');
  assert.equal(XPC.ruleOf(noId, noId), 'static');
  assert.equal(XPC.ruleOf(p, { auto: 'std', price: 5 }), 'static', 'varian buatan tanpa priceFrom');
  assert.equal(XPC.ruleOf(p, { price: 5, higprodukID: 1, priceAdd: [{ k: 'x', add: 0 }] }), 'base', 'priceAdd 0 bukan add-on');
});

test('uses() = tepat simpul base + addon (tidak ada jalur lain ke harga master)', () => {
  const p = P();
  const want = nodesOf(p).filter((n) => /^(base|addon)$/.test(XPC.ruleOf(p, n)));
  assert.deepEqual(XPC.uses(p).map((u) => u.node), want);
  for (const list of [DBI(), CJS()]) list.forEach((q) => {
    const exp = nodesOf(q).filter((n) => /^(base|addon)$/.test(XPC.ruleOf(q, n)));
    assert.deepEqual(XPC.uses(q).map((u) => u.node), exp, q.id);
  });
});

test('price1 berubah: base & addon & turunan ikut, semua kunci tetap statis, was tidak berubah', () => {
  const p = P(), up = Object.assign({}, PRICES, { 1: 4400000, 3: 9999999, 4: 1, 5: 1 });
  const st = XPC.applyProduct(p, up);
  assert.deepEqual(p.variants.map((v) => v.price), [4400000, 4900000, 4600000, 2500000, 900000, 7000000, 4650000, 4850000, undefined]);
  assert.equal(p.variants[0].was, 8000000);
  assert.equal(p.price, 4400000);
  assert.equal(st.errors.length, 0);
});

test('master tidak tersedia / price1 tidak sah → cadangan statis, tanpa double counting, tidak pernah 0', () => {
  for (const m of [null, undefined, {}, { 1: '' }, { 1: 'abc' }, { 1: '0' }, { 1: -5 }, { 1: 'NaN' }]) {
    const p = P(), before = JSON.stringify(p);
    XPC.applyProduct(p, m);
    assert.equal(JSON.stringify(p), before, JSON.stringify(m));
  }
});

test('anomali > 50% tetap memakai harga cadangan', () => {
  const p = P();
  XPC.applyProduct(p, Object.assign({}, PRICES, { 1: 100000 }));
  assert.equal(p.variants[0].price, 4000000);
  assert.equal(p.variants[1].price, 4500000);
});

test('check(): priceLock wajib punya priceLockReason sah, dan sebaliknya', () => {
  assert.deepEqual(XPC.check(P()), []);
  const bad = [
    ['tanpa alasan', (p) => { delete p.variants[2].priceLockReason; }],
    ['alasan tidak dikenal', (p) => { p.variants[2].priceLockReason = 'karena'; }],
    ['alasan prototipe', (p) => { p.variants[2].priceLockReason = 'toString'; }],
    ['alasan __proto__', (p) => { p.variants[2].priceLockReason = '__proto__'; }],
    ['alasan tanpa kunci', (p) => { p.variants[0].priceLockReason = 'approved'; }],
    ['alasan bukan teks', (p) => { p.variants[2].priceLockReason = 1; }],
  ];
  for (const [name, mut] of bad) { const p = P(); mut(p); assert.ok(XPC.check(p).length > 0, name); }
});

test('katalog nyata: setiap priceLock punya priceLockReason sah; check() bersih di kedua katalog', () => {
  for (const [name, list] of [['products.json', DBI()], ['catalog.js', CJS()]]) {
    let locked = 0;
    list.forEach((p) => {
      assert.deepEqual(XPC.check(p), [], name + ' ' + p.id);
      nodesOf(p).forEach((n) => {
        if (n.priceLock === true) { locked++; assert.ok(Object.prototype.hasOwnProperty.call(XPC.LOCK_REASONS, n.priceLockReason), name + ' ' + p.id); }
        else assert.equal(n.priceLockReason, undefined, name + ' ' + p.id);
      });
    });
    assert.ok(locked > 0, name);
  }
  // belum ada keputusan bisnis tercatat → tidak boleh ada 'approved'
  DBI().forEach((p) => nodesOf(p).forEach((n) => assert.notEqual(n.priceLockReason, 'approved', p.id)));
});

test('katalog nyata + price1 17 Des: Final = harga sekarang untuk SEMUA simpul (tidak ada harga berubah)', () => {
  for (const list of [DBI(), CJS()]) list.forEach((p) => {
    const c = XPC.compute(p, M);
    c.finals.forEach((f, node) => { if (node.price) assert.equal(f, node.price, p.id + ' ' + (node.label || node.key || '')); });
    assert.deepEqual(c.notes.errors, [], p.id);
  });
});

test('mapping yang disetujui: ID benar, kunci dilepas, harga = price1 padanan', () => {
  const db = DBI(), get = (id) => db.find((p) => p.id === id);
  for (const [id, no] of [['nora', 90], ['cruiseo-dining-table', 841], ['void-sky-vx1', 847]]) {
    const p = get(id);
    assert.equal(p.higprodukID, no, id);
    assert.equal(p.priceLock, undefined, id);
    assert.equal(XPC.ruleOf(p, p), 'base', id);
    assert.equal(p.price, M[no], id);
  }
  const poel = get('poel-modular-cabinet'), drawer = poel.variants.find((v) => v.key === 'Drawer');
  assert.equal(drawer.higprodukID, 740);
  assert.equal(drawer.price, M[740]);
  // disetujui 29 Des 2026: Coffee Table Gelap memakai ID 39 (bukan 41 = Meja Sudut)
  const gelap = get('cubixct').variants.find((v) => v.key === 'Gelap' || v.label === 'Gelap');
  assert.equal(gelap.higprodukID, 39);
  assert.equal(gelap.priceLock, undefined);
  assert.equal(gelap.price, M[39]);
});

test('ID baru ikut perubahan price1 (sinkron), varian lain POEL tidak terpengaruh', () => {
  const db = DBI(), poel = db.find((p) => p.id === 'poel-modular-cabinet'), nora = db.find((p) => p.id === 'nora');
  const m = Object.assign({}, M, { 740: M[740] + 100000, 737: M[737] + 500000, 90: M[90] + 50000 });
  const before = poel.variants.map((v) => v.price);
  XPC.applyProduct(poel, m); XPC.applyProduct(nora, m);
  poel.variants.forEach((v, i) => assert.equal(v.price, v.key === 'Drawer' ? before[i] + 100000 : before[i], v.key));
  assert.equal(nora.price, M[90] + 50000);
});

test('ID_FIXES hanya mengganti ID salah yang tercatat; sumber yang sudah diperbaiki dipakai apa adanya', () => {
  assert.equal(ID_FIXES.length, 5);
  assert.equal(fixId('nora', '', 88), 90);
  assert.equal(fixId('nora', '', 90), 90, 'sumber sudah benar');
  assert.equal(fixId('nora', '', 89), 89, 'ID lain tidak disentuh');
  assert.equal(fixId('nora', 'X', 88), 88, 'simpul lain tidak disentuh');
  assert.equal(fixId('cubixct', 'Gelap', 41), 39);
  assert.equal(fixId('poel-modular-cabinet', 'Drawer', 737), 740);
  assert.equal(fixId('poel-modular-wardrobe', 'Drawer', 737), 737, 'Wardrobe memakai 737 dengan benar');
  ID_FIXES.forEach((f) => { assert.ok(M[f.to] > 0, f.product); assert.ok(f.evidence, f.product); });

  const rows = [
    { id: 1, higprodukID: 88, listvariant: [] },
    { id: 2, higprodukID: 0, listvariant: [{ variant: 'Drawer', price: 1, higprodukID: 737 }, { variant: 'Door', price: 1, higprodukID: 739 }] },
  ];
  const items = [{ id: 'nora', shopId: 1, variants: [] }, { id: 'poel-modular-cabinet', shopId: 2, variants: [{ key: 'Drawer', subs: [] }, { key: 'Door', subs: [] }] }];
  annotate(items, shopIndex(rows));
  assert.equal(items[0].higprodukID, 90);
  assert.deepEqual(items[1].variants.map((v) => v.higprodukID), [740, 739]);
  const again = clone(items); annotate(again, shopIndex(rows));
  assert.deepEqual(again, items, 'idempoten');
});

test('HIG = sumber harga (pemilik, 29 Des 2026): semua harga produk aktif mengikuti price1, tidak ada yang terkunci atau statis', () => {
  let n = 0;
  DBI().filter((p) => p.status === 'aktif').forEach((p) => {
    const base = XPC.productIsBase(p);
    nodesOf(p).forEach((o) => {
      const r = XPC.ruleOf(p, o), at = p.id + ' › ' + (o.label || '');
      if (o === p && p.variants.length && !base) return;   // kartu: ikut varian bawaan
      if (r === 'none') return;                            // melalui penawaran
      assert.ok(['base', 'addon', 'derived'].includes(r), at + ': ' + r);
      if (r !== 'derived') assert.equal(o.price, M[o.higprodukID] + XPC.addOf(o).sum, at);
      if (o.was) assert.ok(o.was > o.price, at + ': harga coret harus di atas harga jual');
      n++;
    });
  });
  assert.ok(n > 1500, String(n));
});
