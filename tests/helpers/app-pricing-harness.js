/* Harness — menjalankan fungsi harga ASLI v5/js/app.js (dipotong dari sumbernya, bukan disalin) di vm,
   dengan katalog & XPAY yang diberikan. Dipakai parity test shared/order-calc.js.
   Bila formula di app.js berubah, parity test ikut gagal → formula browser & server tidak bisa diam-diam berbeda. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');
const APP = fs.readFileSync(path.join(ROOT, 'v5/js/app.js'), 'utf8').replace(/\r\n/g, '\n');

function block(start) {
  const i = APP.indexOf(start); if (i < 0) throw new Error('tidak ada di app.js: ' + start);
  let k = APP.indexOf('{', i), d = 0, e = k;
  for (; e < APP.length; e++) { if (APP[e] === '{') d++; else if (APP[e] === '}') { d--; if (!d) break; } }
  let end = e + 1; if (APP[end] === ';') end++;
  return APP.slice(i, end);
}
const lineOf = (start) => { const i = APP.indexOf(start); if (i < 0) throw new Error('tidak ada di app.js: ' + start); return APP.slice(i, APP.indexOf('\n', i)); };

const PIECES = [
  lineOf('  var vsel = {};'), lineOf('  var subDef = function (v)'), block('  function selOf(p) {'),
  lineOf("  var KIT_ID = 'vazratrack'"), lineOf('  function kitOf(p)'), lineOf('  function kitVar(p, re)'), lineOf('  function kitVs(p)'),
  block('  function kitCur(p, k) {'), block('  function cur(p, s) {'),
  lineOf('  function cbxPilLab(p, v, pil)'),
  block('  function pcPrice(base, pc) {'), lineOf('  function pcLabel(pc)'), lineOf('  function customUnit(cfg, fallback)'),
  block('  function line(e) {'),
  lineOf('  var lineWarned = false;'), lineOf('  function safeLine(e)'), lineOf('  function sumOf(lines)'),
  lineOf('  var svgM = function (body)'), block('  var CBX = {'), lineOf('  var CBX_PACK = ['), lineOf('  var cbxProd = function (k)'), lineOf('  var cbxUnit = function (k)'),
  block('  function cbxPrice(c) {'),
  lineOf('  function coLines()'), lineOf('  function coAddr()'), lineOf('  function coZone()'), block('  function coCalc() {'),
  // Tahap C — payload pesanan
  lineOf("  var ORDER_VER = 'c1';"), block('  function orderId() {'), block('  function lineSel(l) {'), lineOf('  function orderExpect(o)'), lineOf('  var orderBody = function (o)')
];

/** app(byId, { XPAY, XC }) → { line, cur, kitCur, pcPrice, cbxPrice, coCalc(items, form) } */
function app(byId, opt) {
  opt = opt || {};
  const ctx = {
    byId, XPAY: opt.XPAY, I18N: null, console: { warn() {} },
    T: (s, v) => String(s == null ? '' : s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)),
    L: (o) => (!o ? '' : o.l), me: () => null,
    coState: { items: [], form: {}, install: false, promo: '' }, window: {}, crypto: require('crypto').webcrypto, Uint8Array, Uint32Array, Date, Math, JSON
  };
  if (opt.XC) { ctx.window.XC = opt.XC; ctx.XC = opt.XC; }
  vm.createContext(ctx);
  vm.runInContext(PIECES.join('\n') + '\nthis.api = { line: line, cur: cur, kitCur: kitCur, pcPrice: pcPrice, cbxPrice: cbxPrice, coCalc: coCalc, CBX: CBX, CBX_PACK: CBX_PACK, ORDER_VER: ORDER_VER, orderId: orderId, lineSel: lineSel, orderExpect: orderExpect, orderBody: orderBody };', ctx);
  const api = ctx.api;
  api.calc = (items, form) => { ctx.coState.items = items; ctx.coState.form = { zone: form.zone }; ctx.coState.install = !!form.install; ctx.coState.promo = form.promo || ''; return api.coCalc(); };
  return api;
}

/** custom-spec.js asli (Customize Studio) di vm → XC dengan pricing.json, untuk faktor logam Sesuaikan ukuran */
function customSpec(pricing) {
  const ctx = { window: {}, console };
  ctx.self = ctx.window;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'v5/js/custom-spec.js'), 'utf8'), ctx);
  const XC = ctx.window.XC;
  if (pricing && XC.setPricing) XC.setPricing(JSON.parse(JSON.stringify(pricing)));
  return XC;
}

module.exports = { app, customSpec, ROOT };
