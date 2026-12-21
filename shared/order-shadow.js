/* ==========================================================================
   XIONCO — Shadow calculation pesanan (Tahap B server-side price validation, 16-12-2026)
   Menghitung ulang pesanan yang dikirim browser dengan shared/order-calc.js + shared/checkout-rules.js,
   lalu mencatat selisih per item & per komponen. TIDAK authoritative: tidak mengubah total, status, nominal pelanggan,
   atau nilai Meta CAPI. Hasilnya hanya disimpan di funnel_order.data.server.shadow untuk dianalisis.

   Payload sekarang belum membawa pilihan terstruktur (sel — Tahap C), jadi varian ditebak dari label teks.
   Yang tidak bisa dipastikan TIDAK ditebak harganya:
     quote           penawaran produksi (perlu server penawaran)              → unsupported
     custom          desain Customize Studio (formula custom-spec di browser)   → unsupported
     metal           Sesuaikan ukuran dengan ganti warna logam (Tahap D)        → unsupported
     label           label varian tidak cocok / ambigu dengan harga berbeda     → unresolved
   Sesuaikan ukuran tanpa ganti logam dihitung dengan w0/d0 DARI BROWSER → ditandai trust: 'client-dims' (Tahap D: dari server).

   API: window.XOS (di Node: module.exports)
     shadow(order, { catalog, rules, features }) → { status, items[], sum{}, clientArith, notes[] }
       catalog  hasil XOC.prepare(products.json)  ·  rules  shared/checkout-rules.js  ·  features  isi data/features.json (opsional)
     status: match | mismatch | partial | invalid | skipped
   ========================================================================== */
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('./order-calc.js') : root.XOC);
  if (node) module.exports = api;
  else root.XOS = api;
})(typeof self !== 'undefined' ? self : this, function (XOC) {
  'use strict';
  var VERSION = 'B1';
  var MAX_ITEMS = 200, MAX_QTY = 999;
  var num = function (x) { return typeof x === 'number' && isFinite(x) ? x : null; };
  // hanya teks / angka yang dipakai sebagai ID (objek dari JSON tidak pernah diubah jadi teks)
  var sid = function (x) { return typeof x === 'string' ? x.slice(0, 80) : typeof x === 'number' && isFinite(x) ? String(x) : ''; };
  var cmp = function (client, server) { return { client: client, server: server, diff: client == null || server == null ? null : client - server }; };

  /* label varian browser → { v, s }. Label = [grup] · varian [· sub] [· bantal …] [· W … · D … cm · logam]. Grup bisa diterjemahkan UI → dicocokkan dari belakang. */
  function resolveSel(p, label, adjust) {
    var vs = p.variants || [];
    if (!vs.length) return { sel: { v: -1, s: -1 } };
    var lab = typeof label === 'string' ? label : '';
    if (adjust) lab = lab.replace(/(?:^| · )W \d+(?:\.\d+)? · D \d+(?:\.\d+)? cm(?: · [^·]*)?$/, '');
    var tries = [lab], k = lab.lastIndexOf(' · ');
    if (k > 0) tries.push(lab.slice(0, k));   // CUBIX: label warna bantal di akhir (tidak memengaruhi harga)
    var nodes = [];
    vs.forEach(function (v, vi) {
      var subs = v.subs || [], head = [v.group, v.label].filter(Boolean).join(' · ');
      if (subs.length) subs.forEach(function (sb, si) { nodes.push({ v: vi, s: si, full: head + ' · ' + sb.label, core: v.label + ' · ' + sb.label }); });
      else nodes.push({ v: vi, s: -1, full: head, core: String(v.label) });
    });
    // 1) label lengkap (grup asli) · 2) akhiran tanpa grup (grup diterjemahkan UI) — ambigu dengan harga berbeda = tidak ditebak
    for (var t = 0; t < tries.length * 2; t++) {
      var want = tries[t % tries.length], exact = t < tries.length, hits = [];
      nodes.forEach(function (n) { if (exact ? want === n.full : (want === n.core || want.slice(-(n.core.length + 3)) === ' · ' + n.core)) hits.push(n); });
      if (hits.length === 1) return { sel: { v: hits[0].v, s: hits[0].s } };
      if (hits.length > 1) {
        var prices = hits.map(function (n) { return XOC.cur(p, n).price; });
        if (prices.every(function (x) { return x === prices[0]; })) return { sel: { v: hits[0].v, s: hits[0].s }, ambiguous: hits.length };
        return { unresolved: 'ambiguous' };
      }
    }
    return { unresolved: 'label' };
  }
  // kit VAZRA: konfigurasi hanya ada di label "PW 100 cm · 2 × PWS EU · 1 × PWS USB" (rel kosong = "Tanpa rel" / terjemahan)
  function kitOfLabel(label) {
    var s = typeof label === 'string' ? label : '', m = function (re) { var x = s.match(re); return x ? +x[1] : 0; };
    var rail = m(/PW (\d+) cm/);
    if (rail && rail !== 50 && rail !== 100) return null;
    return { rail: rail, eu: m(/(\d+) × PWS EU/), usb: m(/(\d+) × PWS USB/) };
  }

  function item(it, i, cat) {
    var o = { i: i, id: it ? sid(it.id) || null : null, q: it ? it.qty : null, client: it ? num(it.price) : null, server: null, diff: null, status: null };
    var done = function (status, reason) { o.status = status; if (reason) o.reason = reason; return o; };
    if (!it || typeof it !== 'object') return done('invalid', 'item');
    if (!(Number.isInteger(it.qty) && it.qty >= 1 && it.qty <= MAX_QTY)) return done('invalid', 'qty');
    if (o.client == null) return done('invalid', 'price');
    if (it.quote) return done('unsupported', 'quote');
    var id = sid(it.id), unit = null;
    if (it.custom && Array.isArray(it.custom.mods) && /^cbx-/.test(id)) {
      var cp = XOC.cbxPrice(it.custom, cat.byId);
      if (cp.invalid || !cp.total) return done('invalid', 'cubix');
      unit = cp.total;
    } else if (it.custom) {
      return done('unsupported', 'custom');
    } else {
      var p = cat.byId[id];
      if (!p) return done('unresolved', 'product');
      var e = { id: p.id, v: -1, s: -1, q: it.qty };
      if (p.id === XOC.KIT_ID) {
        var kit = kitOfLabel(it.variant);
        if (!kit) return done('unresolved', 'kit');
        e.v = 0; e.kit = kit;
      } else {
        var r = resolveSel(p, it.variant, it.adjust);
        if (r.unresolved) return done('unresolved', r.unresolved);
        e.v = r.sel.v; e.s = r.sel.s;
        if (r.ambiguous) o.ambiguous = r.ambiguous;
      }
      var a = it.adjust;
      if (a) {
        if (typeof a !== 'object' || [a.w, a.d, a.w0, a.d0].some(function (x) { return !(typeof x === 'number' && isFinite(x) && x > 0); })) return done('invalid', 'adjust');
        if (a.metal !== a.metal0) return done('unsupported', 'metal');
        e.pc = { w: a.w, d: a.d, w0: a.w0, d0: a.d0, metal: a.metal, metal0: a.metal0 };
        o.trust = 'client-dims';
      }
      var ln = XOC.line(e, { byId: cat.byId });
      if (!ln) return done('unresolved', 'price');
      unit = ln.unit;
    }
    o.server = unit; o.diff = o.client - unit;
    return done(o.diff === 0 ? 'match' : 'mismatch');
  }

  function shadow(order, opt) {
    opt = opt || {};
    var res = { v: VERSION, status: null, items: [], sum: null, clientArith: null, notes: [] };
    if (opt.features && opt.features.masterPrice) { res.status = 'skipped'; res.notes.push('masterPrice aktif — shadow memakai harga statis, dilewati'); return res; }
    var cat = opt.catalog, rules = opt.rules;
    if (!cat || !cat.byId || !rules) { res.status = 'skipped'; res.notes.push('katalog / aturan tidak tersedia'); return res; }
    var items = order && Array.isArray(order.items) ? order.items : null;
    if (!items || !items.length || items.length > MAX_ITEMS) { res.status = 'invalid'; res.notes.push('items'); return res; }
    res.items = items.map(function (it, i) { return item(it, i, cat); });

    // aritmetika browser sendiri (subtotal = Σ harga × qty, total = subtotal − diskon + ongkir + pasang)
    var cSub = num(order.subtotal), cDisc = num(order.discount) || 0, cShip = order.shipping == null ? null : num(order.shipping), cInst = num(order.install) || 0, cTot = num(order.total);
    var cSum = items.reduce(function (n, it) { return n + (it && num(it.price) != null && Number.isInteger(it.qty) ? it.price * it.qty : NaN); }, 0);
    res.clientArith = cSub === cSum && cTot === cSub - cDisc + (cShip || 0) + cInst;

    var complete = res.items.every(function (x) { return x.status === 'match' || x.status === 'mismatch'; });
    var sSub = complete ? res.items.reduce(function (n, x) { return n + x.server * x.q; }, 0) : null;
    var zone = order.address && order.address.zone, z = (rules.zones || []).filter(function (x) { return x.id === zone; })[0] || null;
    var sShip = z ? z.cost : null, sInst = cInst > 0 ? rules.install.cost : 0;
    var sDisc = null;
    if (complete) {
      var base = res.items.reduce(function (n, x, i) { return n + (items[i].quote ? 0 : x.server * x.q); }, 0);
      var pm = sid(order.promo) ? rules.promo(sid(order.promo), base) : null;
      sDisc = pm && pm.ok ? pm.disc : 0;
      if (order.promo && !(pm && pm.ok)) res.notes.push('promo tidak berlaku di server: ' + sid(order.promo).slice(0, 20));
    }
    if (!z) res.notes.push('zona tidak dikenal: ' + sid(zone).slice(0, 20));
    var sTot = complete ? sSub - sDisc + (sShip || 0) + sInst : null;
    res.sum = { subtotal: cmp(cSub, sSub), discount: cmp(cDisc, sDisc), shipping: cmp(cShip, sShip), install: cmp(cInst, sInst), total: cmp(cTot, sTot) };
    if (res.items.some(function (x) { return x.trust; })) res.notes.push('Sesuaikan ukuran: w0/d0 dari browser (belum diverifikasi — Tahap D)');

    var bad = res.items.some(function (x) { return x.status === 'invalid'; });
    if (bad) res.status = 'invalid';
    else if (!complete) res.status = 'partial';
    else {
      var keys = Object.keys(res.sum), same = keys.every(function (k) { return res.sum[k].client === res.sum[k].server; });
      res.status = same && res.items.every(function (x) { return x.status === 'match'; }) ? 'match' : 'mismatch';
    }
    return res;
  }
  return { VERSION: VERSION, shadow: shadow, resolveSel: resolveSel, kitOfLabel: kitOfLabel };
});
