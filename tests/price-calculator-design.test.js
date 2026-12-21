// Rancangan kalkulator harga (docs/master-price/rancangan) — hanya data dummy, tidak terpasang di situs.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { quote, verify } = require('../docs/master-price/rancangan/price-calculator.js');
const D = require('../docs/master-price/rancangan/dummy-pricing.json');

const ctx = (master = D.master) => ({ catalog: D.catalog, rules: D.rules, master });
const FULL = { productId: 'dummy-sofa', options: { fabric: 'premium', legs: 'wood', foam: 'upgrade' } };

test('contoh tugas: Base Rp10.000.000 + 500.000 + 250.000 + 300.000 = Rp11.050.000', () => {
  const q = quote(FULL, ctx());
  assert.equal(q.ok, true);
  assert.equal(q.base.source, 'master');
  assert.equal(q.base.amount, 10000000);
  assert.equal(q.unit, D.expected['dummy-sofa + premium + wood + upgrade']);
  assert.deepEqual(q.lines.map((l) => l.kind), ['base', 'option', 'option', 'option']);
});

test('tanpa opsi: Final = Base; opsi berharga 0 tidak menambah baris', () => {
  assert.equal(quote({ productId: 'dummy-sofa' }, ctx()).unit, 10000000);
  const q = quote({ productId: 'dummy-sofa', options: { fabric: 'standard' } }, ctx());
  assert.equal(q.unit, 10000000);
  assert.equal(q.lines.length, 1);
});

test('API gagal / price1 tidak valid → fallback statis, tidak pernah 0', () => {
  for (const m of [null, {}, { 900001: 0 }, { 900001: -5 }, { 900001: '10000000' }, { 900001: 1.5 }]) {
    const q = quote(FULL, ctx(m));
    assert.equal(q.ok, true);
    assert.equal(q.base.source, 'fallback');
    assert.equal(q.unit, 9500000 + 1050000);
  }
});

test('tanpa price1 dan tanpa fallback → no-price (jalur penawaran), bukan 0', () => {
  const q = quote({ productId: 'dummy-chair', variant: 'Penawaran' }, ctx());
  assert.deepEqual([q.ok, q.error], [false, 'no-price']);
  assert.equal(quote({ productId: 'dummy-chair', variant: 'Tanpa ID' }, ctx()).base.source, 'fallback');
});

test('opsi tidak sah ditolak seluruhnya', () => {
  const bad = [
    { fabric: 'gold' },                 // id tidak ada
    { legs: 'wood' },                   // grup tidak diizinkan untuk dummy-chair
    { fabric: ['standard', 'premium'] }, // grup 'one' dengan dua pilihan
    { fabric: '__proto__' },
  ];
  for (const options of bad) {
    const q = quote({ productId: 'dummy-chair', variant: 'Standar', options }, ctx());
    assert.equal(q.ok, false, JSON.stringify(options));
    assert.equal(q.error, 'bad-option');
  }
  assert.equal(quote({ productId: 'nope' }, ctx()).error, 'unknown-product');
  assert.equal(quote({ productId: 'dummy-chair' }, ctx()).error, 'unknown-variant');
  assert.equal(quote({ productId: 'dummy-chair', variant: 'X' }, ctx()).error, 'unknown-variant');
});

test('tidak ada double counting: opsi duplikat dihitung sekali', () => {
  const q = quote({ productId: 'dummy-sofa', options: { pillows: ['lumbar', 'lumbar', 'bolster'] } }, ctx());
  assert.equal(q.unit, 10000000 + 150000 + 200000);
});

test('harga coret (was) tidak ikut kalkulasi', () => {
  const c = ctx();
  const a = quote(FULL, c).unit;
  const cat = JSON.parse(JSON.stringify(D.catalog)); cat['dummy-sofa'].was = 1;
  assert.equal(quote(FULL, { ...c, catalog: cat }).unit, a);
});

test('jumlah: total = unit × qty; qty tidak sah ditolak', () => {
  assert.equal(quote({ ...FULL, qty: 2 }, ctx()).total, 22100000);
  for (const qty of [0, -1, 1.5, '2', 100]) assert.equal(quote({ ...FULL, qty }, ctx()).error, 'bad-qty');
});

test('ukuran mengalikan Base saja, opsi tetap', () => {
  const q = quote({ ...FULL, size: { w: 240, d: 100, w0: 200, d0: 100 } }, ctx());
  assert.equal(q.unit, 12000000 + 1050000);
  assert.equal(quote({ ...FULL, size: { w: 600, d: 100, w0: 200, d0: 100 } }, ctx()).error, 'bad-size');
});

test('backend verify: total yang diubah di browser ditolak', () => {
  const ok = verify({ req: FULL, unit: 11050000, total: 11050000 }, ctx());
  assert.equal(ok.ok, true);
  const bad = verify({ req: FULL, unit: 1000, total: 1000 }, ctx());
  assert.deepEqual([bad.ok, bad.error, bad.expected.total], [false, 'mismatch', 11050000]);
});

test('dummy tidak bocor ke data produksi', () => {
  const fs = require('fs');
  const root = path.resolve(__dirname, '..');
  for (const f of ['data/products.json', 'data/pricing.json', 'data/features.json', 'v5/index.html', 'shared/db.js']) {
    const t = fs.readFileSync(path.join(root, f), 'utf8');
    assert.ok(!/90000[12]|dummy-sofa|price-calculator/.test(t), f);
  }
});
