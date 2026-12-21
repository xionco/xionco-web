/* Unit — shared/order-shadow.js: hitung ulang pesanan browser, catat selisih, tidak menebak yang belum didukung.
   Jalankan: node --test tests/ */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const XOS = require('../shared/order-shadow.js');
const XOC = require('../shared/order-calc.js');
const XCR = require('../shared/checkout-rules.js');
const F = require('./helpers/order-fixtures.js');

const run = (o, extra) => XOS.shadow(o, Object.assign({ catalog: F.CAT, rules: XCR }, extra || {}));
const rnd = (seed) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const P = F.CAT.byId;

test('fixture memakai pemetaan item yang sama dengan coPlace() di app.js', () => {
  assert.ok(fs.readFileSync(path.join(__dirname, '../v5/js/app.js'), 'utf8').includes(F.COPLACE_ITEMS));
});

test('setiap produk × varian × sub dari katalog: label browser terpecahkan & harga server = harga browser (match)', () => {
  let n = 0, amb = 0;
  for (const p of F.CAT.list) for (const s of F.nodesOf(p)) {
    const e = { id: p.id, v: s.v, s: s.s, q: 2 };
    if (p.id === XOC.KIT_ID) continue;
    const o = F.orderOf([e], { zone: 'jabodetabek' });
    if (!o.items.length) continue;   // harga kosong: browser sendiri tidak membuat baris
    const r = run(o);
    assert.equal(r.status, 'match', `${p.id} ${s.v}/${s.s} → ${JSON.stringify(r.items[0])}`);
    if (r.items[0].ambiguous) amb++;
    n++;
  }
  assert.ok(n > 1500, 'kasus ' + n);
  console.log(`  simpul diuji: ${n}, label ambigu berharga sama: ${amb}`);
});

test('kit VAZRA dari label (semua rel × soket 0–10) → match', () => {
  for (const rail of [0, 50, 100]) for (let eu = 0; eu <= 10; eu += 2) for (let usb = 0; usb <= 10; usb += 5) {
    if (!rail && !eu && !usb) continue;
    const r = run(F.orderOf([{ id: 'vazratrack', v: 0, s: -1, q: 1, kit: { rail, eu, usb } }], { zone: 'jabar' }));
    assert.equal(r.status, 'match', JSON.stringify([rail, eu, usb, r.items[0]]));
  }
});

test('CUBIX & Sesuaikan ukuran tanpa ganti logam → match (ukuran ditandai client-dims); ganti logam → partial (metal)', () => {
  const cbx = { id: 'cbx-uji', type: 'cubix', title: 'CUBIX', sub: '4 modul', cfg: { mods: [{ k: 'ac' }, { k: 'al' }, { k: 'ac' }, { k: 'ot' }] }, q: 1 };
  const r1 = run(F.orderOf([cbx], { zone: 'jabodetabek' }));
  assert.equal(r1.status, 'match'); assert.equal(r1.items[0].server, 4084500);
  const pc = { id: 'kyrios', v: 6, s: -1, q: 1, pc: { w: 210.6, d: 85, w0: 195, d0: 85, metal: 'brass', metal0: 'brass' } };
  const r2 = run(F.orderOf([pc], { zone: 'jabodetabek' }));
  assert.equal(r2.status, 'match'); assert.equal(r2.items[0].trust, 'client-dims');
  assert.ok(r2.notes.some((x) => /w0\/d0/.test(x)));
  const r3 = run(F.orderOf([Object.assign({}, pc, { pc: Object.assign({}, pc.pc, { metal: 'black' }) })], { zone: 'jabodetabek' }));
  assert.equal(r3.status, 'partial'); assert.deepEqual([r3.items[0].status, r3.items[0].reason], ['unsupported', 'metal']);
  assert.equal(r3.sum.total.server, null, 'total server tidak ditebak');
});

test('penawaran & Customize Studio tidak ditebak → partial; ongkir & pasang tetap dibandingkan', () => {
  const o = F.orderOf([{ id: 'kyrios', v: 0, s: -1, q: 1 }, { id: 'q-1', type: 'quote', code: 'ABCD2345', title: 'Meja', sub: 'Meja', price: 9000000, q: 1 }], { zone: 'jatim', install: true });
  o.items.push({ id: 'cz-1', name: 'Sofa custom', variant: 'x', qty: 1, price: 12000000, custom: { kind: 'sofa' } });
  const r = run(o);
  assert.equal(r.status, 'partial');
  assert.deepEqual(r.items.map((x) => x.status), ['match', 'unsupported', 'unsupported']);
  assert.deepEqual([r.items[1].reason, r.items[2].reason], ['quote', 'custom']);
  assert.deepEqual(r.sum.shipping, { client: 750000, server: 750000, diff: 0 });
  assert.deepEqual(r.sum.install, { client: 250000, server: 250000, diff: 0 });
});

test('600 keranjang acak buatan browser (promo × zona × pasang) → semua komponen match', () => {
  const r = rnd(7), ids = F.CAT.list.map((p) => p.id), promos = ['', 'XIONCO10', 'welcome500'], zones = XCR.zones.map((z) => z.id);
  let n = 0;
  for (let i = 0; i < 600; i++) {
    const es = [];
    for (let j = 0, m = 1 + Math.floor(r() * 4); j < m; j++) {
      const p = P[ids[Math.floor(r() * ids.length)]], nd = F.nodesOf(p), s = nd[Math.floor(r() * nd.length)];
      const e = { id: p.id, v: s.v, s: s.s, q: 1 + Math.floor(r() * 3) };
      if (p.id === XOC.KIT_ID) e.kit = { rail: 100, eu: Math.floor(r() * 3), usb: Math.floor(r() * 3) };
      es.push(e);
    }
    const form = { promo: promos[i % 3], zone: zones[Math.floor(r() * zones.length)], install: r() < 0.5 };
    const o = F.orderOf(es, form);
    if (!o.items.length) continue;
    const s = run(o);
    assert.equal(s.status, 'match', `keranjang ${i}: ${JSON.stringify(s.sum)} ${JSON.stringify(s.items.filter((x) => x.status !== 'match'))}`);
    assert.equal(s.clientArith, true);
    n++;
  }
  assert.ok(n > 550);
});

test('manipulasi harga dari browser → mismatch, selisih per item & per komponen tercatat; nominal pesanan tidak diubah', () => {
  const o = F.orderOf([{ id: 'kyrios', v: 0, s: -1, q: 2 }, { id: 'cameo', v: 0, s: -1, q: 1 }], { zone: 'jabodetabek', promo: 'XIONCO10' });
  const before = JSON.stringify(o);
  const real = o.items[0].price;
  o.items[0].price = 1000; o.subtotal -= (real - 1000) * 2; o.total -= (real - 1000) * 2;
  const snap = JSON.stringify(o);
  const s = run(o);
  assert.equal(JSON.stringify(o), snap, 'shadow tidak mengubah pesanan');
  assert.notEqual(snap, before);
  assert.equal(s.status, 'mismatch');
  assert.deepEqual([s.items[0].status, s.items[0].client, s.items[0].server, s.items[0].diff], ['mismatch', 1000, real, 1000 - real]);
  assert.equal(s.items[1].status, 'match');
  assert.equal(s.sum.subtotal.diff, (1000 - real) * 2);
  assert.ok(s.sum.total.diff < 0);
  assert.equal(s.clientArith, true, 'aritmetika browser konsisten walau harga dimanipulasi');
  // total saja dimanipulasi
  const o2 = F.orderOf([{ id: 'kyrios', v: 0, s: -1, q: 1 }], { zone: 'jabodetabek' }); o2.total = 1;
  const s2 = run(o2);
  assert.equal(s2.status, 'mismatch'); assert.equal(s2.clientArith, false); assert.equal(s2.sum.total.diff, 1 - s2.sum.total.server);
  // diskon / ongkir / pasang palsu
  const o3 = F.orderOf([{ id: 'kyrios', v: 0, s: -1, q: 1 }], { zone: 'sumatera' }); o3.discount = 500000; o3.shipping = 0; o3.install = 1; o3.promo = 'PALSU';
  const s3 = run(o3);
  assert.equal(s3.status, 'mismatch');
  assert.deepEqual([s3.sum.discount.server, s3.sum.shipping.server, s3.sum.install.server], [0, 1200000, 250000]);
  assert.ok(s3.notes.some((x) => /promo tidak berlaku/.test(x)));
});

test('pesanan tidak sah → invalid / unresolved, tidak pernah melempar', () => {
  const ok = F.orderOf([{ id: 'kyrios', v: 0, s: -1, q: 1 }], { zone: 'jabodetabek' });
  const variants = [
    [{}, 'invalid'], [{ items: [] }, 'invalid'], [{ items: 'x' }, 'invalid'], [{ items: Array(201).fill(ok.items[0]) }, 'invalid'],
    [Object.assign({}, ok, { items: [Object.assign({}, ok.items[0], { qty: 0 })] }), 'invalid'],
    [Object.assign({}, ok, { items: [Object.assign({}, ok.items[0], { qty: 1.5 })] }), 'invalid'],
    [Object.assign({}, ok, { items: [Object.assign({}, ok.items[0], { price: '4668000' })] }), 'invalid'],
    [Object.assign({}, ok, { items: [null] }), 'invalid'],
    [Object.assign({}, ok, { items: [Object.assign({}, ok.items[0], { adjust: { w: -1, d: 85, w0: 195, d0: 85 } })] }), 'invalid'],
    [Object.assign({}, ok, { items: [{ id: 'cbx-1', variant: '', qty: 1, price: 1, custom: { mods: [null] } }] }), 'invalid'],
    [Object.assign({}, ok, { items: [Object.assign({}, ok.items[0], { id: 'tidak-ada' })] }), 'partial'],
    [Object.assign({}, ok, { items: [Object.assign({}, ok.items[0], { variant: 'Varian palsu' })] }), 'partial'],
    [Object.assign({}, ok, { items: [Object.assign({}, ok.items[0], { id: { toString: null } })] }), 'partial']
  ];
  for (const [o, st] of variants) { let r; assert.doesNotThrow(() => { r = run(o); }); assert.equal(r.status, st, JSON.stringify(o).slice(0, 120)); }
  assert.equal(run(Object.assign({}, ok, { items: [Object.assign({}, ok.items[0], { variant: 'Varian palsu' })] })).items[0].reason, 'label');
});

test('masterPrice aktif / katalog tidak ada → skipped (tidak menghitung dengan harga yang salah)', () => {
  const o = F.orderOf([{ id: 'kyrios', v: 0, s: -1, q: 1 }], { zone: 'jabodetabek' });
  assert.equal(run(o, { features: { masterPrice: true } }).status, 'skipped');
  assert.equal(XOS.shadow(o, { rules: XCR }).status, 'skipped');
});
