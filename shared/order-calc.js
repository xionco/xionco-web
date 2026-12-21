/* ==========================================================================
   XIONCO — Kalkulator pesanan (calon sumber kebenaran harga transaksi di server)
   Tahap A server-side price validation (16-12-2026): formula SAMA PERSIS dengan v5/js/app.js —
   cur(), kitCur(), pcPrice(), cbxPrice(), line(), coCalc() — dan dikunci parity test (tests/order-calc.test.js)
   yang menjalankan fungsi asli app.js di samping modul ini. Belum dipakai /api/order (Tahap B).

   Urutan katalog (sama dengan browser):
     produk aktif → harga master bila ada (shared/master-price.js → shared/price-calc.js) → normalisasi (shared/catalog-norm.js)
   Harga satu baris:
     produk      sub.price || varian.price || produk.price          (Final dari Price Calculator; priceLock / priceFrom / priceAdd sudah diterapkan)
     kit VAZRA   rel + EU × n + USB × n   (n 0–10)
     ukuran      round100(harga × w/w0 × d/d0 × fLogam + addLogam)  (fLogam/addLogam dari matPrice Customize)
     CUBIX       paket dulu (3 seater AC-AL-AC, 2 seater AC-AC), sisa modul per unit
     penawaran / custom   harga dari entri tas (BUKAN sumber tepercaya — ditandai untrusted; server menolaknya di tahap penegakan)
   Total (sama dengan coCalc): subtotal − promo (basis tanpa penawaran) + ongkir zona (null = dikonfirmasi, tidak ditambah) + pasang.
   Harga coret (was) hanya informasi — tidak pernah ikut total.

   API: window.XOC (di Node: module.exports)
     prepare(list, opts)        → katalog siap hitung { list, byId }   opts { prices, master } (prices = price1 per ID; kosong = harga statis)
     cur(p, sel)                → { price, was, v, sub, kit? }          sel { v, s, kit } (indeks varian / sub)
     findSel(p, ref)            → { v, s } dari { vk: kunci varian, sl: label sub } | null
     kitCur(p, k) · kitVs(p)    · pcPrice(base, pc, matPrice) · cbxPrice(cfg, byId)
     line(e, ctx)               → { key, unit, q, total, type, untrusted? } | null     ctx { byId, matPrice, customUnit }
     totals(lines, opt, rules)  → { sub, disc, promo, ship, inst, total } opt { promo, zone, install }; rules = shared/checkout-rules.js
   ========================================================================== */
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('./catalog-norm.js') : root.XCN, node ? require('./master-price.js') : root.XMP);
  if (node) module.exports = api;
  else root.XOC = api;
})(typeof self !== 'undefined' ? self : this, function (XCN, XMP) {
  'use strict';
  var KIT_ID = 'vazratrack', KIT_MAX = 10;
  // CUBIX: modul → produk sumber harga; paket (sama dengan CBX / CBX_PACK di app.js)
  var CBX_MOD = {
    ac: { pid: 'cubix-series-1-seater-ac-kayu-terang' }, al: { pid: 'cubix-series-1-seater-al-kayu-terang' },
    ot: { pid: 'cubix-series-ottoman-kayu-terang' }, ct: { pid: 'cubixct' }, st: { pid: 'cubix-series-meja-sudut-side' }
  };
  var CBX_PACK = [{ pid: 'cubix-series-3-seaters-ac-al-ac-kayu-terang', l: 'Paket 3 seater (AC-AL-AC)', need: { ac: 2, al: 1 } }, { pid: 'cubix-series-2-seater-ac-ac-kayu-terang', l: 'Paket 2 seater (AC-AC)', need: { ac: 2 } }];
  var own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };

  /* kolom bawaan & normalisasi per produk — sama dengan normalize() di shared/db.js (fromFile) */
  var EXTRA = { status: 'aktif', dims: '', leadTime: '', customizable: false, stock: 'Ready', note: '' };
  function normProduct(p) {
    var o = Object.assign({}, EXTRA, p);
    o.price = o.price === '' || o.price == null ? null : +o.price;
    o.was = o.was === '' || o.was == null ? null : +o.was;
    o.from = !!o.from;
    o.customizable = !!o.customizable;
    return o;
  }
  /* katalog siap hitung — sama dengan browser: XVDB (fromFile → activeProducts) lalu normCatalog()
     list: isi data/products.json ({ app, kind: 'products', items }) atau daftar produk */
  function prepare(list, opts) {
    opts = opts || {};
    var items = list && !Array.isArray(list) ? (list.app === 'XIONCO' && list.kind === 'products' ? list.items : null) : list;
    if (!Array.isArray(items)) throw new Error('katalog tidak sah');
    var l = clone(items).map(normProduct).filter(function (p) { return p.status === 'aktif'; });
    var mp = opts.master || XMP;
    // opts.maxDelta: hanya server (uji ketergantungan price1, shared/price-index.js) — browser tidak pernah mengisinya
    if (opts.prices && mp && mp.apply) mp.apply(l, opts.prices, opts.maxDelta != null ? { maxDelta: opts.maxDelta } : undefined);
    l = XCN.normalize(l);
    var byId = {}; l.forEach(function (p) { byId[p.id] = p; });
    return { list: l, byId: byId };
  }
  // pilihan bawaan (= selOf() pertama kali di app.js)
  function subDef(v) { if (!v || !v.subs || !v.subs.length) return -1; for (var i = 0; i < v.subs.length; i++) if (v.subs[i].on) return i; return 0; }
  function defSel(p) { var v = p.variants && p.variants.length ? Math.max(0, p.variant || 0) : -1; return { v: v, s: v >= 0 ? subDef(p.variants[v]) : -1 }; }
  // identitas stabil → indeks (untuk payload server: indeks berubah bila katalog berubah, kunci tidak)
  function findSel(p, ref) {
    if (!p || !ref) return null;
    var vs = p.variants || [];
    if (ref.vk == null) return vs.length ? null : { v: -1, s: -1 };
    var vi = -1; vs.forEach(function (v, i) { if (v.key === ref.vk) vi = i; });
    if (vi < 0) return null;
    var subs = vs[vi].subs || [];
    if (ref.sl == null) return subs.length ? null : { v: vi, s: -1 };
    var si = -1; subs.forEach(function (s, i) { if (s.label === ref.sl) si = i; });
    return si < 0 ? null : { v: vi, s: si };
  }

  function kitVar(p, re) { return (p.variants || []).filter(function (v) { return re.test(v.label); })[0] || {}; }
  function kitVs(p) { return { 100: kitVar(p, /^PW\W*100/i), 50: kitVar(p, /^PW\W*50/i), eu: kitVar(p, /PWS\W*EU/i), usb: kitVar(p, /PWS\W*USB/i) }; }
  function kitCur(p, k) {
    var V = kitVs(p), r = k.rail ? V[k.rail] : null, n = function (x) { return Math.max(0, Math.min(KIT_MAX, x | 0)); }, eu = n(k.eu), usb = n(k.usb);
    var price = (r ? r.price || 0 : 0) + eu * (V.eu.price || 0) + usb * (V.usb.price || 0), was = (r ? r.was || r.price || 0 : 0) + eu * (V.eu.was || V.eu.price || 0) + usb * (V.usb.was || V.usb.price || 0);
    return { v: r || null, sub: null, price: price, was: was > price ? was : null, kit: { rail: k.rail, eu: eu, usb: usb } };
  }
  function cur(p, s) {
    s = s || defSel(p);
    if (p.id === KIT_ID) return kitCur(p, s.kit || { rail: 100, eu: 0, usb: 0 });
    var v = (p.variants || [])[s.v] || null, sb = v && v.subs && v.subs[s.s] || null;
    var price = (sb && sb.price) || (v && v.price) || p.price, was = (sb && sb.was) || (v && v.was) || p.was;
    if (was && price && was <= price) was = null;
    return { v: v, sub: sb, price: price, was: was };
  }
  /* Sesuaikan ukuran — matPrice(key) → { f, add } (XC.matPrice); tanpa matPrice = tanpa faktor logam (sama dengan browser tanpa XC) */
  function pcPrice(base, pc, matPrice) {
    if (!base || !pc) return base;
    var f = (pc.w / pc.w0) * (pc.d / pc.d0), add = 0;
    if (pc.metal !== pc.metal0 && matPrice) { var a = matPrice('metal.' + pc.metal), b = matPrice('metal.' + pc.metal0); f *= (a.f || 1) / (b.f || 1); add = (a.add || 0) - (b.add || 0); }
    return Math.round((base * f + add) / 100) * 100;
  }
  function cbxUnit(byId, k) { var p = byId[CBX_MOD[k].pid]; return p && p.price || 0; }
  function cbxPrice(c, byId) {
    var n = {}, left = {}, rows = [], total = 0, unitSum = 0, mods = c && c.mods;
    // mods bukan daftar / berisi bukan-objek → tidak sah (di app.js keduanya melempar → baris tidak dihitung)
    if ((mods != null && !Array.isArray(mods)) || (mods || []).some(function (m) { return !m || typeof m !== 'object'; })) return { rows: [], total: 0, save: 0, n: {}, invalid: 'mods' };
    (mods || []).forEach(function (m) { if (own(CBX_MOD, m.k)) n[m.k] = (n[m.k] || 0) + 1; });
    Object.keys(n).forEach(function (k) { left[k] = n[k]; unitSum += n[k] * cbxUnit(byId, k); });
    CBX_PACK.forEach(function (pk) {
      var p = byId[pk.pid]; if (!p || !p.price) return;
      var times = Math.min.apply(null, Object.keys(pk.need).map(function (k) { return Math.floor((left[k] || 0) / pk.need[k]); }));
      if (times > 0) { Object.keys(pk.need).forEach(function (k) { left[k] -= pk.need[k] * times; }); rows.push({ pack: pk.pid, q: times, v: p.price }); total += p.price * times; }
    });
    Object.keys(CBX_MOD).forEach(function (k) { if (left[k]) { rows.push({ mod: k, q: left[k], v: cbxUnit(byId, k) }); total += cbxUnit(byId, k) * left[k]; } });
    return { rows: rows, total: total, save: Math.max(0, unitSum - total), n: n };
  }
  /* satu baris tas — sama dengan line() di app.js (angka saja, tanpa label / gambar) */
  function line(e, ctx) {
    ctx = ctx || {};
    if (!e) return null;
    if (e.type === 'quote') return { key: e.id, type: 'quote', quote: true, unit: e.price, q: e.q, total: e.price * e.q, untrusted: 'quote' };
    if (e.type === 'cubix') { var cp = cbxPrice(e.cfg, ctx.byId || {}); if (!cp.total) return null; return { key: e.id, type: 'cubix', unit: cp.total, q: e.q, total: cp.total * e.q, cbx: cp }; }
    if (e.type === 'custom') { var up = ctx.customUnit ? ctx.customUnit(e.cfg, e.price) : e.price; return { key: e.id, type: 'custom', unit: up, q: e.q, total: up * e.q, untrusted: 'custom' }; }
    var p = (ctx.byId || {})[e.id]; if (!p) return null;
    var c = cur(p, { v: e.v, s: e.s, kit: e.kit });
    if (!c.price) return null;
    var unit = c.price, key = e.id + '|' + e.v + '|' + e.s + (e.kit ? '|r' + e.kit.rail + 'e' + e.kit.eu + 'u' + e.kit.usb : '');
    if (e.pil != null && e.pil >= 0) key += '|p' + e.pil;
    if (e.pc) { unit = pcPrice(c.price, e.pc, ctx.matPrice); if (!(unit > 0 && isFinite(unit))) return null; key += '|' + e.pc.w + 'x' + e.pc.d + e.pc.metal; }
    return { key: key, type: p.id === KIT_ID ? 'kit' : 'product', id: p.id, unit: unit, was: e.pc ? null : c.was, q: e.q, total: unit * e.q, kit: c.kit };
  }
  function sumOf(lines) { return lines.reduce(function (n, l) { return n + l.total; }, 0); }
  /* total pesanan — sama dengan coCalc() di app.js */
  function totals(lines, opt, rules) {
    opt = opt || {};
    var sub = sumOf(lines), z = (rules.zones || []).filter(function (x) { return x.id === opt.zone; })[0] || null, ship = z ? z.cost : null, inst = opt.install ? rules.install.cost : 0;
    var base = sumOf(lines.filter(function (l) { return !l.quote; })), pm = opt.promo && rules.promo ? rules.promo(opt.promo, base) : null, disc = pm && pm.ok ? pm.disc : 0;
    return { sub: sub, zone: z, ship: ship, inst: inst, promo: pm, disc: disc, total: sub - disc + (ship || 0) + inst };
  }
  return { EXTRA: EXTRA, normProduct: normProduct, KIT_ID: KIT_ID, KIT_MAX: KIT_MAX, CBX_MOD: CBX_MOD, CBX_PACK: CBX_PACK, prepare: prepare, defSel: defSel, findSel: findSel,
    kitVs: kitVs, kitCur: kitCur, cur: cur, pcPrice: pcPrice, cbxPrice: cbxPrice, line: line, sumOf: sumOf, totals: totals };
});
