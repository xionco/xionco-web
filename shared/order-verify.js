/* ==========================================================================
   XIONCO — Verifikasi pesanan checkout v5 (server-side price validation)
   Tahap C (17-12-2026): payload ver 'c1' — items[i].sel (identitas stabil) + expect (angka yang dilihat pembeli).
   Tahap D (17-12-2026, verifier 'd1'):
     • JENIS ITEM DITENTUKAN SERVER dari item itu sendiri, bukan dari sel.t kiriman browser:
         item.quote (kode) → penawaran · ID 'cbx-…' → CUBIX · ID 'cz-…' → Customize · ID kit → kit · selainnya → produk katalog
       sel.t yang berbeda = manipulasi → 400 payload.
     • IDENTITAS TERIKAT: sel.pid = items[].id, nama item = nama katalog, sel.pc = items[].adjust, modul CUBIX = cfg tersimpan,
       kode penawaran = items[].id = items[].quote. Label yang disimpan untuk tim dibuat server dari katalog.
     • HARGA dari indeks harga hasil build (shared/price-index.js) — tidak mem-parse katalog penuh.
     • Produk / varian / kit / modul yang tidak ada → 409 item_unavailable (tidak lagi diterima sebagai 'unverified').
     • Item yang belum bisa dihitung penuh oleh server TIDAK ditebak & tidak dianggap verified:
         penawaran (quote) · Customize (custom) · Sesuaikan ukuran (dims: rumus dari harga dasar server, ukuran asal dari browser)
         · ukuran + logam (metal). Harganya = angka yang disetujui pembeli, ditandai, wajib konfirmasi tim.
     • snapshot(): rincian harga + versi katalog (sha256 products.json) + versi kalkulator, ditulis SEKALI saat pesanan disimpan.
   Phase 4 (18-12-2026, verifier 'd2'): index boleh berupa view harga master (XPI.open(ix).master(prices)) — produk yang memakai
     price1 dihitung ulang server dengan pipeline browser yang sama (XPC: base / add-on / turunan / kunci). pidsOf(order) = produk
     yang harganya dibutuhkan pesanan (untuk mengambil price1). snapshot mencatat sumber harga per item + price1 yang dipakai.
   Bukan enforcement (pesanan partial tetap diterima & ditandai) — enforcement menunggu persetujuan pemilik.

   API: window.XOV (di Node: module.exports)
     VER 'd2' (verifier) · PAYLOADS: 'c1' (checkout v5, rules = XCR) · 'c2' (checkout v10, rules = XCR10)
     kindOf(item)                         → 'quote' | 'cubix' | 'custom' | 'kit' | 'product'
     validate(order)                      → [] | daftar kesalahan payload (400)
     check(order, { index, rules })       → { ok, status, items[], next{}, changes[], calc|null, unverified[], unavailable[], bad[] }
         index = XPI.open(indeks) · bad → 400 · unavailable → 409 item_unavailable · ok false → 409 price_changed
     pidsOf(order[, index])               → ID produk katalog yang menentukan harga pesanan (produk, kit, sumber CUBIX); dengan index:
                                            hanya item yang harganya bergantung pada price1 (index.masterDep) — pilihan terkunci tidak
     snapshot(order, result, meta)        → snapshot pesanan (meta { at, index, rules, master? { at, prices } })
   ========================================================================== */
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('./order-calc.js') : root.XOC);
  if (node) module.exports = api;
  else root.XOV = api;
})(typeof self !== 'undefined' ? self : this, function (XOC) {
  'use strict';
  var VER = 'd2', PAYLOAD = 'c1', PAYLOADS = { c1: 1, c2: 1 },   // c1 = checkout v5, c2 = checkout v10 (ongkir per kelas & rakit divan)
    MAX_ITEMS = 200, MAX_QTY = 999;
  var TYPES = { product: 1, kit: 1, cubix: 1, quote: 1, custom: 1 };
  var PC = ['w', 'd', 'w0', 'd0', 'metal', 'metal0'];
  var own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  var isObj = function (x) { return !!x && typeof x === 'object' && !Array.isArray(x); };
  var money = function (x) { return typeof x === 'number' && isFinite(x) && x >= 0; };
  var pos = function (x) { return typeof x === 'number' && isFinite(x) && x > 0; };
  var txt = function (x, n) { return typeof x === 'string' && x.length > 0 && x.length <= (n || 120); };
  var int = function (x, a, b) { return Number.isInteger(x) && x >= a && x <= b; };

  /* jenis item menurut SERVER — dari bentuk item yang dibuat coPlace(), bukan dari sel.t */
  function kindOf(it) {
    if (typeof it.quote === 'string' && it.quote) return 'quote';
    var id = String(it.id);
    if (/^cbx-/.test(id)) return 'cubix';
    if (/^cz-/.test(id)) return 'custom';
    if (id === XOC.KIT_ID) return 'kit';
    return 'product';
  }
  var pcOk = function (pc) { return isObj(pc) && pos(pc.w) && pos(pc.d) && pos(pc.w0) && pos(pc.d0) && txt(pc.metal, 40) && txt(pc.metal0, 40); };
  var samePc = function (a, b) { return isObj(a) && isObj(b) && PC.every(function (k) { return a[k] === b[k]; }); };

  /* bentuk payload + jenis item + keterikatan identitas — tanpa katalog (400 sebelum membaca indeks) */
  function validate(o) {
    var err = [];
    if (!isObj(o)) return ['order'];
    if (!own(PAYLOADS, o.ver)) err.push('ver');
    var items = o.items, ex = o.expect;
    if (!Array.isArray(items) || !items.length || items.length > MAX_ITEMS) return err.concat('items');
    if (!isObj(ex)) return err.concat('expect');
    if (!Array.isArray(ex.items) || ex.items.length !== items.length || !ex.items.every(money)) err.push('expect.items');
    ['subtotal', 'discount', 'install', 'total'].forEach(function (k) { if (!money(ex[k])) err.push('expect.' + k); });
    if (!(ex.shipping === null || money(ex.shipping))) err.push('expect.shipping');
    if (o.accepted !== undefined && !(isObj(o.accepted) && money(o.accepted.from))) err.push('accepted');
    items.forEach(function (it, i) {
      var p = 'items[' + i + ']';
      if (!isObj(it) || !txt(it.id, 80)) { err.push(p); return; }
      if (!int(it.qty, 1, MAX_QTY)) err.push(p + '.qty');
      if (!money(it.price) || (Array.isArray(ex.items) && it.price !== ex.items[i])) err.push(p + '.price');
      var s = it.sel;
      if (!isObj(s) || !own(TYPES, s.t)) { err.push(p + '.sel'); return; }
      var kind = kindOf(it);
      if (s.t !== kind) { err.push(p + '.sel.t'); return; }   // mis. produk katalog diklaim 'custom' / 'quote'
      if (kind === 'product' || kind === 'kit') { if (s.pid !== it.id) err.push(p + '.sel.pid'); }
      if (kind === 'product') {
        if ((s.vk != null && !txt(s.vk)) || (s.sl != null && !txt(s.sl))) err.push(p + '.sel.vk');
        if (s.pc != null) { if (!pcOk(s.pc) || !samePc(s.pc, it.adjust)) err.push(p + '.sel.pc'); }
        else if (it.adjust != null) err.push(p + '.adjust');
      }
      if (kind === 'kit' && !(isObj(s.kit) && int(s.kit.rail, 0, 1000) && int(s.kit.eu, 0, 99) && int(s.kit.usb, 0, 99))) err.push(p + '.sel.kit');
      if (kind === 'cubix') {
        var mods = isObj(it.custom) && Array.isArray(it.custom.mods) ? it.custom.mods.map(function (m) { return m && m.k; }) : null;
        if (!Array.isArray(s.mods) || !s.mods.length || s.mods.length > 60 || !s.mods.every(function (k) { return txt(k, 8); }) || !mods || JSON.stringify(mods) !== JSON.stringify(s.mods)) err.push(p + '.sel.mods');
      }
      if (kind === 'quote') { if (!txt(s.code, 40) || s.code !== it.quote || it.id !== it.quote) err.push(p + '.sel.code'); }
      if (kind === 'custom' && !isObj(it.custom)) err.push(p + '.custom');
      if ((kind === 'quote' || kind === 'custom') && !pos(it.price)) err.push(p + '.price');   // harga yang disetujui pembeli harus > 0
    });
    return err;
  }

  /* produk katalog yang harganya dipakai pesanan (sudah lolos validate): produk & kit = item.id, CUBIX = produk sumber modul & paket */
  function pidsOf(o, ix) {
    var seen = {}, out = [], add = function (id) { if (!seen[id]) { seen[id] = 1; out.push(id); } };
    (o.items || []).forEach(function (it) {
      var k = kindOf(it);
      if (ix && ix.masterDep && it.sel && !ix.masterDep(k, it.sel)) return;   // pilihan terkunci / statis: tidak butuh price1
      if (k === 'product' || k === 'kit') add(String(it.id));
      else if (k === 'cubix') { Object.keys(XOC.CBX_MOD).forEach(function (m) { add(XOC.CBX_MOD[m].pid); }); XOC.CBX_PACK.forEach(function (pk) { add(pk.pid); }); }
    });
    return out;
  }

  /* satu item → hasil server */
  function item(it, i, ix) {
    var s = it.sel, kind = kindOf(it), ex = it.price;
    var r = { i: i, kind: kind, expect: ex, qty: it.qty };
    var na = function (reason) { r.status = 'unavailable'; r.reason = reason; return r; };
    var unv = function (reason, unit) { r.status = 'unverified'; r.reason = reason; r.unit = unit; return r; };
    if (kind === 'quote') { r.code = s.code; r.name = String(it.name || ''); return unv('quote', ex); }
    if (kind === 'custom') { r.name = String(it.name || ''); return unv('custom', ex); }
    if (kind === 'cubix') {
      var cb = ix.cbx(s.mods); r.mods = s.mods.slice(); r.name = String(it.name || '');
      if (!cb) return na('cubix');
      r.status = 'verified'; r.unit = cb.price; return r;
    }
    var info = ix.product(s.pid);
    r.pid = s.pid;
    if (!info) return na('product');
    if (it.name !== info.name) { r.status = 'bad'; r.reason = 'name'; return r; }   // nama item ≠ nama katalog
    r.name = info.name;
    if (kind === 'kit') {
      var kc = ix.kit(s.pid, s.kit); r.kit = { rail: s.kit.rail, eu: s.kit.eu, usb: s.kit.usb };
      if (!kc) return na('kit');
      r.status = 'verified'; r.unit = kc.price; r.base = kc.price; r.label = kc.label; return r;
    }
    var c = ix.sel(s.pid, s.vk == null ? null : s.vk, s.sl == null ? null : s.sl);
    r.vk = s.vk == null ? null : s.vk; r.sl = s.sl == null ? null : s.sl;
    if (!c) return na('sel');
    r.base = c.price; r.label = c.label;
    var pc = s.pc;
    if (pc && !(pc.w === pc.w0 && pc.d === pc.d0 && pc.metal === pc.metal0)) {
      r.pc = { w: pc.w, d: pc.d, w0: pc.w0, d0: pc.d0, metal: pc.metal, metal0: pc.metal0 };
      if (pc.metal !== pc.metal0) { if (!pos(ex)) { r.status = 'bad'; r.reason = 'price'; return r; } return unv('metal', ex); }   // faktor logam milik Customize Studio
      var u = XOC.pcPrice(c.price, pc);   // rumus browser yang sama, harga dasar dari server; ukuran asal (w0/d0) masih dari browser
      if (!pos(u)) { r.status = 'bad'; r.reason = 'pc'; return r; }
      r.derived = true; return unv('dims', u);
    }
    r.status = 'verified'; r.unit = c.price; return r;
  }

  /* baris untuk aturan ongkir v10 — sama dengan shipLine() di v10/js/app.js; jenis item menurut server */
  function shipLine(it, x) {
    var made = x.kind !== 'product' && x.kind !== 'kit';
    return { id: String(it.id), q: x.qty, custom: made, sofa: made && x.kind !== 'quote' && isObj(it.custom) && it.custom.sub === 'sofa' };
  }
  function check(o, opt) {
    var ix = opt.index, rules = opt.rules, ex = o.expect;
    var items = o.items.map(function (it, i) { return item(it, i, ix); });
    var bad = items.filter(function (x) { return x.status === 'bad'; }).map(function (x) { return 'items[' + x.i + '].' + x.reason; });
    var unavailable = items.filter(function (x) { return x.status === 'unavailable'; }).map(function (x) { return { i: x.i, reason: x.reason, name: String(o.items[x.i].name || '') }; });
    var res = { ok: false, status: 'partial', items: items, bad: bad, unavailable: unavailable, next: null, changes: [], calc: null, unverified: [] };
    if (bad.length || unavailable.length) return res;
    var q = function (x) { return x.qty; };
    var sub = items.reduce(function (n, x) { return n + x.unit * q(x); }, 0);
    var base = items.reduce(function (n, x) { return n + (x.kind === 'quote' ? 0 : x.unit * q(x)); }, 0);
    var code = typeof o.promo === 'string' ? o.promo : '';
    var pm = code ? rules.promo(code, base) : null, disc = pm && pm.ok ? pm.disc : 0;
    var zone = isObj(o.address) && typeof o.address.zone === 'string' ? o.address.zone : '';
    var z = (rules.zones || []).filter(function (x) { return x.id === zone; })[0] || null, ship = z ? z.cost : null, sh = null, rk = null;
    if (rules.ship) {   // v10: ongkir dari kelas barang × zona kota, rakit per divan
      var ls = items.map(function (x) { return shipLine(o.items[x.i], x); }), ad = isObj(o.address) ? o.address : null;
      sh = rules.ship(ls, ad); ship = sh.cost; rk = rules.rakit(ls, ad);
    }
    var inst = ex.install > 0 ? (rules.rakit ? (rk ? rk.cost : 0) : rules.install.cost) : 0;   // pembeli memilih pasang = expect.install > 0; biayanya dari server
    var next = { items: items.map(function (x) { return x.unit; }), subtotal: sub, discount: disc, shipping: ship, install: inst, total: sub - disc + (ship || 0) + inst,
      promo: code ? { code: code, ok: !!(pm && pm.ok) } : null, zone: z ? z.id : null, base: base };
    if (sh) { next.shipWhy = sh.why || null; next.zona = sh.zona || null; }
    var changes = [];
    items.forEach(function (x) { if ((x.status === 'verified' || x.derived) && x.unit !== x.expect) changes.push({ field: 'item', i: x.i, from: x.expect, to: x.unit }); });
    ['subtotal', 'discount', 'shipping', 'install', 'total'].forEach(function (k) { if (ex[k] !== next[k]) changes.push({ field: k, from: ex[k], to: next[k] }); });
    var all = items.every(function (x) { return x.status === 'verified'; });
    res.ok = !changes.length; res.status = all ? 'verified' : 'partial'; res.next = next; res.changes = changes;
    res.calc = all ? { subtotal: next.subtotal, discount: next.discount, shipping: next.shipping, install: next.install, total: next.total } : null;
    res.unverified = items.filter(function (x) { return x.status !== 'verified'; }).map(function (x) { return { i: x.i, reason: x.reason }; });
    return res;
  }

  /* versi aturan checkout (promo, ongkir, pasang) — FNV-1a 32 bit, cukup untuk membedakan versi */
  var hashed = [];
  function rulesHash(rules) {
    for (var j = 0; j < hashed.length; j++) if (hashed[j][0] === rules) return hashed[j][1];
    var s = JSON.stringify({ promos: rules.promos, zones: rules.zones, install: rules.install, ongkir: rules.ongkir }), h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    var out = 'fnv1a:' + ('0000000' + h.toString(16)).slice(-8);
    hashed.push([rules, out]);
    return out;
  }
  /* snapshot pesanan — ditulis sekali saat disimpan; pembaruan katalog / harga master tidak pernah menyentuhnya */
  function snapshot(o, r, meta) {
    var ix = meta.index, rules = meta.rules, n = r.next;
    var rule = n.promo && n.promo.ok ? (rules.promos || []).filter(function (p) { return p.code === String(n.promo.code).trim().toUpperCase(); })[0] || null : null;
    return {
      v: 1, at: meta.at,
      calc: { verify: VER, index: ix.gen, rules: rulesHash(rules) },
      catalog: { sha256: ix.sha256, bytes: ix.bytes, products: ix.items, source: ix.source === 'master' ? 'master' : 'static' },
      master: meta.master ? { at: meta.master.at || null, prices: meta.master.prices || {} } : null,
      items: r.items.map(function (x) {
        var e = { i: x.i, kind: x.kind, name: x.name, qty: x.qty, status: x.status, reason: x.reason || null };
        ['pid', 'vk', 'sl', 'kit', 'mods', 'code', 'label', 'base'].forEach(function (k) { if (x[k] !== undefined) e[k] = x[k]; });
        e.adds = x.pc ? [x.pc.metal !== x.pc.metal0 ? { t: 'metal', w: x.pc.w, d: x.pc.d, w0: x.pc.w0, d0: x.pc.d0, from: x.pc.metal0, to: x.pc.metal } : { t: 'dims', w: x.pc.w, d: x.pc.d, w0: x.pc.w0, d0: x.pc.d0, f: (x.pc.w / x.pc.w0) * (x.pc.d / x.pc.d0) }] : [];
        e.src = ix.source === 'master' && ix.dep && (x.kind === 'cubix' ? XOC.CBX_PACK.concat(Object.keys(XOC.CBX_MOD).map(function (m) { return XOC.CBX_MOD[m]; })).some(function (q) { return ix.dep(q.pid); }) : x.pid != null && ix.dep(x.pid)) ? 'master' : x.kind === 'quote' || x.kind === 'custom' ? 'client' : 'static';
        e.unit = x.unit; e.line = x.unit * x.qty;
        return e;
      }),
      promo: n.promo ? { code: n.promo.code, ok: n.promo.ok, base: n.base, disc: n.discount, rule: rule ? { code: rule.code, pct: rule.pct || null, max: rule.max || null, off: rule.off || null, min: rule.min || null } : null } : null,
      shipping: rules.ship ? { zone: n.zone, cost: n.shipping, zona: n.zona, why: n.shipWhy } : { zone: n.zone, cost: n.shipping },
      install: { on: n.install > 0, cost: n.install },
      subtotal: n.subtotal, discount: n.discount, total: n.total,
      verified: r.status === 'verified',
      accepted: isObj(o.accepted) && money(o.accepted.from) ? { from: o.accepted.from } : null
    };
  }
  return { VER: VER, PAYLOAD: PAYLOAD, PAYLOADS: PAYLOADS, kindOf: kindOf, pidsOf: pidsOf, validate: validate, check: check, snapshot: snapshot, rulesHash: rulesHash };
});
