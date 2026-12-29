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
   Phase 4 (18-12-2026, gen 'xpi2'): + m = { all: ID price1 katalog (= browser), dep: { produk: { ids, sk: kerangka harga } } }.
     open(ix).master(price1) → view dengan API sama: produk yang memakai price1 dihitung ulang dari kerangka lewat pipeline
     browser yang sama (XOC.prepare → XMP/XPC → XCN → findSel/cur/kitCur/cbxPrice); produk lain = entri statis.

   API: window.XPI (di Node: module.exports)
     GEN                      versi format indeks
     canon(bytes)             Uint8Array tanpa byte CR (13) — hash sama di Windows & Linux
     build(doc, src)          → indeks   (src = { sha256, bytes })
     check(index)             → [] | daftar kesalahan bentuk (indeks rusak)
     open(index)              → { gen, sha256, source, product(id), sel(id, vk, sl), kit(id, k), cbx(mods), allIds, dep(id), ids(pids), master(prices), masterDep(kind, sel) }
   ========================================================================== */
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('./order-calc.js') : root.XOC, node ? require('./master-price.js') : root.XMP, node ? require('./catalog-norm.js') : root.XCN);
  if (node) module.exports = api;
  else root.XPI = api;
})(typeof self !== 'undefined' ? self : this, function (XOC, XMP, XCN) {
  'use strict';
  var GEN = 'xpi2', RAILS = [0, 50, 100];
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

  /* entri indeks satu produk katalog yang sudah disiapkan (XOC.prepare) — dipakai build() DAN view harga master (open().master),
     jadi tidak ada rumus kedua: { n, p? } | { n, v } (kit: kitEntry) */
  function entryOf(p) {
    var e = { n: XCN.displayName(p) }, vs = p.variants || [];
    if (!vs.length) { var c0 = XOC.cur(p, { v: -1, s: -1 }); if (price(c0.price)) e.p = [c0.price, '']; return e; }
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
    return e;
  }
  function kitEntry(p) {
    var V = XOC.kitVs(p), c = {};
    RAILS.forEach(function (rail) { for (var eu = 0; eu <= XOC.KIT_MAX; eu++) for (var usb = 0; usb <= XOC.KIT_MAX; usb++) {
      var k = { rail: rail, eu: eu, usb: usb }, kc = XOC.kitCur(p, k);
      if (price(kc.price)) c[rail + ':' + eu + ':' + usb] = [kc.price, kitLabel(V, k)];
    } });
    return { id: p.id, n: XCN.displayName(p), c: c };
  }
  function cbxPids() { return Object.keys(XOC.CBX_MOD).map(function (k) { return XOC.CBX_MOD[k].pid; }).concat(XOC.CBX_PACK.map(function (pk) { return pk.pid; })); }

  /* Kerangka harga (Phase 4) — hanya kolom yang memengaruhi harga & identitas pilihan, untuk produk yang memakai harga master.
     Server menjalankan pipeline YANG SAMA dengan browser (XOC.prepare → XMP.apply → XPC → XCN.normalize → cur/findSel) pada
     kerangka ini dengan price1 terbaru, tanpa mem-parse katalog 1,2 MB. */
  /* Tidak disimpan (tidak memengaruhi harga): nama & label grup (diambil dari entri statis), status (kerangka = produk aktif),
     priceLockReason (hanya dokumentasi), on: false (bawaan). */
  var PF = ['higprodukID', 'priceAdd', 'priceFrom', 'priceLock'];
  var SK_P = ['id', 'price', 'variant'].concat(PF), SK_V = ['key', 'label', 'price', 'on', 'auto'].concat(PF), SK_S = ['label', 'price', 'on', 'auto'].concat(PF);
  function pick(o, keys) { var r = {}; keys.forEach(function (k) { if (o[k] !== undefined && !(k === 'on' && !o[k])) r[k] = o[k]; }); return r; }
  function skeleton(p) {
    var s = pick(p, SK_P);
    if (p.variants !== undefined) s.variants = (p.variants || []).map(function (v) { var x = pick(v, SK_V); if (v.subs !== undefined) x.subs = (v.subs || []).map(function (sb) { return pick(sb, SK_S); }); return x; });
    return s;
  }
  var groupOf = function (pid) { return own(XCN.MERGED, pid) ? XCN.MERGED[pid].to : pid; };   // POEL tanpa headboard → POEL

  function build(doc, src) {
    if (!src || typeof src.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(src.sha256)) throw new Error('src.sha256 wajib');
    var cat = XOC.prepare(doc), products = {}, kit = null, cbx = {};
    cat.list.forEach(function (p) {
      if (typeof p.id !== 'string' || !p.id || RESERVED.test(p.id)) throw new Error('ID produk tidak sah untuk indeks: ' + p.id);
      if (p.id === XOC.KIT_ID) { kit = kitEntry(p); return; }
      products[p.id] = entryOf(p);
    });
    cbxPids().forEach(function (pid) { var p = cat.byId[pid]; if (p && price(p.price)) cbx[pid] = p.price; });
    // harga master: daftar ID = XMP.collectIds produk aktif (SAMA dengan browser, shared/db.js) + kerangka produk yang memakainya
    var items = Array.isArray(doc) ? doc : doc.items;
    var act = JSON.parse(JSON.stringify(items)).map(XOC.normProduct).filter(function (p) { return p.status === 'aktif'; });
    var dep = {}, groups = {};
    act.forEach(function (p) { if (XMP.collectIds([p]).length) groups[groupOf(p.id)] = 1; });
    Object.keys(groups).forEach(function (g) {
      var members = act.filter(function (p) { return groupOf(p.id) === g; });
      if (!own(products, g) && !(kit && kit.id === g)) return;   // produk tanpa entri (mis. tanpa harga) tidak perlu kerangka
      dep[g] = { ids: XMP.collectIds(members), sk: members.map(skeleton) };
    });
    return { v: 1, gen: GEN, src: { sha256: src.sha256, bytes: src.bytes | 0, items: cat.list.length }, products: products, kit: kit, cbx: cbx,
      m: { all: XMP.collectIds(act), dep: dep } };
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
    var idList = function (a) { return Array.isArray(a) && a.every(function (x, i) { return Number.isInteger(x) && x > 0 && x <= 2147483647 && (!i || x > a[i - 1]); }); };
    if (!isObj(ix.m) || !idList(ix.m.all) || !isObj(ix.m.dep)) err.push('m');
    else Object.keys(ix.m.dep).forEach(function (g) {
      var d = ix.m.dep[g];
      if (!(own(ix.products, g) || (ix.kit && ix.kit.id === g)) || !isObj(d) || !idList(d.ids) || !d.ids.length || !d.ids.every(function (x) { return ix.m.all.indexOf(x) >= 0; }) ||
          !Array.isArray(d.sk) || !d.sk.length || !d.sk.every(function (p) { return isObj(p) && typeof p.id === 'string' && p.status === undefined; })) err.push('m.dep.' + g);
    });
    return err.slice(0, 20);
  }

  /* pencarian harga satu entri — sama untuk indeks statis & view harga master */
  function selOf(e, vk, sl) {
    var r = null;
    if (vk == null) r = e.v ? null : e.p;
    else if (e.v && own(e.v, vk)) { var ve = e.v[vk]; r = sl == null ? (ve.s ? null : ve.p) : (ve.s && own(ve.s, sl) ? ve.s[sl] : null); }
    return r ? { price: r[0], label: r[1], name: e.n } : null;
  }
  function kitOf(K, k) {
    if (!isObj(k) || ![k.rail, k.eu, k.usb].every(Number.isInteger)) return null;
    var key = k.rail + ':' + k.eu + ':' + k.usb, r = own(K.c, key) ? K.c[key] : null;
    return r ? { price: r[0], label: r[1], name: K.n } : null;
  }
  function cbxOf(byId, mods) {
    if (!Array.isArray(mods) || !mods.length || !mods.every(function (k) { return own(XOC.CBX_MOD, k); })) return null;
    var cp = XOC.cbxPrice({ mods: mods.map(function (k) { return { k: k }; }) }, byId);
    return cp.invalid || !price(cp.total) ? null : { price: cp.total, rows: cp.rows };
  }

  function open(ix) {
    var P = ix.products, K = ix.kit, M = ix.m || { all: [], dep: {} }, D = M.dep, byId = {};
    Object.keys(ix.cbx || {}).forEach(function (pid) { byId[pid] = { price: ix.cbx[pid] }; });
    var product = function (id) {   // { name } | null — produk katalog aktif (kit termasuk); nama tidak bergantung harga master
      if (K && id === K.id) return { name: K.n, kit: true };
      return own(P, id) ? { name: P[id].n } : null;
    };
    var base = {
      gen: ix.gen, sha256: ix.src.sha256, bytes: ix.src.bytes, items: ix.src.items, KIT_ID: XOC.KIT_ID, source: 'static',
      product: product,
      /* harga varian sesuai findSel(): vk null hanya untuk produk tanpa varian, sl null hanya untuk varian tanpa sub */
      sel: function (id, vk, sl) { return own(P, id) ? selOf(P[id], vk, sl) : null; },
      kit: function (id, k) { return K && id === K.id ? kitOf(K, k) : null; },
      /* rumus CUBIX yang sama (XOC.cbxPrice) dengan harga sumber dari indeks */
      cbx: function (mods) { return cbxOf(byId, mods); },
      /* harga master — daftar ID katalog (= browser), produk yang memakainya, ID yang dibutuhkan sekumpulan produk */
      allIds: M.all,
      dep: function (id) { return own(D, id); },
      ids: function (pids) {
        var seen = {}, out = [];
        (pids || []).forEach(function (pid) { if (own(D, pid)) D[pid].ids.forEach(function (x) { if (!seen[x]) { seen[x] = 1; out.push(x); } }); });
        return out.sort(function (a, b) { return a - b; });
      },
      /* view dengan price1 terbaru: produk yang memakai master dihitung ulang dari kerangkanya (pipeline browser yang sama),
         produk lain = indeks statis. prices = { no: price1 } (sudah divalidasi worker/master-price.js). Lazy & per view. */
      master: function (prices, opts) {
        var memo = {}, md = opts && opts.maxDelta != null ? opts.maxDelta : null;
        var calc = function (pid) {   // produk siap hitung dengan price1 (pipeline browser), sekali per view
          if (!own(D, pid)) return null;
          if (!own(memo, pid)) memo[pid] = XOC.prepare(JSON.parse(JSON.stringify(D[pid].sk)), md == null ? { prices: prices || {} } : { prices: prices || {}, maxDelta: md }).byId[pid] || null;
          return memo[pid];
        };
        var view = Object.assign({}, base, { source: 'master', prices: prices || {} });
        /* hanya pilihan yang diminta yang dihitung — aturannya sama dengan entryOf()/kitEntry() (findSel → cur; kombinasi kit dalam
           RAILS × 0..KIT_MAX; harga harus > 0); nama & label dari entri statis (identitas pilihan tidak bergantung harga).
           Paritas dengan build() penuh dikunci tests/order-master.test.mjs. */
        view.sel = function (id, vk, sl) {
          if (!own(D, id) || id === XOC.KIT_ID) return base.sel(id, vk, sl);
          var st = base.sel(id, vk, sl), p = calc(id); if (!st || !p) return null;
          var s = XOC.findSel(p, { vk: vk == null ? null : vk, sl: sl == null ? null : sl }), c = s && XOC.cur(p, s);
          return c && price(c.price) ? { price: c.price, label: st.label, name: st.name } : null;
        };
        view.kit = function (id, k) {
          if (!own(D, id) || !K || id !== K.id) return base.kit(id, k);
          var st = base.kit(id, k), p = calc(id); if (!st || !p) return null;
          if (RAILS.indexOf(k.rail) < 0 || k.eu < 0 || k.eu > XOC.KIT_MAX || k.usb < 0 || k.usb > XOC.KIT_MAX) return null;
          var kc = XOC.kitCur(p, { rail: k.rail, eu: k.eu, usb: k.usb });
          return price(kc.price) ? { price: kc.price, label: st.label, name: st.name } : null;
        };
        view.cbx = function (mods) {
          var b2 = {};
          cbxPids().forEach(function (pid) {
            if (!own(D, pid)) { if (own(byId, pid)) b2[pid] = byId[pid]; return; }
            var p = calc(pid);
            if (p && price(p.price)) b2[pid] = { price: p.price };   // = build(): cbx[pid] = p.price bila sah
          });
          return cbxOf(b2, mods);
        };
        return view;
      },
      /* Apakah harga pilihan ini bergantung pada price1? (keputusan fail-closed 18-12-2026: hanya pilihan yang memang memakai
         price1 butuh webserver; pilihan terkunci / statis tetap bisa dipesan saat webserver mati.)
         Uji: view master dengan price1 "penanda" untuk SEMUA ID (900 miliar + ID) dan pengaman 50% DIMATIKAN → setiap simpul
         base/add-on/turunan pasti berubah, simpul terkunci/statis tidak. Harga sama dengan indeks statis = tidak bergantung.
         Ragu (view gagal menghitung) → dianggap bergantung (aman: minta price1). sel = it.sel pesanan: { t, pid, vk, sl, kit, mods } */
      masterDep: function (kind, sel) {
        if (!probe) { var pp = {}; M.all.forEach(function (x) { pp[x] = 900000000000 + x; }); probe = base.master(pp, { maxDelta: 0 }); }
        var a, b;
        if (kind === 'cubix') { if (!cbxPids().some(function (pid) { return own(D, pid); })) return false; a = base.cbx(sel.mods); b = probe.cbx(sel.mods); }
        else if (kind === 'kit') { if (!own(D, sel.pid)) return false; a = base.kit(sel.pid, sel.kit); b = probe.kit(sel.pid, sel.kit); }
        else if (kind === 'product') { if (!own(D, sel.pid)) return false; a = base.sel(sel.pid, sel.vk == null ? null : sel.vk, sel.sl == null ? null : sel.sl); b = probe.sel(sel.pid, sel.vk == null ? null : sel.vk, sel.sl == null ? null : sel.sl); }
        else return false;   // penawaran / Customize: harga bukan dari katalog
        if (!a) return false;   // tidak ada di indeks statis → item_unavailable, price1 tidak mengubahnya
        return !b || b.price !== a.price;
      }
    };
    var probe = null;
    return base;
  }
  return { GEN: GEN, canon: canon, build: build, check: check, open: open };
});
