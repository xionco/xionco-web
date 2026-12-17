// Usulan pemisahan Base + komponen: harga pelanggan tidak boleh berubah (aturan 5), NEEDS REVIEW tetap statis.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { analyse, simulate } = require('../tools/hig-components');
const M = require('../docs/master-price/data/master-price1-2026-12-16.json').price1;
const items = require('../data/products.json').items.filter((p) => p.status === 'aktif');

const rows = analyse(items, M);
const sim = simulate(rows, M);

test('semua simpul: Final sesudah pemisahan = harga sekarang (master snapshot & API gagal)', () => {
  const bad = sim.filter((s) => s.web !== s.withMaster || s.web !== s.noMaster);
  assert.deepEqual(bad, []);
});

test('opsi = price1 + tambahan > 0; pola ×1,15 tidak pernah dianggap opsi', () => {
  for (const r of rows.filter((x) => x.kind === 'option')) {
    assert.ok(r.add > 0);
    assert.equal(r.web, r.master + r.add);
    assert.ok(Math.abs(r.master / r.web - 1.15) > 0.001, r.ref);
  }
});

test('NEEDS REVIEW / salah ID / tertukar / salah ketik → locked (master tidak dipakai)', () => {
  for (const r of rows.filter((x) => !x.auto && x.id && x.master && x.web !== x.master && x.kind !== 'option')) assert.equal(r.kind, 'locked', r.ref);
});

test('varian buatan: Seperti foto = dasar, Elite = dasar + tambahan tabel curate.js', () => {
  for (const r of rows.filter((x) => x.kind === 'derived')) {
    if (r.auto === 'std') assert.equal(r.add, 0);
    else assert.ok([0, 100000, 150000, 180000, 250000, 325000, 340000, 430000].includes(r.add), r.ref);
  }
});
