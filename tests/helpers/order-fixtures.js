/* Pesanan buatan browser — disusun dengan fungsi harga ASLI app.js (harness) dan bentuk payload yang sama dengan coPlace().
   COPLACE_ITEMS = baris pemetaan item di app.js; test memastikan baris itu belum berubah (kalau berubah, fixture ini wajib disesuaikan). */
'use strict';
const H = require('./app-pricing-harness.js');
const legacy = require('../fixtures/legacy-pricing.js');
const XOC = require('../../shared/order-calc.js');
const XCN = require('../../shared/catalog-norm.js');

const DOC = require('../../data/products.json');
const XC = H.customSpec(require('../../data/pricing.json'));
const CAT = XOC.prepare(DOC);
CAT.list.forEach(XCN.nameLamp);   // nama lampu seperti di halaman (normCatalog di app.js)
const APP = H.app(CAT.byId, { XPAY: legacy().XPAY, XC });
// Tahap D — indeks harga dari katalog yang sama (cara build: tools/build-price-index.js)
const XPI = require('../../shared/price-index.js');
const BIX = require('../../tools/build-price-index.js');
const DOC_BUF = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'data', 'products.json'));
const IDX = XPI.open(BIX.make(DOC_BUF).index);
/** indeks dari katalog yang diubah fn(items) — { doc, buf, index (JSON), open } */
function catalogWith(fn) {
  const doc = JSON.parse(DOC_BUF.toString('utf8'));
  if (fn) fn(doc.items);
  const buf = Buffer.from(JSON.stringify(doc, null, 2) + '\n');
  const { index, text } = BIX.make(buf);
  return { doc, buf, index, text, open: XPI.open(index) };
}

/* Sejak 29 Des 2026 tidak ada harga aktif yang terkunci (semua mengikuti HIG). Mekanisme priceLock tetap didukung, jadi diuji dengan
   katalog tiruan: CAMEO terkunci penuh, SOMNO Ivory 90cm terkunci di harga lama. */
function lockSome(items) {
  const cameo = items.find((p) => p.id === 'cameo'), iv = items.find((p) => p.id === 'somno').variants.find((v) => v.key === 'Fabric-IVORY');
  cameo.variants.forEach((v) => { v.priceLock = true; v.priceLockReason = v.auto ? 'base_locked' : 'approved'; });
  [iv, iv.subs[0]].forEach((n) => { n.price = 20240000; n.priceLock = true; n.priceLockReason = 'typo'; });
}
const lockedCatalog = () => catalogWith(lockSome);

const COPLACE_ITEMS = "items: k.lines.map(function (l) { return { id: l.p.id, name: l.p.name, variant: l.c.label, qty: l.q, price: l.c.price, custom: l.custom ? l.e.cfg : undefined, adjust: l.e.pc || undefined, quote: l.quote ? l.e.code : undefined, quoteRef: l.ref }; }),";
let seq = 0;
/** entri tas → pesanan persis seperti coPlace (JSON, jadi undefined hilang) */
function orderOf(entries, form, extra) {
  form = form || {};
  const k = APP.calc(JSON.parse(JSON.stringify(entries)), form);
  const o = {
    id: 'XC-' + (Date.now() + seq++).toString(36).toUpperCase(), created: Date.now(), account: null,
    items: k.lines.map((l) => ({ id: l.p.id, name: l.p.name, variant: l.c.label, qty: l.q, price: l.c.price, custom: l.custom ? l.e.cfg : undefined, adjust: l.e.pc || undefined, quote: l.quote ? l.e.code : undefined, quoteRef: l.ref })),
    subtotal: k.sub, discount: k.disc || 0, promo: k.disc ? k.promo.code : undefined, shipping: k.ship, install: k.inst, total: k.total,
    customer: { name: 'Uji', phone: '081234567890', email: 'uji@example.test' },
    address: { name: 'Uji', address: 'Jl. Uji 1', city: 'Jakarta', zip: '12345', zone: form.zone },
    method: 'va', eta: '1–3 hari', src: { first: { utm_source: 'uji', at: 1 }, last: null }, status: 'pending'
  };
  if (form.c1) {   // payload Tahap C persis seperti coPlace(): sel dari lineSel() & expect dari orderExpect() asli app.js
    o.id = APP.orderId(); o.ver = APP.ORDER_VER;
    o.items.forEach((it, i) => { it.sel = APP.lineSel(k.lines[i]); });
    o.expect = APP.orderExpect(o);
  }
  return Object.assign(JSON.parse(JSON.stringify(o)), extra || {});
}
/** pesanan browser baru (ver c1) */
const orderC1 = (entries, form, extra) => orderOf(entries, Object.assign({}, form, { c1: true }), extra);
const nodesOf = (p) => {
  const out = [];
  if (!(p.variants || []).length) out.push({ v: -1, s: -1 });
  (p.variants || []).forEach((v, vi) => { if (!(v.subs || []).length) out.push({ v: vi, s: -1 }); (v.subs || []).forEach((s, si) => out.push({ v: vi, s: si })); });
  return out;
};
module.exports = { orderOf, orderC1, nodesOf, IDX, catalogWith, lockedCatalog, DOC_BUF, CAT, APP, XC, DOC, COPLACE_ITEMS };
