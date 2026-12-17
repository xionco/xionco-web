/* Unit — Tahap C: identitas item (sel, dari lineSel() asli app.js), expect, verifikasi server (shared/order-verify.js), ID pesanan.
   Jalankan: node --test dengan pola tests/ (lihat README) */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const XOV = require('../shared/order-verify.js');
const XOC = require('../shared/order-calc.js');
const XCR = require('../shared/checkout-rules.js');
const F = require('./helpers/order-fixtures.js');

const clone = (o) => JSON.parse(JSON.stringify(o));
const check = (o, cat) => XOV.check(o, { catalog: cat || F.CAT, rules: XCR });
const rnd = (seed) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
/** katalog publish yang berubah setelah halaman browser dibuka */
function catalogWith(fn) { const doc = clone(F.DOC); fn(doc.items); return XOC.prepare(doc); }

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
    assert.equal(r.ok, true, `${p.id} ${JSON.stringify(r.changes)}`);
    assert.equal(r.status, 'verified');
    assert.equal(r.calc.total, o.expect.total);
    n++;
  }
  assert.ok(n > 1500, 'kasus ' + n);
});

test('sel tetap benar walau urutan varian/sub di katalog publish berubah (bukan indeks)', () => {
  const o = F.orderC1([{ id: 'kyrios', v: 8, s: -1, q: 1 }, { id: 'poel', v: 1, s: 3, q: 1 }, { id: 'geom', v: 2, s: 1, q: 1 }], { zone: 'jabar' });
  const cat = catalogWith((items) => items.forEach((p) => { if (p.variants) { p.variants.reverse(); p.variants.forEach((v) => v.subs && v.subs.reverse()); } }));
  const r = check(o, cat);
  assert.equal(r.ok, true, JSON.stringify(r.changes));
  assert.equal(r.status, 'verified');
});

test('kit (semua rel × soket), CUBIX (semua kombinasi modul), warna bantal → verified', () => {
  for (const rail of [0, 50, 100]) for (let eu = 0; eu <= 10; eu++) for (const usb of [0, 3, 10]) {
    if (!rail && !eu && !usb) continue;
    const o = F.orderC1([{ id: 'vazratrack', v: 0, s: -1, q: 1, kit: { rail, eu, usb } }], { zone: 'bali' });
    assert.deepEqual(o.items[0].sel, { t: 'kit', pid: 'vazratrack', kit: { rail, eu, usb } });
    assert.equal(check(o).status, 'verified');
    assert.equal(check(o).ok, true);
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

test('belum didukung tetap unverified (tidak ditebak): ukuran, ukuran + logam, penawaran, Customize, konfigurasi tak dikenal', () => {
  const pc = { id: 'kyrios', v: 6, s: -1, q: 1, pc: { w: 210.6, d: 85, w0: 195, d0: 85, metal: 'brass', metal0: 'brass' } };
  const o = F.orderC1([pc, Object.assign({}, pc, { pc: Object.assign({}, pc.pc, { metal: 'black' }) }), { id: 'q-1', type: 'quote', code: 'ABCD2345', title: 'Meja', sub: 'Meja', price: 9000000, q: 1 }, { id: 'kyrios', v: 0, s: -1, q: 1 }], { zone: 'jatim', promo: 'XIONCO10' });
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
  assert.equal(r.items[0].base, 4668000, 'harga dasar varian tetap diverifikasi sebagai informasi');
  assert.equal(r.items[3].status, 'verified');
  // sel tak dikenal → unverified (bukan memakai harga browser sebagai hasil server)
  for (const [sel, why] of [[{ t: 'product', pid: 'tidak-ada', vk: null, sl: null }, 'product'], [{ t: 'product', pid: 'kyrios', vk: 'PALSU', sl: null }, 'sel'], [{ t: 'product', pid: 'poel', vk: 'no-headboard', sl: null }, 'sel'],
    [{ t: 'kit', pid: 'vazratrack', kit: { rail: 70, eu: 0, usb: 0 } }, 'kit'], [{ t: 'kit', pid: 'vazratrack', kit: { rail: 50, eu: 11, usb: 0 } }, 'kit'], [{ t: 'product', pid: 'vazratrack', vk: null, sl: null }, 'kit'], [{ t: 'cubix', mods: ['ac', 'zz'] }, 'cubix']]) {
    const x = F.orderC1([{ id: 'kyrios', v: 0, s: -1, q: 1 }], { zone: 'jatim' }); x.items[0].sel = sel;
    const rr = check(x);
    assert.deepEqual([rr.status, rr.items[0].status, rr.items[0].reason, rr.items[0].unit], ['partial', 'unverified', why, x.expect.items[0]], JSON.stringify(sel));
  }
});

test('payload tidak lengkap / tidak konsisten → daftar kesalahan (400)', () => {
  const ok = F.orderC1([{ id: 'kyrios', v: 0, s: -1, q: 1 }, { id: 'cameo', v: 0, s: -1, q: 2 }], { zone: 'jatim' });
  assert.deepEqual(XOV.validate(ok), []);
  const cases = {
    ver: (o) => { delete o.ver; }, 'ver ': (o) => { o.ver = 'c9'; }, items: (o) => { o.items = []; }, expect: (o) => { delete o.expect; },
    'expect.items': (o) => { o.expect.items.pop(); }, 'expect.total': (o) => { o.expect.total = '1'; }, 'expect.shipping': (o) => { o.expect.shipping = -1; },
    'items[0].sel': (o) => { delete o.items[0].sel; }, 'items[1].sel ': (o) => { o.items[1].sel = { t: 'gratis' }; }, 'items[0].sel.pid': (o) => { o.items[0].sel.pid = ''; },
    'items[0].qty': (o) => { o.items[0].qty = 0; }, 'items[1].qty': (o) => { o.items[1].qty = 2.5; }, 'items[0].price': (o) => { o.items[0].price = 1; },
    'items[0].sel.vk': (o) => { o.items[0].sel.vk = 5; }, 'items[0].sel.kit': (o) => { o.items[0].sel = { t: 'kit', pid: 'vazratrack' }; },
    'items[0].sel.mods': (o) => { o.items[0].sel = { t: 'cubix', mods: [] }; }, 'items[0].sel.code': (o) => { o.items[0].sel = { t: 'quote' }; }, 'items[0] ': (o) => { o.items[0] = null; }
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
  const up = catalogWith((items) => { const k = items.find((p) => p.id === 'kyrios'); k.variants.find((v) => v.key === 'Faux-BLACK').price += 100000; });
  const r = check(o, up);
  assert.equal(r.ok, false);
  assert.deepEqual(r.changes.find((c) => c.field === 'item'), { field: 'item', i: 0, from: 4668000, to: 4768000 });
  assert.deepEqual(r.changes.map((c) => c.field), ['item', 'subtotal', 'total'], 'diskon sudah maksimum → tidak berubah');
  assert.equal(r.next.subtotal, o.expect.subtotal + 200000);
  // pembeli menyetujui → pesanan dikirim ulang dengan angka server → ok
  const o2 = clone(o); o2.items.forEach((it, i) => { it.price = r.next.items[i]; });
  Object.assign(o2, { subtotal: r.next.subtotal, discount: r.next.discount, shipping: r.next.shipping, install: r.next.install, total: r.next.total });
  o2.expect = F.APP.orderExpect(o2);
  const r2 = check(o2, up);
  assert.equal(r2.ok, true); assert.equal(r2.status, 'verified'); assert.equal(r2.calc.total, r.next.total);
  // turun
  const down = catalogWith((items) => { items.find((p) => p.id === 'cameo').variants[0].price -= 50000; });
  const r3 = check(o, down);
  assert.equal(r3.ok, false); assert.equal(r3.next.total < o.expect.total, true);
});

test('angka browser dimanipulasi (harga, diskon, ongkir, pasang, promo palsu, total) → perubahan, bukan diterima', () => {
  const base = F.orderC1([{ id: 'kyrios', v: 0, s: -1, q: 1 }], { zone: 'sumatera', install: true });
  const tamper = {
    item: (o) => { o.items[0].price = 1000; o.expect.items[0] = 1000; },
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

test('katalog tak tersedia / masterPrice aktif → semua item unverified, pesanan tidak diblokir, tanpa total server', () => {
  const o = F.orderC1([{ id: 'kyrios', v: 0, s: -1, q: 1 }], { zone: 'jatim' });
  for (const opt of [{ rules: XCR }, { catalog: F.CAT, rules: XCR, features: { masterPrice: true } }]) {
    const r = XOV.check(o, opt);
    assert.equal(r.ok, true); assert.equal(r.status, 'partial'); assert.equal(r.calc, null);
    assert.equal(r.items[0].reason, opt.catalog ? 'masterPrice' : 'catalog');
  }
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
    assert.equal(c.ok, true, `pesanan ${i}: ${JSON.stringify(c.changes)}`);
    assert.equal(c.status, 'verified');
    n++;
  }
  assert.ok(n > 380);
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
  // dua pesanan pada milidetik yang sama (kasus nyata): 2.000 percobaan pasangan tanpa tabrakan
  Date.now = () => 1797480000001;
  try { for (let i = 0; i < 2000; i++) assert.notEqual(F.APP.orderId(), F.APP.orderId()); } finally { Date.now = real; }
});
