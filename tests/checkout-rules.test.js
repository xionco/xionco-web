/* Parity — shared/checkout-rules.js (XCR) & v5/js/pay.js baru vs window.XPAY lama (tests/fixtures/legacy-pricing.js).
   Jalankan: node --test tests/ */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const XCR = require('../shared/checkout-rules.js');
const legacy = require('./fixtures/legacy-pricing.js');

const ROOT = path.join(__dirname, '..');
const plain = (o) => JSON.parse(JSON.stringify(o));
/** pay.js baru di vm, dengan XCR seperti di browser */
function newXPAY() {
  const w = { XCR: require('../shared/checkout-rules.js') }; w.window = w; vm.createContext(w);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'v5/js/pay.js'), 'utf8'), w);
  return w.XPAY;
}
const CODES = ['XIONCO10', 'xionco10', '  XIONCO10 ', 'WELCOME500', 'welcome500', 'NOPE', '', null, undefined, 0, 'XIONCO'];
const SUBS = [0, 1, 99, 100, 4999999, 5000000, 5000001, 14999999, 15000000, 15000004, 15000005, 20000000, 123456789, -5, NaN, '6000000'];

test('data XPAY (metode, promo, ongkir, pasang, produksi) identik dengan pay.js lama', () => {
  const a = newXPAY(), b = legacy().XPAY;
  assert.deepEqual(plain(a), plain(b));
  for (const k of ['provider', 'methods', 'promos', 'zones', 'install', 'production']) assert.deepEqual(plain(a[k]), plain(b[k]), k);
  assert.equal(typeof a.pay, 'function'); assert.equal(typeof a.ready, 'function');
});

test('XCR berisi nilai yang sama dengan XPAY lama', () => {
  const b = legacy().XPAY;
  assert.deepEqual(plain(XCR.promos), plain(b.promos));
  assert.deepEqual(plain(XCR.zones), plain(b.zones));
  assert.deepEqual(plain(XCR.install), plain(b.install));
});

test('promo(code, sub): hasil identik untuk seluruh kombinasi kode × subtotal (termasuk batas min/maks & input aneh)', () => {
  const a = newXPAY(), b = legacy().XPAY;
  let n = 0;
  for (const c of CODES) for (const s of SUBS) {
    const ra = a.promo(c, s), rb = b.promo(c, s), rc = XCR.promo(c, s);
    assert.deepEqual(plain(ra), plain(rb), `${c} / ${s}`);
    assert.deepEqual(plain(rc), plain(rb), `XCR ${c} / ${s}`);
    n++;
  }
  assert.equal(n, CODES.length * SUBS.length);
});

test('XPAY.promos yang diganti tetap dipakai XPAY.promo (perilaku this.promos lama)', () => {
  const extra = [{ code: 'TES50', off: 50000, label: 'x' }];
  const a = newXPAY(), b = legacy().XPAY;
  a.promos = extra; b.promos = extra;
  assert.deepEqual(plain(a.promo('tes50', 100000)), plain(b.promo('tes50', 100000)));
  assert.deepEqual(plain(a.promo('XIONCO10', 100000)), plain(b.promo('XIONCO10', 100000)));
});

test('index.html memuat checkout-rules.js sebelum pay.js', () => {
  const html = fs.readFileSync(path.join(ROOT, 'v5/index.html'), 'utf8');
  const a = html.indexOf('../shared/checkout-rules.js'), b = html.indexOf('js/pay.js"');
  assert.ok(a > 0 && a < b);
});
