/* Parity — shared/catalog-norm.js (XCN) vs kode lama app.js (tests/fixtures/legacy-pricing.js, salinan verbatim sebelum Tahap A).
   Jalankan: node --test tests/ */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const XCN = require('../shared/catalog-norm.js');
const XMP = require('../shared/master-price.js');
const legacy = require('./fixtures/legacy-pricing.js');

const ROOT = path.join(__dirname, '..');
const clone = (o) => JSON.parse(JSON.stringify(o));
const DOC = require('../data/products.json');
const active = () => clone(DOC.items).filter((p) => (p.status || 'aktif') === 'aktif');

/** normCatalog lama (bagian yang memengaruhi harga): poelMerge lalu GEOM sekali per produk */
function oldNorm(list) {
  const L = legacy();
  list = L.poelMerge(list);
  list.forEach((p) => { if (p && p.id === 'geom' && !p._geom) L.geomVariants(p); });
  return list;
}
const catalogJs = () => {
  const ctx = { window: {} }; ctx.window.window = ctx.window; vm.createContext(ctx.window);
  for (const f of ['v5/js/data.js', 'v5/js/catalog.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx.window);
  return clone(ctx.window.XV.PRODUCTS);
};

test('MERGED identik dengan kode lama', () => { assert.deepEqual(XCN.MERGED, legacy().MERGED); });

test('data/products.json: hasil normalisasi identik (struktur, harga, coret, foto, model)', () => {
  const a = XCN.normalize(active()), b = oldNorm(active());
  assert.deepEqual(a, b);
  const poel = a.find((p) => p.id === 'poel');
  assert.deepEqual(poel.variants.map((v) => v.key), ['headboard', 'no-headboard']);
  assert.equal(a.find((p) => p.id === 'poel-platform-bed-no-headrest'), undefined, 'produk lama dilebur');
  assert.equal(a.find((p) => p.id === 'geom').variants.length, 3);
});

test('v5/js/catalog.js (cadangan): hasil normalisasi identik', () => {
  assert.deepEqual(XCN.normalize(catalogJs()), oldNorm(catalogJs()));
});

test('dengan harga master (price1 ×1,1): urutan master → normalisasi identik; sub POEL ikut harga master', () => {
  const snap = require('../docs/master-price/data/master-price1-2026-12-16.json').price1, prices = {};
  Object.keys(snap).forEach((k) => { prices[k] = Math.round(snap[k] * 1.1); });
  const run = (norm) => { const l = active(); XMP.apply(l, prices); return norm(l); };
  const a = run(XCN.normalize), b = run(oldNorm);
  assert.deepEqual(a, b);
  const base = active(); XMP.apply(base, prices);
  const src = base.find((p) => p.id === 'poel-platform-bed-no-headrest');
  assert.deepEqual(a.find((p) => p.id === 'poel').variants[1].subs.map((s) => s.price), src.variants.map((v) => v.price));
});

test('kasus tepi identik: tanpa produk kedua, hanya produk kedua, sudah dilebur, dipanggil dua kali, daftar kosong', () => {
  const only = (ids) => active().filter((p) => ids.includes(p.id));
  const cases = [only(['poel']), only(['poel-platform-bed-no-headrest']), only(['geom']), [], [null, ...only(['poel', 'poel-platform-bed-no-headrest'])]];
  for (const c of cases) assert.deepEqual(XCN.normalize(clone(c)), oldNorm(clone(c)));
  const once = XCN.normalize(active()), twice = XCN.normalize(clone(once));
  assert.deepEqual(twice, oldNorm(clone(once)), 'idempoten seperti kode lama');
});

test('app.js memakai XCN (kode lama tidak tersisa) dan index.html memuatnya sebelum app.js', () => {
  const app = fs.readFileSync(path.join(ROOT, 'v5/js/app.js'), 'utf8');
  assert.match(app, /var geomVariants = XCN\.geomVariants, MERGED = XCN\.MERGED, poelMerge = XCN\.poelMerge;/);
  assert.doesNotMatch(app, /function poelMerge\(|function geomVariants\(|var MERGED = \{/);
  const html = fs.readFileSync(path.join(ROOT, 'v5/index.html'), 'utf8');
  const at = (s) => html.indexOf(s);
  assert.ok(at('../shared/catalog-norm.js') > 0 && at('../shared/catalog-norm.js') < at('js/app.js"'));
});
