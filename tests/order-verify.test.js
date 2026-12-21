/* Unit — verifikasi pesanan (shared/order-verify.js): Tahap C (sel, expect, 409 price_changed) + Tahap D (verifier d1:
   jenis item dari server, identitas terikat, indeks harga, item_unavailable, snapshot). Payload dari lineSel()/orderExpect() asli app.js. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const XOV = require('../shared/order-verify.js');
const XOC = require('../shared/order-calc.js');
const XCR = require('../shared/checkout-rules.js');
const F = require('./helpers/order-fixtures.js');

const clone = (o) => JSON.parse(JSON.stringify(o));
const check = (o, ix) => XOV.check(o, { index: ix || F.IDX, rules: XCR });
const rnd = (seed) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const idxWith = (fn) => F.catalogWith(fn).open;
/** ubah harga item i & semua angka expect agar konsisten (klien hasil rekayasa) */
function setPrice(o, i, price) {
  const d = (price - o.items[i].price) * o.items[i].qty;
  o.items[i].price = price; o.expect.items[i] = price;
  o.subtotal += d; o.total += d; o.expect.subtotal = o.subtotal; o.expect.total = o.total;
  return o;
}
const PC = { w: 210.6, d: 85, w0: 195, d0: 85, metal: 'brass', metal0: 'brass' };

test('sel: setiap produk × varian × sub → identitas tanpa indeks, payload lengkap, server menghitung harga yang sama (verified)', () => {
  let n = 0;
  for (const p of F.CAT.list) for (const s of F.nodesOf(p)) {
    if (p.id === XOC.KIT_ID) continue;
    const o = F.orderC1([{ id: p.id, v: s.v, s: s.s, q: 2 }], { zone: 'jabodetabek' });
    if (!o.items.length) continue;
    const sel = o.items[0].sel;
    assert.deepEqual(Object.keys(sel).sort(), ['pid', 'sl', 't', 'vk'], p.id);
    assert.ok(Object.values(sel).every((x) => typeof x !== 'number'), 'tidak ada indeks array di sel');
    assert.deepEqual(XOV.validate(o), [], p.id);
    const r = check(o);
    assert.equal(r.ok, true, `${p.id} ${JSON.stringify(r.changes)} ${JSON.stringify(r.unavailable)} ${r.bad}`);
    assert.equal(r.status, 'verified');
    assert.equal(r.calc.total, o.expect.total);
    assert.equal(r.items[0].name, p.name, 'nama tersimpan = nama katalog');
    n++;
  }
  assert.ok(n > 1500, 'kasus ' + n);
});

test('sel tetap benar walau urutan varian/sub di katalog publish berubah (bukan indeks)', () => {
  const o = F.orderC1([{ id: 'kyrios', v: 8, s: -1, q: 1 }, { id: 'poel', v: 1, s: 3, q: 1 }, { id: 'geom', v: 2, s: 1, q: 1 }], { zone: 'jabar' });
  const ix = idxWith((items) => items.forEach((p) => { if (p.variants) { p.variants.reverse(); p.variants.forEach((v) => v.subs && v.subs.reverse()); } }));
  const r = check(o, ix);
  assert.equal(r.ok, true, JSON.stringify(r.changes));
  assert.equal(r.status, 'verified');
});

test('kit (semua rel × soket), CUBIX (semua kombinasi modul), warna bantal → verified', () => {
  for (const rail of [0, 50, 100]) for (let eu = 0; eu <= 10; eu++) for (const usb of [0, 3, 10]) {
    if (!rail && !eu && !usb) continue;
    const o = F.orderC1([{ id: 'vazratrack', v: 0, s: -1, q: 1, kit: { rail, eu, usb } }], { zone: 'bali' });
    assert.deepEqual(o.items[0].sel, { t: 'kit', pid: 'vazratrack', kit: { rail, eu, usb } });
    const r = check(o);
    assert.deepEqual([r.ok, r.status], [true, 'verified']);
    assert.ok(r.items[0].label.length > 0);
  }
  for (let ac = 0; ac <= 4; ac++) for (let al = 0; al <= 2; al++) for (let ot = 0; ot <= 2; ot++) {
    const mods = [].concat(Array(ac).fill('ac'), Array(al).fill('al'), Array(ot).fill('ot'), ['ct']).map((k) => ({ k }));
    const o = F.orderC1([{ id: 'cbx-1', type: 'cubix', title: 'CUBIX', sub: 'x', cfg: { mods }, q: 1 }], { zone: 'jatim' });
    assert.deepEqual(o.items[0].sel, { t: 'cubix', mods: mods.map((m) => m.k) });
    const r = check(o); assert.equal(r.ok, true); assert.equal(r.status, 'verified');
  }
  const fab = F.CAT.list.find((p) => /^cubix/.test(p.id) && (p.variants || []).some((v) => (v.subs || []).length > 1));
  const o = F.orderC1([{ id: fab.id, v: 0, s: 0, q: 1, pil: 1 }], { zone: 'jatim' });
  assert.equal(o.items[0].sel.pil, fab.variants[0].subs[1].label);
  assert.equal(check(o).status, 'verified');
});

test('jenis item ditentukan server dari item (kindOf), bukan dari sel.t', () => {
  const k = (it) => XOV.kindOf(it);
  assert.equal(k({ id: 'kyrios' }), 'product');
  assert.equal(k({ id: 'vazratrack' }), 'kit');
  assert.equal(k({ id: 'cbx-mxr1' }), 'cubix');
  assert.equal(k({ id: 'cz-mxr1' }), 'custom');
  assert.equal(k({ id: 'ABCD2345', quote: 'ABCD2345' }), 'quote');
  assert.equal(k({ id: 'kyrios', quote: '' }), 'product');
  // indeks menolak ID produk yang bentrok dengan awalan item non-katalog
  assert.throws(() => F.catalogWith((items) => { items[0].id = 'cz-palsu'; }), /tidak sah/);
});

test('belum didukung penuh tetap unverified (tidak ditebak, tidak verified): ukuran (rumus dari harga server), ukuran + logam, penawaran, Customize', () => {
  const o = F.orderC1([{ id: 'kyrios', v: 6, s: -1, q: 1, pc: PC }, { id: 'kyrios', v: 6, s: -1, q: 1, pc: Object.assign({}, PC, { metal: 'black' }) },
    { id: 'q-1', type: 'quote', code: 'ABCD2345', title: 'Meja', sub: 'Meja', price: 9000000, q: 1 }, { id: 'kyrios', v: 0, s: -1, q: 1 }], { zone: 'jatim', promo: 'XIONCO10' });
  o.items.push({ id: 'cz-1', name: 'Sofa custom', variant: 'x', qty: 1, price: 12000000, custom: { kind: 'sofa' }, sel: { t: 'custom' } });
  o.expect.items.push(12000000); o.expect.subtotal += 12000000;
  const disc = XCR.promo('XIONCO10', o.expect.subtotal - 9000000).disc; o.expect.discount = disc; o.discount = disc;
  o.expect.total = o.expect.subtotal - disc + o.expect.shipping + o.expect.install;
  assert.deepEqual(XOV.validate(o), []);
  const r = check(o);
  assert.equal(r.ok, true, JSON.stringify(r.changes));
  assert.equal(r.status, 'partial');
  assert.equal(r.calc, null, 'tidak ada total "server" bila ada item yang belum dihitung server');
  assert.deepEqual(r.unverified, [{ i: 0, reason: 'dims' }, { i: 1, reason: 'metal' }, { i: 2, reason: 'quote' }, { i: 4, reason: 'custom' }]);
  assert.equal(r.items[0].base, 4668000, 'harga dasar varian dari server');
  assert.equal(r.items[0].unit, XOC.pcPrice(4668000, PC), 'ukuran: rumus browser yang sama atas harga dasar server');
  assert.equal(r.items[0].derived, true);
  assert.equal(r.items[3].status, 'verified');
});

test('Sesuaikan ukuran: harga dasar berubah → 409 dengan harga rumus baru; pc tanpa perubahan nyata = produk biasa (verified)', () => {
  const o = F.orderC1([{ id: 'kyrios', v: 6, s: -1, q: 1, pc: PC }], { zone: 'jatim' });
  const ix = idxWith((items) => { items.find((p) => p.id === 'kyrios').variants.find((v) => v.key === 'Faux-BLACK').price += 100000; });
  const r = check(o, ix);
  assert.equal(r.ok, false);
  assert.deepEqual(r.changes[0], { field: 'item', i: 0, from: o.items[0].price, to: XOC.pcPrice(4768000, PC) });
  const same = F.orderC1([{ id: 'kyrios', v: 6, s: -1, q: 1 }], { zone: 'jatim' });
  same.items[0].sel.pc = { w: 195, d: 85, w0: 195, d0: 85, metal: 'brass', metal0: 'brass' }; same.items[0].adjust = Object.assign({}, same.items[0].sel.pc);
  assert.deepEqual(XOV.validate(same), []);
  assert.deepEqual([check(same).ok, check(same).status], [true, 'verified']);
  setPrice(same, 0, 1000);
  assert.deepEqual(check(same).changes[0], { field: 'item', i: 0, from: 1000, to: 4668000 });
});

test('MANIPULASI jenis & identitas item → 400 (validate)', () => {
  const base = () => F.orderC1([{ id: 'kyrios', v: 6, s: -1, q: 1 }, { id: 'vazratrack', v: 0, s: -1, q: 1, kit: { rail: 50, eu: 1, usb: 0 } }], { zone: 'jatim' });
  const cbx = () => F.orderC1([{ id: 'cbx-1', type: 'cubix', title: 'CUBIX', sub: 'x', cfg: { mods: [{ k: 'ac' }, { k: 'ac' }] }, q: 1 }], { zone: 'jatim' });
  const quote = () => F.orderC1([{ id: 'q-1', type: 'quote', code: 'ABCD2345', title: 'Meja', sub: 'Meja', price: 9000000, q: 1 }], { zone: 'jatim' });
  const cases = [
    ['produk katalog diklaim Customize', base, (o) => { o.items[0].sel = { t: 'custom' }; }, 'items[0].sel.t'],
    ['produk katalog diklaim penawaran', base, (o) => { o.items[0].sel = { t: 'quote', code: 'ZZZZ9999' }; }, 'items[0].sel.t'],
    ['produk katalog diklaim CUBIX', base, (o) => { o.items[0].sel = { t: 'cubix', mods: ['ac'] }; }, 'items[0].sel.t'],
    ['produk diklaim kit', base, (o) => { o.items[0].sel = { t: 'kit', pid: 'kyrios', kit: { rail: 50, eu: 0, usb: 0 } }; }, 'items[0].sel.t'],
    ['kit diklaim produk', base, (o) => { o.items[1].sel = { t: 'product', pid: 'vazratrack', vk: null, sl: null }; }, 'items[1].sel.t'],
    ['sel.pid produk lain (harga murah, label mahal)', base, (o) => { o.items[0].sel.pid = 'cameo'; }, 'items[0].sel.pid'],
    ['sel.pid kit ≠ id', base, (o) => { o.items[1].sel.pid = 'kyrios'; }, 'items[1].sel.pid'],
    ['pc tanpa adjust tersimpan', base, (o) => { o.items[0].sel.pc = PC; }, 'items[0].sel.pc'],
    ['pc ≠ adjust tersimpan', base, (o) => { o.items[0].sel.pc = PC; o.items[0].adjust = Object.assign({}, PC, { w: 300 }); }, 'items[0].sel.pc'],
    ['adjust tanpa pc', base, (o) => { o.items[0].adjust = PC; }, 'items[0].adjust'],
    ['pc rusak', base, (o) => { o.items[0].sel.pc = Object.assign({}, PC, { w0: 0 }); o.items[0].adjust = o.items[0].sel.pc; }, 'items[0].sel.pc'],
    ['modul CUBIX ≠ konfigurasi tersimpan', cbx, (o) => { o.items[0].sel.mods = ['ct']; }, 'items[0].sel.mods'],
    ['CUBIX tanpa konfigurasi', cbx, (o) => { delete o.items[0].custom; }, 'items[0].sel.mods'],
    ['ID cbx- diklaim produk', cbx, (o) => { o.items[0].sel = { t: 'product', pid: 'cbx-1', vk: null, sl: null }; }, 'items[0].sel.t'],
    ['kode penawaran ≠ item', quote, (o) => { o.items[0].sel.code = 'LAIN1234'; }, 'items[0].sel.code'],
    ['penawaran harga 0', quote, (o) => { setPrice(o, 0, 0); }, 'items[0].price'],
    ['ID cz- diklaim produk', base, (o) => { o.items[0].id = 'cz-1'; }, 'items[0].sel.t'],
    ['Customize tanpa konfigurasi', base, (o) => { o.items[0] = { id: 'cz-1', name: 'x', qty: 1, price: 5, sel: { t: 'custom' } }; o.expect.items[0] = 5; }, 'items[0].custom'],
    ['Customize harga 0', base, (o) => { o.items[0] = { id: 'cz-1', name: 'x', qty: 1, price: 0, custom: {}, sel: { t: 'custom' } }; o.expect.items[0] = 0; }, 'items[0].price'],
    ['harga item ≠ expect', base, (o) => { o.items[0].price = 1; }, 'items[0].price'],
    ['qty pecahan', base, (o) => { o.items[0].qty = 1.5; }, 'items[0].qty'],
    ['kit tanpa angka', base, (o) => { o.items[1].sel.kit = { rail: '50' }; }, 'items[1].sel.kit'],
    ['accepted bukan angka', base, (o) => { o.accepted = { from: 'x' }; }, 'accepted']
  ];
  for (const [why, mk, fn, want] of cases) {
    const o = mk(); fn(o);
    const err = XOV.validate(o);
    assert.ok(err.includes(want), `${why}: ${JSON.stringify(err)}`);
  }
});

test('MANIPULASI nama → 400 (check: nama item harus = nama katalog)', () => {
  const o = F.orderC1([{ id: 'kyrios', v: 6, s: -1, q: 1 }], { zone: 'jatim' });
  o.items[0].name = 'KYRIOS PREMIUM';
  const r = check(o);
  assert.deepEqual(r.bad, ['items[0].name']); assert.equal(r.ok, false);
});

test('produk / varian / sub / kit / modul yang tidak ada → unavailable (bukan diterima sebagai unverified)', () => {
  const mk = () => F.orderC1([{ id: 'kyrios', v: 6, s: -1, q: 1 }, { id: 'poel', v: 1, s: 1, q: 1 }, { id: 'vazratrack', v: 0, s: -1, q: 1, kit: { rail: 50, eu: 1, usb: 0 } },
    { id: 'cbx-1', type: 'cubix', title: 'CUBIX', sub: 'x', cfg: { mods: [{ k: 'ac' }, { k: 'ac' }] }, q: 1 }], { zone: 'jatim' });
  assert.equal(check(mk()).ok, true);
  const cases = [
    ['produk dihapus dari katalog', (items) => { items.splice(items.findIndex((p) => p.id === 'kyrios'), 1); }, null, 0, 'product'],
    ['produk dinonaktifkan', (items) => { items.find((p) => p.id === 'kyrios').status = 'arsip'; }, null, 0, 'product'],
    ['varian dihapus', (items) => { const k = items.find((p) => p.id === 'kyrios'); k.variants = k.variants.filter((v) => v.key !== 'Faux-BLACK'); }, null, 0, 'sel'],
    ['sub dihapus', null, (o) => { o.items[1].sel.sl = 'TIDAK-ADA'; }, 1, 'sel'],
    ['varian tanpa sub yang dibutuhkan', null, (o) => { o.items[1].sel.sl = null; }, 1, 'sel'],
    ['kit rel 70 cm', null, (o) => { o.items[2].sel.kit.rail = 70; }, 2, 'kit'],
    ['kit 11 soket', null, (o) => { o.items[2].sel.kit.eu = 11; }, 2, 'kit'],
    ['modul CUBIX tak dikenal', null, (o) => { o.items[3].sel.mods = ['ac', 'zz']; o.items[3].custom.mods = [{ k: 'ac' }, { k: 'zz' }]; }, 3, 'cubix']
  ];
  for (const [why, cat, fn, i, reason] of cases) {
    const o = mk(); if (fn) fn(o);
    assert.deepEqual(XOV.validate(o), [], why);
    const r = check(o, cat ? idxWith(cat) : F.IDX);
    assert.equal(r.ok, false, why);
    assert.deepEqual(r.unavailable.map((x) => [x.i, x.reason]), [[i, reason]], why);
  }
});

test('payload tidak lengkap → daftar kesalahan (400)', () => {
  const ok = F.orderC1([{ id: 'kyrios', v: 0, s: -1, q: 1 }, { id: 'cameo', v: 0, s: -1, q: 2 }], { zone: 'jatim' });
  assert.deepEqual(XOV.validate(ok), []);
  const cases = {
    ver: (o) => { delete o.ver; }, 'ver ': (o) => { o.ver = 'c9'; }, items: (o) => { o.items = []; }, expect: (o) => { delete o.expect; },
    'expect.items': (o) => { o.expect.items.pop(); }, 'expect.total': (o) => { o.expect.total = '1'; }, 'expect.shipping': (o) => { o.expect.shipping = -1; },
    'items[0].sel': (o) => { delete o.items[0].sel; }, 'items[1].sel ': (o) => { o.items[1].sel = { t: 'gratis' }; }, 'items[0].sel.pid': (o) => { o.items[0].sel.pid = ''; },
    'items[0].qty': (o) => { o.items[0].qty = 0; }, 'items[0].price': (o) => { o.items[0].price = 1; },
    'items[0].sel.vk': (o) => { o.items[0].sel.vk = 5; }, 'items[0] ': (o) => { o.items[0] = null; }, 'items[1]': (o) => { o.items[1].id = ''; }
  };
  for (const [want, fn] of Object.entries(cases)) {
    const o = clone(ok); fn(o);
    const err = XOV.validate(o);
    assert.ok(err.includes(want.trim()), `${want}: ${JSON.stringify(err)}`);
  }
  assert.deepEqual(XOV.validate(null), ['order']);
});

test('harga tidak berubah → ok; harga katalog publish naik/turun → perubahan item & total, rincian terbaru bisa disetujui', () => {
  const o = F.orderC1([{ id: 'kyrios', v: 6, s: -1, q: 2 }, { id: 'cameo', v: 0, s: -1, q: 1 }], { zone: 'jatim', install: true, promo: 'XIONCO10' });
  assert.equal(check(o).ok, true);
  const up = idxWith((items) => { items.find((p) => p.id === 'kyrios').variants.find((v) => v.key === 'Faux-BLACK').price += 100000; });
  const r = check(o, up);
  assert.equal(r.ok, false);
  assert.deepEqual(r.changes.find((c) => c.field === 'item'), { field: 'item', i: 0, from: 4668000, to: 4768000 });
  assert.deepEqual(r.changes.map((c) => c.field), ['item', 'subtotal', 'total'], 'diskon sudah maksimum → tidak berubah');
  const o2 = clone(o); o2.items.forEach((it, i) => { it.price = r.next.items[i]; });
  Object.assign(o2, { subtotal: r.next.subtotal, discount: r.next.discount, shipping: r.next.shipping, install: r.next.install, total: r.next.total });
  o2.expect = F.APP.orderExpect(o2);
  const r2 = check(o2, up);
  assert.equal(r2.ok, true); assert.equal(r2.status, 'verified'); assert.equal(r2.calc.total, r.next.total);
  const down = idxWith((items) => { items.find((p) => p.id === 'cameo').variants[0].price -= 50000; });
  const r3 = check(o, down);
  assert.equal(r3.ok, false); assert.equal(r3.next.total < o.expect.total, true);
});

test('angka browser dimanipulasi (harga, diskon, ongkir, pasang, promo palsu, total) → perubahan, bukan diterima', () => {
  const base = F.orderC1([{ id: 'kyrios', v: 0, s: -1, q: 1 }], { zone: 'sumatera', install: true });
  const tamper = {
    item: (o) => { setPrice(o, 0, 1000); },
    discount: (o) => { o.expect.discount = 500000; }, shipping: (o) => { o.expect.shipping = 0; }, install: (o) => { o.expect.install = 1; },
    total: (o) => { o.expect.total = 1; }, promo: (o) => { o.promo = 'PALSU'; o.expect.discount = 100000; }, zone: (o) => { o.address.zone = 'jabodetabek'; }
  };
  for (const [k, fn] of Object.entries(tamper)) {
    const o = clone(base); fn(o);
    const r = check(o);
    assert.equal(r.ok, false, k);
    assert.ok(r.changes.length > 0, k);
  }
  const p = clone(base); p.promo = 'PALSU'; p.expect.discount = 100000;
  assert.deepEqual(check(p).next.promo, { code: 'PALSU', ok: false });
});

test('keranjang campuran acak (400 pesanan: produk, kit, CUBIX, promo, zona, pasang) → verified & ok', () => {
  const r = rnd(11), ids = F.CAT.list.map((p) => p.id), zones = XCR.zones.map((z) => z.id);
  let n = 0;
  for (let i = 0; i < 400; i++) {
    const es = [];
    for (let j = 0, m = 1 + Math.floor(r() * 5); j < m; j++) {
      const p = F.CAT.byId[ids[Math.floor(r() * ids.length)]], nd = F.nodesOf(p), s = nd[Math.floor(r() * nd.length)];
      const e = { id: p.id, v: s.v, s: s.s, q: 1 + Math.floor(r() * 3) };
      if (p.id === XOC.KIT_ID) e.kit = { rail: [0, 50, 100][Math.floor(r() * 3)], eu: Math.floor(r() * 4), usb: 1 };
      es.push(e);
    }
    if (r() < 0.3) es.push({ id: 'cbx-' + i, type: 'cubix', cfg: { mods: [{ k: 'ac' }, { k: 'al' }, { k: 'ac' }] }, q: 1 });
    const o = F.orderC1(es, { zone: zones[Math.floor(r() * zones.length)], install: r() < 0.5, promo: ['', 'XIONCO10', 'WELCOME500'][i % 3] });
    if (!o.items.length) continue;
    assert.deepEqual(XOV.validate(o), []);
    const c = check(o);
    assert.equal(c.ok, true, `pesanan ${i}: ${JSON.stringify(c.changes)} ${JSON.stringify(c.unavailable)} ${c.bad}`);
    assert.equal(c.status, 'verified');
    n++;
  }
  assert.ok(n > 380);
});

test('snapshot: rincian per item, promo, ongkir, pasang, total, versi katalog (sha256) & kalkulator, waktu, persetujuan', () => {
  const o = F.orderC1([{ id: 'kyrios', v: 6, s: -1, q: 2 }, { id: 'kyrios', v: 6, s: -1, q: 1, pc: PC }, { id: 'vazratrack', v: 0, s: -1, q: 1, kit: { rail: 100, eu: 2, usb: 1 } }],
    { zone: 'jatim', install: true, promo: 'XIONCO10' });
  o.accepted = { from: 123 };
  const r = check(o), at = '2026-12-17T06:00:00.000Z';
  const s = XOV.snapshot(o, r, { at, index: F.IDX, rules: XCR });
  const sha = require('crypto').createHash('sha256').update(F.DOC_BUF).digest('hex');
  assert.deepEqual(s.catalog, { sha256: sha, bytes: F.DOC_BUF.length, products: F.CAT.list.length, source: 'static' });
  assert.equal(s.master, null, 'tanpa harga master');
  assert.deepEqual(s.calc, { verify: 'd2', index: 'xpi2', rules: XOV.rulesHash(XCR) });
  assert.match(s.calc.rules, /^fnv1a:[0-9a-f]{8}$/);
  assert.equal(s.at, at);
  assert.deepEqual(s.items[0], { i: 0, kind: 'product', name: 'KYRIOS', qty: 2, status: 'verified', reason: null, pid: 'kyrios', vk: 'Faux-BLACK', sl: null, label: 'Faux leather · Black', src: 'static', base: 4668000, adds: [], unit: 4668000, line: 9336000 });
  assert.deepEqual(s.items[1].adds, [{ t: 'dims', w: 210.6, d: 85, w0: 195, d0: 85, f: 210.6 / 195 }]);
  assert.equal(s.items[1].status, 'unverified');
  assert.deepEqual(s.items[2].kit, { rail: 100, eu: 2, usb: 1 });
  assert.deepEqual(s.promo, { code: 'XIONCO10', ok: true, base: r.next.base, disc: r.next.discount, rule: { code: 'XIONCO10', pct: 10, max: 1500000, off: null, min: null } });
  assert.deepEqual([s.shipping, s.install], [{ zone: 'jatim', cost: 750000 }, { on: true, cost: 250000 }]);
  assert.deepEqual([s.subtotal, s.discount, s.total, s.verified, s.accepted], [r.next.subtotal, r.next.discount, r.next.total, false, { from: 123 }]);
  assert.equal(s.items.reduce((n, x) => n + x.line, 0), s.subtotal);
  assert.notEqual(XOV.rulesHash(Object.assign({}, XCR, { install: { cost: 1 } })), s.calc.rules, 'aturan checkout berubah → versi aturan berubah');
});

test('ID pesanan: pola server, acak 6 karakter; 200.000 ID pada milidetik yang sama → tabrakan sesuai peluang 36^6 (bentrok tetap ditangani server: 409 duplikat → ID baru)', () => {
  const seen = new Set(), real = Date.now;
  Date.now = () => 1797480000000;   // semua pada milidetik yang sama (kasus terburuk)
  try { for (let i = 0; i < 200000; i++) seen.add(F.APP.orderId()); } finally { Date.now = real; }
  const lost = 200000 - seen.size;   // harapan ≈ n²/(2·36^6) ≈ 9,2
  assert.ok(lost < 60, 'tabrakan ' + lost);
  const id = F.APP.orderId();
  assert.match(id, /^XC-[A-Z0-9]{4,16}$/);
  assert.equal(id.length, 17);
  Date.now = () => 1797480000001;
  try { for (let i = 0; i < 2000; i++) assert.notEqual(F.APP.orderId(), F.APP.orderId()); } finally { Date.now = real; }
});
