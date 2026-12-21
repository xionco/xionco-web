/* ==========================================================================
   XIONCO — Price Calculator katalog: Base Price HIG + komponen tambahan situs
   Dipakai shared/master-price.js (apply) di browser & Node. Tidak mengubah apa pun bila tidak ada harga master.

   Field per simpul harga (produk / varian / sub-varian) di data/products.json & v5/js/catalog.js:
     price        harga cadangan yang valid = Final saat ini (dipakai sistem lama: listing, detail, tas, checkout)
     higprodukID  ID databaseallitem → Base = price1
     priceAdd     [{ k, add }] tambahan Customize terbukti (tools/price-options.js) atau Elite (tools/curate.js)
     priceFrom    [] (harga produk) | [kunci varian] | [kunci varian, label sub] → simpul dasar varian turunan
     priceLock    true → harga TIDAK ditimpa harga master (NEEDS REVIEW, ID salah, tanpa mapping, …)
     priceLockReason  wajib bila priceLock — kode dari LOCK_REASONS (docs/master-price/aturan-harga.md)

   Aturan harga eksplisit per simpul — ruleOf(p, node), satu-satunya penentu (dipakai compute & uses):
     locked   priceLock                  → price (statis)
     derived  priceFrom                  → Final(dasar) + Σ priceAdd
     addon    higprodukID + priceAdd > 0 → price1 + Σ priceAdd
     base     higprodukID                → price1
     static   tanpa higprodukID / varian buatan tanpa priceFrom / kartu listing produk bervarian → price
     none     tanpa harga (melalui penawaran)
   Pengaman: tanpa price1 sah / referensi rusak / komponen tidak sah / hasil ≤ 0 / selisih > maxDelta → price (statis).
   Cadangan TIDAK pernah ditambah priceAdd lagi (price sudah termasuk tambahan) → tidak ada double counting.

   API: window.XPC (di Node: module.exports)
     check(p)                        → [kesalahan] validasi referensi, komponen & alasan kunci satu produk (tanpa harga master)
     ruleOf(p, node)                 → 'locked' | 'derived' | 'addon' | 'base' | 'static' | 'none'
     LOCK_REASONS                    → { kode: arti } alasan priceLock yang sah
     uses(p)                         → simpul yang memakai harga master [{ node, id, path }]
     compute(p, prices, opts)        → { finals: Map(node → harga), notes } tanpa mengubah p
     applyProduct(p, prices, opts)   → tulis Final ke price (di tempat) + statistik
   ========================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.XPC = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var MAX_ID = 2147483647, MAX_DELTA = 0.5, KEY_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/;
  /* Alasan priceLock yang sah (kode stabil; arti lengkap & tindakan di docs/master-price/aturan-harga.md).
     'approved' = keputusan bisnis tercatat (LOCKED_PRICE); kode lain = kunci teknis menunggu perbaikan / keputusan. */
  var LOCK_REASONS = {
    approved: 'harga dikunci atas keputusan bisnis tercatat',
    missing_mapping: 'tanpa higprodukID',
    invalid_mapping: 'higprodukID menunjuk master item yang salah',
    invalid_master: 'price1 master kosong / tidak sah',
    pattern_x115: 'price1 = harga situs × 1,15 (menunggu keputusan)',
    swapped: 'harga tertukar dengan simpul lain',
    typo: 'salah ketik harga katalog',
    rounding: 'selisih kecil ≤ Rp1.000',
    size_doubt: 'kemungkinan ID ukuran lain',
    shared_id: 'beberapa varian berbagi ID tanpa varian dasar = price1',
    unapproved_option: 'tambahan opsi belum terbukti (tidak ada di tools/price-options.js)',
    unexplained: 'selisih belum terjelaskan',
    base_locked: 'turunan dari simpul dasar yang terkunci / tanpa harga',
    derived_rule: 'rumus turunan tidak cocok dengan tools/curate.js'
  };

  function idOf(o) {
    var v = o && o.higprodukID;
    if (typeof v === 'string' && /^\s*\d{1,10}\s*$/.test(v)) v = Number(v);
    return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= MAX_ID ? v : null;
  }
  function priceOf(v) { var n = typeof v === 'string' && /^\s*\d{1,12}\s*$/.test(v) ? Number(v) : v; return typeof n === 'number' && isFinite(n) && n > 0 && n < 1e12 ? Math.round(n) : null; }

  /** Σ priceAdd → { ok, sum } — tiap komponen { k: kunci unik, add: bilangan bulat ≥ 0 }. Kunci ganda = double counting → tidak sah. */
  function addOf(node) {
    var a = node.priceAdd;
    if (a == null) return { ok: true, sum: 0 };
    if (!Array.isArray(a)) return { ok: false, error: 'priceAdd bukan daftar' };
    var seen = {}, sum = 0;
    for (var i = 0; i < a.length; i++) {
      var c = a[i];
      if (!c || typeof c.k !== 'string' || !KEY_RE.test(c.k)) return { ok: false, error: 'priceAdd.k tidak sah' };
      if (seen[c.k]) return { ok: false, error: 'priceAdd ganda: ' + c.k };
      if (typeof c.add !== 'number' || !Number.isInteger(c.add) || c.add < 0 || c.add > 1e10) return { ok: false, error: 'priceAdd.add tidak sah: ' + c.k };
      seen[c.k] = 1; sum += c.add;
    }
    return { ok: true, sum: sum };
  }

  /** Simpul dari path priceFrom: [] = produk, [kunci varian], [kunci varian, label sub]. Kunci/label harus unik. */
  function refOf(p, path) {
    if (!Array.isArray(path) || path.length > 2) return null;
    if (!path.length) return p;
    var vs = (p.variants || []).filter(function (v) { return v && v.key === path[0]; });
    if (vs.length !== 1) return null;
    if (path.length === 1) return vs[0];
    var ss = (vs[0].subs || []).filter(function (s) { return s && s.label === path[1]; });
    return ss.length === 1 ? ss[0] : null;
  }

  function nodes(p) {
    var out = [{ node: p, path: p.id, kind: 'produk' }];
    (p.variants || []).forEach(function (v) {
      out.push({ node: v, path: p.id + ' › ' + (v.label || v.key), kind: 'varian' });
      (v.subs || []).forEach(function (s) { out.push({ node: s, path: p.id + ' › ' + (v.label || v.key) + ' › ' + s.label, kind: 'sub' }); });
    });
    return out;
  }
  // harga produk dipakai sebagai harga sendiri bila produk tanpa varian, atau bila ada varian yang menunjuk ke produk (priceFrom: [])
  function productIsBase(p) {
    if (!p.variants || !p.variants.length) return true;
    return nodes(p).some(function (n) { return n.node !== p && Array.isArray(n.node.priceFrom) && !n.node.priceFrom.length; });
  }

  /** Aturan harga satu simpul — satu-satunya penentu jalur kalkulasi (compute & uses memakai ini). */
  function ruleOf(p, o, base) {
    if (!priceOf(o.price)) return 'none';
    if (o.priceLock === true) return 'locked';
    if (o.priceFrom != null) return 'derived';
    if (o.auto || (o === p && !(base != null ? base : productIsBase(p))) || !idOf(o)) return 'static';
    var a = addOf(o);
    return a.ok && a.sum > 0 ? 'addon' : 'base';
  }

  /** Validasi referensi, komponen & alasan kunci satu produk (statis, tanpa harga master). */
  function check(p) {
    var errs = [];
    nodes(p).forEach(function (n) {
      var o = n.node, a = addOf(o);
      if (o.priceLock != null && o.priceLock !== true) errs.push(n.path + ': priceLock harus true');
      if (o.priceLock === true && !Object.prototype.hasOwnProperty.call(LOCK_REASONS, o.priceLockReason)) errs.push(n.path + ': priceLock tanpa priceLockReason sah' + (o.priceLockReason != null ? ' (' + o.priceLockReason + ')' : ''));
      if (o.priceLockReason != null && o.priceLock !== true) errs.push(n.path + ': priceLockReason tanpa priceLock');
      if (!a.ok) errs.push(n.path + ': ' + a.error);
      if (o.priceFrom != null) {
        var b = refOf(p, o.priceFrom);
        if (!b) { errs.push(n.path + ': priceFrom tidak ditemukan / ambigu ' + JSON.stringify(o.priceFrom)); return; }
        if (b === o) { errs.push(n.path + ': priceFrom menunjuk dirinya'); return; }
        var seen = [o], x = b;
        while (x && x.priceFrom != null) { if (seen.indexOf(x) >= 0) { errs.push(n.path + ': priceFrom berputar'); return; } seen.push(x); x = refOf(p, x.priceFrom); }
        if (priceOf(o.price) && a.ok && priceOf(b.price) + a.sum !== priceOf(o.price)) errs.push(n.path + ': price ≠ dasar + priceAdd (' + o.price + ' vs ' + b.price + ' + ' + a.sum + ')');
      } else if (a.ok && a.sum && !idOf(o)) errs.push(n.path + ': priceAdd tanpa higprodukID / priceFrom');
    });
    return errs;
  }

  /** Simpul yang memakai harga master (untuk dimuat lewat /api/master-price). */
  function uses(p) {
    var base = productIsBase(p);
    return nodes(p).filter(function (n) {
      var r = ruleOf(p, n.node, base);
      return r === 'base' || r === 'addon';
    }).map(function (n) { return { node: n.node, id: idOf(n.node), path: n.path }; });
  }

  /** Final setiap simpul berharga — tidak mengubah p. notes: { kept: anomali, errors, locked, derived }. */
  function compute(p, prices, opts) {
    var maxDelta = opts && opts.maxDelta != null ? opts.maxDelta : MAX_DELTA;
    var finals = new Map(), notes = { kept: [], errors: [], locked: 0, derived: 0, master: 0 };
    var useP = productIsBase(p), all = nodes(p), pathOf = new Map(all.map(function (n) { return [n.node, n.path]; }));
    function fin(o, depth) {
      if (finals.has(o)) return finals.get(o);
      var s = priceOf(o.price), r = s;
      if (!s) { finals.set(o, null); return null; }
      if (depth > 4) { notes.errors.push(pathOf.get(o) + ': priceFrom terlalu dalam'); finals.set(o, s); return s; }
      var a = addOf(o), rule = ruleOf(p, o, useP);
      if (rule === 'locked') notes.locked++;
      else if (!a.ok) notes.errors.push(pathOf.get(o) + ': ' + a.error);
      else if (rule === 'derived') {
        var b = refOf(p, o.priceFrom), bf = b && b !== o ? fin(b, depth + 1) : null;
        if (!bf) notes.errors.push(pathOf.get(o) + ': priceFrom tidak sah');
        else if (priceOf(b.price) + a.sum !== s) notes.errors.push(pathOf.get(o) + ': price ≠ dasar + priceAdd (dibiarkan statis)');
        else { r = bf + a.sum; notes.derived++; }
      } else if (rule === 'base' || rule === 'addon') {
        var id = idOf(o), m = prices ? priceOf(prices[id]) : null;
        if (m) {
          var v = m + a.sum;
          if (maxDelta > 0 && Math.abs(v - s) / s > maxDelta) notes.kept.push({ path: pathOf.get(o), id: id, web: s, master: m, add: a.sum });
          else { r = v; notes.master++; }
        }
      }
      if (!priceOf(r)) r = s;   // tidak pernah 0 / kosong
      finals.set(o, r);
      return r;
    }
    all.forEach(function (n) { fin(n.node, 0); });
    return { finals: finals, notes: notes, productIsBase: useP };
  }

  function defaultOf(p, get) {
    var v = (p.variants || [])[p.variant > 0 ? p.variant : 0]; if (!v) return null;
    var s = null, subs = v.subs || [];
    for (var i = 0; i < subs.length; i++) if (subs[i].on) { s = subs[i]; break; }
    s = s || subs[0] || null;
    return (s && get(s)) || get(v) || null;
  }

  /** Tulis Final ke price (di tempat). was tidak disentuh. Statistik: { applied, same, kept, listing, locked, derived, errors }. */
  function applyProduct(p, prices, opts) {
    var st = { applied: 0, same: 0, kept: [], listing: 0, locked: 0, derived: 0, errors: [] };
    var c = compute(p, prices, opts), hasV = !!(p.variants && p.variants.length);
    var before = hasV ? defaultOf(p, function (o) { return priceOf(o.price); }) : null;
    st.kept = c.notes.kept; st.errors = c.notes.errors; st.locked = c.notes.locked; st.derived = c.notes.derived;
    nodes(p).forEach(function (n) {
      var o = n.node;
      if (o === p && hasV && !c.productIsBase) return;   // kartu listing diatur di bawah
      var f = c.finals.get(o), s = priceOf(o.price);
      if (!f || !s) return;
      if (f === s) { if (!o.auto && o.priceLock !== true && (idOf(o) || o.priceFrom != null)) st.same++; return; }
      o.price = f; st.applied++;
    });
    if (hasV && !c.productIsBase) {   // kartu listing = harga varian bawaan (bila memang begitu sebelumnya)
      var after = defaultOf(p, function (o) { return priceOf(o.price); });
      if (before && after && after !== before && priceOf(p.price) === before) { p.price = after; st.listing++; }
    }
    return st;
  }

  return { check: check, ruleOf: ruleOf, LOCK_REASONS: LOCK_REASONS, uses: uses, compute: compute, applyProduct: applyProduct, addOf: addOf, refOf: refOf, productIsBase: productIsBase, idOf: idOf, priceOf: priceOf, MAX_DELTA: MAX_DELTA };
});
