/* RANCANGAN — kalkulator harga terpusat (Base HIG + opsi situs). BELUM dipakai situs, worker, atau checkout.
   Tidak dimuat oleh halaman mana pun; hanya diuji dengan data dummy (tests/price-calculator-design.test.js).

   Satu fungsi murni untuk browser dan server:
     quote(req, ctx) → { ok, base, lines, unit, qty, total } | { ok:false, error }
     verify(line, ctx) → { ok, expected } — dipakai backend untuk menolak total yang tidak cocok

   req = { productId, variant?, sub?, options?: { [grup]: id | id[] }, size?: { w, d, w0, d0 }, qty }
   ctx = {
     catalog: { [productId]: { baseId?, fallback?, groups?: [grup…], variants?: { [key]: { baseId?, fallback?, subs?: {…} } } } },
     master:  { [baseId]: price1 } | null      // null = API gagal → pakai fallback
     rules:   { round, size: { min, max }, groups: { [grup]: { type: 'one'|'many', options: { [id]: { add } } } } }
   }
   Aturan:
   1. Base = price1 dari node terdalam yang dipilih (sub → varian → produk). Tidak valid / gagal → fallback statis node itu.
      Tidak ada keduanya → error 'no-price' (jalur penawaran). Base tidak pernah 0.
   2. Opsi hanya dari rules situs; grup harus diizinkan untuk produk; id harus ada; 'one' = satu pilihan; duplikat dihitung sekali.
      Opsi tidak dikenal → seluruh quote ditolak (bukan diabaikan diam-diam).
   3. Ukuran (opsional) mengalikan Base saja (rasio lebar × rasio dalam, dibatasi rules.size). Opsi = tambahan tetap.
   4. Harga coret (was) tidak dibaca sama sekali.
   5. unit = bulatkan(Base × faktor ukuran + Σ opsi); total = unit × qty (qty bilangan bulat 1–99). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.XPRICE = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var MAX_QTY = 99;
  var posInt = function (n) { return typeof n === 'number' && Number.isInteger(n) && n > 0 && n <= 1e10; };
  var fail = function (error, detail) { return { ok: false, error: error, detail: detail || null }; };

  function pick(entry, req) {
    var node = entry, chain = [entry];
    if (req.variant != null) {
      var v = entry.variants && entry.variants[req.variant]; if (!v) return null;
      node = v; chain.push(v);
      if (req.sub != null) { var s = v.subs && v.subs[req.sub]; if (!s) return null; node = s; chain.push(s); }
    } else if (entry.variants && Object.keys(entry.variants).length) return null;   // produk bervarian wajib memilih varian
    return { node: node, chain: chain };
  }

  function quote(req, ctx) {
    req = req || {}; ctx = ctx || {};
    var entry = ctx.catalog && ctx.catalog[req.productId];
    if (!entry) return fail('unknown-product');
    var sel = pick(entry, req);
    if (!sel) return fail('unknown-variant');
    var qty = req.qty == null ? 1 : req.qty;
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) return fail('bad-qty');

    // 1. Base
    var baseId = sel.node.baseId, m = ctx.master && baseId != null ? ctx.master[baseId] : null, base, source;
    if (posInt(m)) { base = m; source = 'master'; }
    else if (posInt(sel.node.fallback)) { base = sel.node.fallback; source = 'fallback'; }
    else return fail('no-price');
    var rules = ctx.rules || {}, lines = [{ kind: 'base', key: baseId != null ? 'hig:' + baseId : 'static', amount: base }];

    // 3. Ukuran: mengalikan Base saja
    var run = base;
    if (req.size) {
      var z = req.size, lim = rules.size || { min: 0.5, max: 2 };
      if (!(z.w > 0 && z.d > 0 && z.w0 > 0 && z.d0 > 0)) return fail('bad-size');
      var f = (z.w / z.w0) * (z.d / z.d0);
      if (f < lim.min || f > lim.max) return fail('bad-size');
      if (f !== 1) { var dz = base * f - base; run += dz; lines.push({ kind: 'size', key: z.w + 'x' + z.d, amount: dz }); }
    }

    // 2. Opsi dari aturan situs
    var allowed = entry.groups || [], groups = rules.groups || {}, opts = req.options || {};
    var gkeys = Object.keys(opts);
    for (var i = 0; i < gkeys.length; i++) {
      var g = gkeys[i], def = groups[g];
      if (!def || allowed.indexOf(g) < 0) return fail('bad-option', g);
      var ids = Array.isArray(opts[g]) ? opts[g] : [opts[g]];
      if (def.type === 'one' && ids.length !== 1) return fail('bad-option', g);
      var seen = {};
      for (var j = 0; j < ids.length; j++) {
        var id = ids[j], o = def.options && Object.prototype.hasOwnProperty.call(def.options, id) ? def.options[id] : null;
        if (!o || !(o.add === 0 || posInt(o.add))) return fail('bad-option', g + '.' + id);
        if (seen[id]) continue; seen[id] = 1;   // dihitung sekali
        if (o.add) { run += o.add; lines.push({ kind: 'option', key: g + '.' + id, amount: o.add }); }
      }
    }

    var r = rules.round || 1, unit = Math.round(run / r) * r;
    if (!posInt(unit)) return fail('no-price');
    return { ok: true, base: { id: baseId != null ? baseId : null, amount: base, source: source }, lines: lines, unit: unit, qty: qty, total: unit * qty };
  }

  /** Backend: hitung ulang dari req, bandingkan dengan harga yang dikirim browser. */
  function verify(line, ctx) {
    var q = quote(line && line.req, ctx);
    if (!q.ok) return { ok: false, error: q.error };
    if (line.unit !== q.unit || line.total !== q.total) return { ok: false, error: 'mismatch', expected: { unit: q.unit, total: q.total } };
    return { ok: true, expected: { unit: q.unit, total: q.total } };
  }

  return { quote: quote, verify: verify, MAX_QTY: MAX_QTY };
}));
