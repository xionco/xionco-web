/* v10 — integrasi harga: aturan ongkir & rakit bersama (shared/checkout-rules-v10.js), verifikasi pesanan payload 'c2',
   nama lampu halaman = nama indeks server, skrip bersama dimuat di v10/index.html.   Jalankan: node --test tests/ */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
const XOV = require('../shared/order-verify.js');
const XCN = require('../shared/catalog-norm.js');
const XCR = require('../shared/checkout-rules.js');
const XCR10 = require('../shared/checkout-rules-v10.js');
const F = require('./helpers/order-fixtures.js');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const clone = (o) => JSON.parse(JSON.stringify(o));
function payOf(src) {
  const w = { XCR10, location: { search: '' } }; w.window = w; vm.createContext(w);
  vm.runInContext(read('v10/js/kargo.js'), w); vm.runInContext(src, w);
  return w.XPAY;
}
const PAY = payOf(read('v10/js/pay.js'));
const KOTA = ['Kota Jakarta Barat', 'Kota Adm. Jakarta Selatan', 'Kota Tangerang Selatan', 'Kota Jakarta Pusat', 'Kota Depok', 'Kabupaten Bogor', 'Kab. Bekasi', 'Kepulauan Seribu', 'constructor', ''];
const ADDR = KOTA.map((k) => ({ zone: 'jabodetabek', city: k, region: { kota: k, kec: 'Uji' } })).concat([
  { zone: 'jatim', city: 'Kota Surabaya', region: { kota: 'Kota Surabaya', kec: 'Gubeng' } }, { zone: 'timur', city: 'Kota Ambon' }, { zone: 'jabodetabek', city: 'Bekasi' }]);

/** pesanan v10: item, sel, promo dari fungsi asli halaman; ongkir & rakit dari XPAY v10 */
function order(entries, addr, form) {
  form = form || {};
  const o = F.orderC1(entries, { zone: addr.zone, promo: form.promo }), lines = o.items.map((it) => {
    const made = !!(it.custom || it.quote); return { id: it.id, q: it.qty, custom: made, sofa: !!(made && !it.quote && it.custom.sub === 'sofa') }; });
  const sh = PAY.ship(lines, addr), rk = PAY.rakit(lines, addr);
  o.ver = 'c2'; o.address = clone(addr); o.shipping = sh.cost; o.install = form.install && rk ? rk.cost : 0;
  o.total = o.subtotal - o.discount + (o.shipping || 0) + o.install;
  Object.assign(o.expect, { shipping: o.shipping, install: o.install, total: o.total });
  return clone(o);
}
const check = (o, ix) => XOV.check(o, { index: ix || F.IDX, rules: XCR10 });

test('pay.js v10 = pay.js asli (113be47e) untuk ongkir, rakit, promo', (t) => {
  let old; try { old = payOf(execFileSync('git', ['show', '113be47e:v10/js/pay.js'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })); } catch (e) { return t.skip('riwayat git tidak lengkap'); }
  for (const k of ['methods', 'zones', 'ongkir', 'install', 'promos', 'production']) assert.deepEqual(clone(PAY[k]), clone(old[k]), k);
  for (const p of F.CAT.list) for (const a of ADDR.filter((x) => x.city !== 'constructor')) for (const q of [1, 9]) {
    const l = [{ id: p.id, q }, { id: 'poel', q: 1 }];
    assert.deepEqual(clone(PAY.ship(l, a)), clone(old.ship(l, a)), p.id + ' ' + a.city);
    assert.deepEqual(clone(PAY.rakit(l, a)), clone(old.rakit(l, a)));
  }
});

test('setiap produk × varian: pesanan v10 diverifikasi server dengan nama, harga, ongkir & rakit yang sama', () => {
  let n = 0, i = 0;
  for (const p of F.CAT.list) for (const s of F.nodesOf(p)) {
    const e = { id: p.id, v: s.v, s: s.s, q: 2 }; if (p.id === 'vazratrack') e.kit = { rail: 100, eu: 1, usb: 1 };
    const a = ADDR[i++ % ADDR.length], o = order([e], a, { install: true, promo: i % 2 ? 'XIONCO10' : '' });
    if (!o.items.length) continue;
    assert.deepEqual(XOV.validate(o), [], p.id);
    const r = check(o);
    assert.equal(r.ok, true, `${p.id} ${a.city} ${JSON.stringify(r.changes)} ${r.bad}`); assert.equal(r.status, 'verified'); n++;
  }
  assert.ok(n > 1500, 'kasus ' + n);
});

test('ongkir / rakit / wilayah dimanipulasi → ditolak dengan angka server; c1 tetap memakai aturan v5', () => {
  const jb = ADDR[0], o = order([{ id: 'kyrios', v: 0, s: -1, q: 1 }, { id: 'poel', v: 0, s: 0, q: 2 }], jb, { install: true });
  assert.equal(o.shipping, 75000 + 2 * 25000); assert.equal(o.install, 100000);
  const cheap = clone(o); cheap.expect.shipping = 0; cheap.expect.total -= o.shipping;
  const r = check(cheap); assert.equal(r.ok, false); assert.equal(r.next.shipping, 125000); assert.equal(r.next.total, o.total);
  const inst = clone(o); inst.expect.install = 1; inst.expect.total -= 99999;
  assert.equal(check(inst).next.install, 100000);
  const far = clone(o); far.address = clone(ADDR.find((a) => a.zone === 'jatim'));
  assert.deepEqual([check(far).next.shipping, check(far).next.install, check(far).next.shipWhy], [null, 0, 'kargo']);
  for (const address of [null, 'x', {}, { zone: 'jabodetabek', region: 'x' }]) { const b = clone(o); b.address = address; assert.equal(check(b).next.shipping, null); }
  assert.deepEqual(XOV.validate(Object.assign(clone(o), { ver: 'c3' })), ['ver']);
  const c1 = F.orderC1([{ id: 'kyrios', v: 0, s: -1, q: 1 }], { zone: 'jatim', install: true });
  assert.equal(XOV.check(c1, { index: F.IDX, rules: XCR }).ok, true);
});

test('snapshot v10 mencatat zona & alasan ongkir', () => {
  const o = order([{ id: 'kyrios', v: 0, s: -1, q: 1 }], ADDR[4]), r = check(o);
  const s = XOV.snapshot(o, r, { at: 't', index: F.IDX, rules: XCR10 });
  assert.deepEqual(s.shipping, { zone: 'jabodetabek', cost: 150000, zona: 3, why: null }); assert.equal(s.verified, true);
  assert.notEqual(s.calc.rules, XOV.rulesHash(XCR));
});

test('nama produk di halaman v5 & v10 (normCatalog asli) = nama di indeks harga — termasuk lampu; harga K40 ikut master', () => {
  for (const v of ['v5', 'v10']) {
    const s = read(v + '/js/app.js'), ctx = { XCN }; vm.createContext(ctx);
    vm.runInContext(s.slice(s.indexOf('  var isLamp = XCN'), s.indexOf('  XV.PRODUCTS = mirrorsLast(normCatalog')).replace(/^ {2}function warTxt.*$/m, '') + '\nthis.norm = normCatalog;', ctx);
    const list = ctx.norm(clone(F.DOC.items).filter((p) => p.status === 'aktif'));
    for (const p of list) assert.equal((F.IDX.product(p.id) || {}).name, p.name, v + ' ' + p.id);
    assert.equal(list.find((p) => p.id === 'aether-k40').price, 356400);
  }
  assert.equal(F.IDX.product('aether').name, 'AETHER CLOUD - K60');
  assert.equal(F.IDX.master({ 6: 400000 }).sel('aether-k40', null, null).price, 400000);
});

test('v10/index.html memuat skrip harga bersama dalam urutan yang benar; checkout memakai payload c2', () => {
  const html = read('v10/index.html'), at = (s) => { const i = html.indexOf(s + '"'); assert.ok(i > 0, s); return i; };
  const seq = ['../shared/catalog-norm.js', '../shared/price-calc.js', '../shared/master-price.js', '../shared/db.js', '../shared/checkout-rules.js', '../shared/checkout-rules-v10.js', 'js/pay.js', 'js/track.js', 'js/app.js'].map(at);
  assert.deepEqual(seq, seq.slice().sort((a, b) => a - b));
  const app = read('v10/js/app.js');
  assert.match(app, /var ORDER_VER = 'c2';/);
  assert.equal(app.match(/^ {2}(cleanBag|renderBag)\(\);/gm).length, 1, 'tas digambar pertama kali hanya di akhir berkas');
});

test('alamat aset v10 benar saat situs dibuka di "/" (deploy) maupun "/v10/" (lokal, Cloudflare)', () => {
  for (const [f, tail] of [['texlib', ''], ['parts', 'assets/library/polyhaven/throw_pillows_01/']]) {
    const m = read(`v10/js/${f}.js`).match(/s\.replace\((\/.*\.js\.\*\$\/), '([^']*)'\)/);
    assert.ok(m, f);
    const re = new Function('return ' + m[1])();
    for (const base of ['', 'v10/']) assert.equal(`https://situs.test/${base}js/${f}.js?v=1`.replace(re, m[2]), 'https://situs.test/' + tail, f + ' ' + base);
  }
  assert.equal('https://situs.test/checkpoints/a1/js/texlib.js'.replace(new Function('return ' + read('v10/js/texlib.js').match(/s\.replace\((\/.*\.js\.\*\$\/)/)[1])(), ''), 'https://situs.test/');
});
