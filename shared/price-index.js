/* ==========================================================================
   XIONCO — Indeks harga ringkas (Tahap D server-side price validation, 17-12-2026)
   Dibuat SAAT BUILD dari data/products.json oleh tools/build-price-index.js → data/price-index.json, supaya /api/order
   tidak perlu mem-parse & menormalisasi katalog 1,2 MB di setiap isolate (±20 ms CPU → < 1 ms).
   Isinya hasil fungsi kalkulator yang SAMA (shared/order-calc.js: prepare → findSel → cur / kitCur), jadi tidak ada formula baru:
     products[id] = { n: nama, p?: [harga, label] (tanpa varian), v?: { kunciVarian: { p?: [harga, label] (tanpa sub), s?: { labelSub: [harga, label] } } } }
     kit          = { id, n, c: { 'rel:eu:usb': [harga, label] } }      (semua kombinasi sah)
     cbx          = { idProduk: harga }                                  (sumber harga modul & paket CUBIX)
     src          = { sha256, bytes, items }                             versi katalog: sha256 data/products.json (tanpa byte CR)
   Server memverifikasi src.sha256 terhadap products.json yang sedang dipublish; beda = indeks basi → pesanan baru ditolak sementara.
   Hanya harga statis (fitur masterPrice mati). Harga master = Tahap F.

   API: window.XPI (di Node: module.exports)
     GEN                      versi format indeks
     canon(bytes)             Uint8Array tanpa byte CR (13) — hash sama di Windows & Linux
     build(doc, src)          → indeks   (src = { sha256, bytes })
     check(index)             → [] | daftar kesalahan bentuk (indeks rusak)
     open(index)              → { gen, sha256, product(id), sel(id, vk, sl), kit(id, k), cbx(mods) }
   ========================================================================== */
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('./order-calc.js') : root.XOC);
  if (node) module.exports = api;
  else root.XPI = api;
})(typeof self !== 'undefined' ? self : this, function (XOC) {
  'use strict';
  var GEN = 'xpi1', RAILS = [0, 50, 100];
  var own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  var isObj = function (x) { return !!x && typeof x === 'object' && !Array.isArray(x); };
  var price = function (x) { return typeof x === 'number' && isFinite(x) && x > 0; };
  var pair = function (x) { return Array.isArray(x) && x.length === 2 && price(x[0]) && typeof x[1] === 'string'; };
  // ID yang dipakai item non-katalog di tas: tidak boleh bentrok dengan ID produk
  var RESERVED = /^(cz-|cbx-)/;

  function canon(bytes) {
    var b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (b.indexOf(13) < 0) return b;
    return b.filter(function (x) { return x !== 13; });
  }
  function labelOf(v, sb) { return [v && v.group, v && v.label].filter(Boolean).join(' · ') + (sb ? ' · ' + sb.label : ''); }
  function kitLabel(V, k) {
    var r = k.rail ? V[k.rail] : null, out = [];
    if (r && r.label) out.push(r.label);
    if (k.eu) out.push(k.eu + ' × ' + (V.eu.label || 'EU'));
    if (k.usb) out.push(k.usb + ' × ' + (V.usb.label || 'USB'));
    return out.join(' · ');
  }

  function build(doc, src) {
    if (!src || typeof src.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(src.sha256)) throw new Error('src.sha256 wajib');
    var cat = XOC.prepare(doc), products = {}, kit = null, cbx = {};
    cat.list.forEach(function (p) {
      if (typeof p.id !== 'string' || !p.id || RESERVED.test(p.id)) throw new Error('ID produk tidak sah untuk indeks: ' + p.id);
      if (p.id === XOC.KIT_ID) {
        var V = XOC.kitVs(p), c = {};
        RAILS.forEach(function (rail) { for (var eu = 0; eu <= XOC.KIT_MAX; eu++) for (var usb = 0; usb <= XOC.KIT_MAX; usb++) {
          var k = { rail: rail, eu: eu, usb: usb }, kc = XOC.kitCur(p, k);
          if (price(kc.price)) c[rail + ':' + eu + ':' + usb] = [kc.price, kitLabel(V, k)];
        } });
        kit = { id: p.id, n: p.name, c: c };
        return;
      }
      var e = { n: p.name }, vs = p.variants || [];
      if (!vs.length) { var c0 = XOC.cur(p, { v: -1, s: -1 }); if (price(c0.price)) e.p = [c0.price, '']; }
      else {
        e.v = {};
        vs.forEach(function (v) {
          if (typeof v.key !== 'string' || !v.key) return;
          var subs = v.subs || [], ve = {};
          if (!subs.length) {
            var s1 = XOC.findSel(p, { vk: v.key, sl: null }), c1 = s1 && XOC.cur(p, s1);
            if (c1 && price(c1.price)) ve.p = [c1.price, labelOf(c1.v, null)];
          } else {
            ve.s = {};
            subs.forEach(function (sb) {
              if (typeof sb.label !== 'string' || !sb.label) return;
              var s2 = XOC.findSel(p, { vk: v.key, sl: sb.label }), c2 = s2 && XOC.cur(p, s2);
              if (c2 && price(c2.price)) ve.s[sb.label] = [c2.price, labelOf(c2.v, c2.sub)];
            });
          }
          e.v[v.key] = ve;   // kunci ganda: yang terakhir menang — sama dengan findSel()
        });
      }
      products[p.id] = e;
    });
    var need = Object.keys(XOC.CBX_MOD).map(function (k) { return XOC.CBX_MOD[k].pid; }).concat(XOC.CBX_PACK.map(function (pk) { return pk.pid; }));
    need.forEach(function (pid) { var p = cat.byId[pid]; if (p && price(p.price)) cbx[pid] = p.price; });
    return { v: 1, gen: GEN, src: { sha256: src.sha256, bytes: src.bytes | 0, items: cat.list.length }, products: products, kit: kit, cbx: cbx };
  }

  /* bentuk indeks — rusak / terpotong / dimanipulasi → daftar kesalahan (server menolak sementara pesanan baru) */
  function check(ix) {
    var err = [];
    if (!isObj(ix)) return ['index'];
    if (ix.v !== 1 || ix.gen !== GEN) err.push('gen');
    if (!isObj(ix.src) || typeof ix.src.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(ix.src.sha256)) err.push('src');
    if (!isObj(ix.products) || !Object.keys(ix.products).length) return err.concat('products');
    Object.keys(ix.products).forEach(function (id) {
      var e = ix.products[id], at = 'products.' + id;
      if (!isObj(e) || typeof e.n !== 'string' || RESERVED.test(id)) { err.push(at); return; }
      if (e.p !== undefined && !pair(e.p)) err.push(at + '.p');
      if (e.v !== undefined) {
        if (!isObj(e.v)) { err.push(at + '.v'); return; }
        Object.keys(e.v).forEach(function (vk) {
          var ve = e.v[vk];
          if (!isObj(ve) || (ve.p !== undefined && !pair(ve.p)) || (ve.s !== undefined && (!isObj(ve.s) || !Object.keys(ve.s).every(function (sl) { return pair(ve.s[sl]); })))) err.push(at + '.v.' + vk);
        });
      }
    });
    if (ix.kit !== null && (!isObj(ix.kit) || ix.kit.id !== XOC.KIT_ID || typeof ix.kit.n !== 'string' || !isObj(ix.kit.c) || !Object.keys(ix.kit.c).every(function (k) { return /^\d+:\d+:\d+$/.test(k) && pair(ix.kit.c[k]); }))) err.push('kit');
    if (!isObj(ix.cbx) || !Object.keys(ix.cbx).every(function (k) { return price(ix.cbx[k]); })) err.push('cbx');
    return err.slice(0, 20);
  }

  function open(ix) {
    var P = ix.products, K = ix.kit, byId = {};
    Object.keys(ix.cbx || {}).forEach(function (pid) { byId[pid] = { price: ix.cbx[pid] }; });
    return {
      gen: ix.gen, sha256: ix.src.sha256, bytes: ix.src.bytes, items: ix.src.items, KIT_ID: XOC.KIT_ID,
      /* { name } | null — produk katalog aktif (kit termasuk) */
      product: function (id) {
        if (K && id === K.id) return { name: K.n, kit: true };
        return own(P, id) ? { name: P[id].n } : null;
      },
      /* harga varian sesuai findSel(): vk null hanya untuk produk tanpa varian, sl null hanya untuk varian tanpa sub */
      sel: function (id, vk, sl) {
        if (!own(P, id)) return null;
        var e = P[id], r = null;
        if (vk == null) r = e.v ? null : e.p;
        else if (e.v && own(e.v, vk)) { var ve = e.v[vk]; r = sl == null ? (ve.s ? null : ve.p) : (ve.s && own(ve.s, sl) ? ve.s[sl] : null); }
        return r ? { price: r[0], label: r[1], name: e.n } : null;
      },
      kit: function (id, k) {
        if (!K || id !== K.id || !isObj(k) || ![k.rail, k.eu, k.usb].every(Number.isInteger)) return null;
        var key = k.rail + ':' + k.eu + ':' + k.usb, r = own(K.c, key) ? K.c[key] : null;
        return r ? { price: r[0], label: r[1], name: K.n } : null;
      },
      /* rumus CUBIX yang sama (XOC.cbxPrice) dengan harga sumber dari indeks */
      cbx: function (mods) {
        if (!Array.isArray(mods) || !mods.length || !mods.every(function (k) { return own(XOC.CBX_MOD, k); })) return null;
        var cp = XOC.cbxPrice({ mods: mods.map(function (k) { return { k: k }; }) }, byId);
        return cp.invalid || !price(cp.total) ? null : { price: cp.total, rows: cp.rows };
      }
    };
  }
  return { GEN: GEN, canon: canon, build: build, check: check, open: open };
});
