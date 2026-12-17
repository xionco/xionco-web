/* ==========================================================================
   XIONCO — Verifikasi pesanan checkout v5 (Tahap C server-side price validation, 17-12-2026)
   Dipakai /api/order di worker (worker/funnel.js) & server lokal (tools/funnel.js) untuk payload ver 'c1':
     order.items[i].sel   identitas stabil item (produk + kunci varian + label sub, kit, CUBIX, ukuran, penawaran, custom)
     order.expect         angka yang dilihat pembeli { items[], subtotal, discount, shipping, install, total }
   Server menghitung ulang dari katalog publish dengan shared/order-calc.js + shared/checkout-rules.js (formula sama dengan browser).
   Item yang belum bisa dihitung server TIDAK ditebak: status 'unverified' + alasan, angkanya dibawa dari expect hanya sebagai
   "angka yang disetujui pembeli" (bukan hasil hitung server). Bukan enforcement penuh (Tahap E).

   API: window.XOV (di Node: module.exports)
     validate(order)                         → [] | daftar kesalahan payload (400)
     check(order, { catalog, rules, features }) → { ok, status: 'verified'|'partial', items[], next{}, changes[], calc|null }
       ok false = expect ≠ next → 409 price_changed (pembeli harus menyetujui next)
   ========================================================================== */
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('./order-calc.js') : root.XOC);
  if (node) module.exports = api;
  else root.XOV = api;
})(typeof self !== 'undefined' ? self : this, function (XOC) {
  'use strict';
  var VER = 'c1', MAX_ITEMS = 200, MAX_QTY = 999, KIT_RAIL = [0, 50, 100];
  var TYPES = { product: 1, kit: 1, cubix: 1, quote: 1, custom: 1 };
  var own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  var isObj = function (x) { return !!x && typeof x === 'object' && !Array.isArray(x); };
  var money = function (x) { return typeof x === 'number' && isFinite(x) && x >= 0; };
  var txt = function (x, n) { return typeof x === 'string' && x.length > 0 && x.length <= (n || 120); };
  var int = function (x, a, b) { return Number.isInteger(x) && x >= a && x <= b; };

  /* bentuk payload — ver 'c1' wajib lengkap; ketidaklengkapan = kesalahan browser/rekayasa, bukan "harga berubah" */
  function validate(o) {
    var err = [];
    if (!isObj(o)) return ['order'];
    if (o.ver !== VER) err.push('ver');
    var items = o.items, ex = o.expect;
    if (!Array.isArray(items) || !items.length || items.length > MAX_ITEMS) return err.concat('items');
    if (!isObj(ex)) return err.concat('expect');
    if (!Array.isArray(ex.items) || ex.items.length !== items.length || !ex.items.every(money)) err.push('expect.items');
    ['subtotal', 'discount', 'install', 'total'].forEach(function (k) { if (!money(ex[k])) err.push('expect.' + k); });
    if (!(ex.shipping === null || money(ex.shipping))) err.push('expect.shipping');
    items.forEach(function (it, i) {
      var p = 'items[' + i + ']';
      if (!isObj(it)) { err.push(p); return; }
      if (!int(it.qty, 1, MAX_QTY)) err.push(p + '.qty');
      if (!money(it.price) || (Array.isArray(ex.items) && it.price !== ex.items[i])) err.push(p + '.price');
      var s = it.sel;
      if (!isObj(s) || !own(TYPES, s.t)) { err.push(p + '.sel'); return; }
      if ((s.t === 'product' || s.t === 'kit') && !txt(s.pid, 80)) err.push(p + '.sel.pid');
      if (s.t === 'product' && ((s.vk != null && !txt(s.vk)) || (s.sl != null && !txt(s.sl)))) err.push(p + '.sel.vk');
      if (s.t === 'product' && s.pc != null && !isObj(s.pc)) err.push(p + '.sel.pc');
      if (s.t === 'kit' && !isObj(s.kit)) err.push(p + '.sel.kit');
      if (s.t === 'cubix' && (!Array.isArray(s.mods) || !s.mods.length || s.mods.length > 60 || !s.mods.every(function (k) { return txt(k, 8); }))) err.push(p + '.sel.mods');
      if (s.t === 'quote' && !txt(s.code, 40)) err.push(p + '.sel.code');
    });
    return err;
  }

  /* satu item → { status: 'verified', unit } | { status: 'unverified', reason, base? } */
  function item(it, cat) {
    var s = it.sel, by = cat.byId, u = function (reason, extra) { var r = { status: 'unverified', reason: reason }; for (var k in extra || {}) r[k] = extra[k]; return r; };
    if (s.t === 'quote') return u('quote');      // tagihan penawaran dihitung server penawaran, belum terhubung ke /api/order
    if (s.t === 'custom') return u('custom');    // formula Customize Studio hanya ada di browser (custom-spec.js)
    if (s.t === 'cubix') {
      if (!s.mods.every(function (k) { return own(XOC.CBX_MOD, k); })) return u('cubix');
      var cp = XOC.cbxPrice({ mods: s.mods.map(function (k) { return { k: k }; }) }, by);
      return cp.invalid || !cp.total ? u('cubix') : { status: 'verified', unit: cp.total };
    }
    if (s.t === 'kit') {
      var k = s.kit, kp = by[XOC.KIT_ID];
      if (s.pid !== XOC.KIT_ID || !kp || KIT_RAIL.indexOf(k.rail) < 0 || !int(k.eu, 0, XOC.KIT_MAX) || !int(k.usb, 0, XOC.KIT_MAX)) return u('kit');
      var kc = XOC.kitCur(kp, k);
      return kc.price > 0 ? { status: 'verified', unit: kc.price } : u('kit');
    }
    var p = by[s.pid];
    if (!p) return u('product');
    if (p.id === XOC.KIT_ID) return u('kit');
    var sel = XOC.findSel(p, { vk: s.vk == null ? null : s.vk, sl: s.sl == null ? null : s.sl });
    if (!sel) return u('sel');
    var c = XOC.cur(p, sel);
    if (!(c.price > 0)) return u('sel');
    // Sesuaikan ukuran: w0/d0 (ukuran asal model) & faktor logam belum ada di server → Tahap D
    if (s.pc) return u(s.pc.metal !== s.pc.metal0 ? 'metal' : 'dims', { base: c.price });
    return { status: 'verified', unit: c.price };
  }

  function check(o, opt) {
    opt = opt || {};
    var cat = opt.catalog, rules = opt.rules, ex = o.expect, why = null;
    if (!cat || !cat.byId) why = 'catalog';
    else if (opt.features && opt.features.masterPrice) why = 'masterPrice';   // server memakai harga statis; harga master = tahap F
    var items = o.items.map(function (it, i) {
      var r = why ? { status: 'unverified', reason: why } : item(it, cat);
      r.i = i;
      r.expect = ex.items[i];
      r.unit = r.status === 'verified' ? r.unit : ex.items[i];   // unverified: angka yang disetujui pembeli, ditandai
      return r;
    });
    var q = function (i) { return o.items[i].qty; };
    var sub = items.reduce(function (n, x) { return n + x.unit * q(x.i); }, 0);
    var base = items.reduce(function (n, x) { return n + (o.items[x.i].sel.t === 'quote' ? 0 : x.unit * q(x.i)); }, 0);
    var code = typeof o.promo === 'string' ? o.promo : '';
    var pm = code ? rules.promo(code, base) : null, disc = pm && pm.ok ? pm.disc : 0;
    var zone = isObj(o.address) && typeof o.address.zone === 'string' ? o.address.zone : '';
    var z = (rules.zones || []).filter(function (x) { return x.id === zone; })[0] || null, ship = z ? z.cost : null;
    var inst = ex.install > 0 ? rules.install.cost : 0;   // pembeli memilih pasang = expect.install > 0
    var next = { items: items.map(function (x) { return x.unit; }), subtotal: sub, discount: disc, shipping: ship, install: inst, total: sub - disc + (ship || 0) + inst,
      promo: code ? { code: code, ok: !!(pm && pm.ok) } : null, zone: z ? z.id : null };
    var changes = [];
    items.forEach(function (x) { if (x.status === 'verified' && x.unit !== x.expect) changes.push({ field: 'item', i: x.i, from: x.expect, to: x.unit }); });
    ['subtotal', 'discount', 'shipping', 'install', 'total'].forEach(function (k) { if (ex[k] !== next[k]) changes.push({ field: k, from: ex[k], to: next[k] }); });
    var all = items.every(function (x) { return x.status === 'verified'; });
    return {
      ok: !changes.length, status: all ? 'verified' : 'partial', items: items, next: next, changes: changes,
      calc: all ? { subtotal: next.subtotal, discount: next.discount, shipping: next.shipping, install: next.install, total: next.total } : null,
      unverified: items.filter(function (x) { return x.status !== 'verified'; }).map(function (x) { return { i: x.i, reason: x.reason }; })
    };
  }
  return { VER: VER, validate: validate, check: check };
});
