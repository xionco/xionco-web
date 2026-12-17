/* ==========================================================================
   XIONCO — Master Price HIG (databaseallitem.price1) untuk katalog situs
   Alur: situs → /api/master-price?ids=… (worker Cloudflare, cache ±10 menit) → xionco-webserver
         GET /api/public/master-price → { no, price1 }.
   Dipanggil shared/db.js saat memuat katalog (sebelum XVDB.ready selesai → tidak ada harga yang "meloncat").

   Aturan harga (integritas dulu) — kalkulasi di shared/price-calc.js (XPC, wajib dimuat lebih dulu):
   • Pemetaan hanya lewat higprodukID (tools/hig-ids.js), tidak pernah lewat nama.
   • Final = price1 + priceAdd (tambahan Customize terbukti); varian turunan (priceFrom: Elite / Seperti foto)
     = Final dasar + priceAdd; priceLock = harga statis (NEEDS REVIEW, ID salah, tanpa mapping).
   • price1 hanya menggantikan harga yang ada (> 0). Harga coret (was) dan Customize Studio (data/pricing.json,
     XC) TIDAK disentuh.
   • Produk bervarian: harga di kartu listing (p.price) ikut harga varian bawaan bila sebelumnya sama;
     higprodukID tingkat produk hanya dipakai bila varian menunjuk ke produk (priceFrom: []).
   • Selisih > maxDelta (bawaan 50%) dari harga statis = kemungkinan salah petakan → harga statis
     dipertahankan dan dicatat (anomali).
   • Gagal / timeout / respons rusak → harga statis data/products.json, tidak pernah 0 atau kosong.
   • Semua permintaan dikumpulkan (batch ≤ 100 ID, ID unik & urut) dan dibagi bersama (tanpa permintaan ganda).

   API: window.XMP (di Node: module.exports)
     collectIds(list)                 ID unik & urut dari simpul yang memakai harga master (XPC.uses)
     load({ ids, endpoint, … })       Promise<{ ok, prices, source: 'cache'|'network'|'none', error }> — tidak pernah reject
     apply(list, prices, { maxDelta }) ubah harga katalog di tempat → statistik
   ========================================================================== */
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('./price-calc.js') : root.XPC);
  if (node) module.exports = api;
  else root.XMP = api;
})(typeof self !== 'undefined' ? self : this, function (XPC) {
  'use strict';
  var MAX_ID = 2147483647, CHUNK = 100, TIMEOUT = 2500, FRESH = 10 * 60 * 1000, KEY = 'xionco.mp', MAX_DELTA = 0.5;

  function idOf(o) {   // hanya angka atau teks digit (bukan boolean / desimal / kosong)
    var v = o && o.higprodukID, n = typeof v === 'number' ? v : typeof v === 'string' && /^\d{1,10}$/.test(v) ? Number(v) : NaN;
    return Math.floor(n) === n && n > 0 && n <= MAX_ID ? n : null;
  }
  function priceOf(v) { var n = typeof v === 'string' && /^\s*\d{1,12}\s*$/.test(v) ? Number(v) : v; return typeof n === 'number' && isFinite(n) && n > 0 && n < 1e12 ? Math.round(n) : null; }

  function collectIds(list) {
    var seen = {}, out = [];
    if (!XPC) return out;   // tanpa kalkulator → harga master tidak dipakai sama sekali (aman)
    (list || []).forEach(function (p) {
      XPC.uses(p).forEach(function (u) { if (!seen[u.id]) { seen[u.id] = 1; out.push(u.id); } });
    });
    return out.sort(function (a, b) { return a - b; });
  }

  /** Respons worker { ok: true, prices: { no: harga } } → peta harga sah untuk ID yang diminta saja; null bila rusak. */
  function parse(j, ids) {
    if (!j || j.ok !== true || !j.prices || typeof j.prices !== 'object' || Array.isArray(j.prices)) return null;
    var out = {};
    ids.forEach(function (id) { var m = priceOf(j.prices[id]); if (m) out[id] = m; });
    return out;
  }

  /* ------------------------------------------------------------------ cache perangkat */
  function readCache(storage, now, ids) {
    try {
      var c = JSON.parse(storage.getItem(KEY) || 'null');
      if (!c || typeof c.at !== 'number' || now - c.at > FRESH || now < c.at || c.ids !== ids.join(',') || !c.prices) return null;
      var out = {};
      Object.keys(c.prices).forEach(function (k) { var m = priceOf(c.prices[k]); if (m) out[k] = m; });
      return out;
    } catch (e) { return null; }
  }
  function writeCache(storage, now, ids, prices) { try { storage.setItem(KEY, JSON.stringify({ at: now, ids: ids.join(','), prices: prices })); } catch (e) { /* penuh / privat */ } }

  /* ------------------------------------------------------------------ jaringan */
  var inflight = {};
  function fetchChunk(f, url, ms) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null, timer;
    var t = new Promise(function (_, rej) { timer = setTimeout(function () { if (ctl) ctl.abort(); rej(new Error('timeout')); }, ms); });
    var r = f(url, { headers: { Accept: 'application/json' }, signal: ctl ? ctl.signal : undefined, credentials: 'omit' }).then(function (res) {
      if (!res || !res.ok) throw new Error('HTTP ' + (res ? res.status : '?'));
      return res.json().catch(function () { throw new Error('json'); });
    });
    return Promise.race([r, t]).then(function (v) { clearTimeout(timer); return v; }, function (e) { clearTimeout(timer); throw e; });
  }

  /**
   * Ambil harga master. opts: { ids, endpoint, fetch, storage, now, timeout, log }.
   * Semua-atau-tidak: bila satu batch gagal, seluruh katalog memakai harga statis (tidak ada campuran setengah).
   * Respons yang datang setelah timeout tetap disimpan di cache (dipakai pada pemuatan berikutnya, tanpa mengubah harga di layar).
   */
  function load(opts) {
    opts = opts || {};
    var ids = (opts.ids || []).filter(function (x) { return idOf({ higprodukID: x }); });
    var f = opts.fetch || (typeof fetch === 'function' ? fetch.bind(typeof self !== 'undefined' ? self : null) : null);
    var storage = opts.storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    var now = opts.now ? opts.now() : Date.now(), log = opts.log || function () {};
    var done = function (o) { if (!o.ok) log(o.error); return o; };
    if (!ids.length) return Promise.resolve({ ok: false, prices: null, source: 'none', error: 'tanpa higprodukID' });
    if (storage) { var c = readCache(storage, now, ids); if (c) return Promise.resolve({ ok: true, prices: c, source: 'cache' }); }
    if (!f || !opts.endpoint) return Promise.resolve(done({ ok: false, prices: null, source: 'none', error: 'fetch / endpoint tidak tersedia' }));
    var key = opts.endpoint + '|' + ids.join(',');
    if (!inflight[key]) {
      var parts = [];
      for (var i = 0; i < ids.length; i += CHUNK) parts.push(ids.slice(i, i + CHUNK));
      inflight[key] = Promise.all(parts.map(function (part) {
        return fetchChunk(f, opts.endpoint + (opts.endpoint.indexOf('?') < 0 ? '?' : '&') + 'ids=' + part.join(','), (opts.timeout || TIMEOUT) * 4).then(function (j) {
          var m = parse(j, part); if (!m) throw new Error('respons tidak sah'); return m;
        });
      })).then(function (maps) {
        var all = {}; maps.forEach(function (m) { Object.keys(m).forEach(function (k) { all[k] = m[k]; }); });
        if (storage) writeCache(storage, opts.now ? opts.now() : Date.now(), ids, all);
        return all;
      });
      inflight[key].then(function () { delete inflight[key]; }, function () { delete inflight[key]; });
    }
    var timer, late = new Promise(function (_, rej) { timer = setTimeout(function () { rej(new Error('timeout ' + (opts.timeout || TIMEOUT) + ' ms')); }, opts.timeout || TIMEOUT); });
    return Promise.race([inflight[key], late]).then(function (prices) {
      clearTimeout(timer); return { ok: true, prices: prices, source: 'network' };
    }, function (e) {
      clearTimeout(timer); return done({ ok: false, prices: null, source: 'none', error: String(e && e.message || e) });
    });
  }

  /* ------------------------------------------------------------------ terapkan */
  function defaultOf(p) {
    var v = (p.variants || [])[p.variant > 0 ? p.variant : 0]; if (!v) return null;
    var s = null, subs = v.subs || [];
    for (var i = 0; i < subs.length; i++) if (subs[i].on) { s = subs[i]; break; }
    s = s || subs[0] || null;
    return (s && s.price) || v.price || null;
  }
  /**
   * Terapkan harga master ke katalog (di tempat) lewat XPC.applyProduct. Tidak pernah menulis 0 / kosong; harga coret tidak disentuh.
   * Hasil: { applied, same, kept: [{ path, id, web, master, add }], listing, locked, derived, errors }
   */
  function apply(list, prices, opts) {
    var st = { applied: 0, same: 0, kept: [], listing: 0, locked: 0, derived: 0, errors: [] };
    if (!prices || !XPC) return st;
    (list || []).forEach(function (p) {
      var r = XPC.applyProduct(p, prices, opts);
      st.applied += r.applied; st.same += r.same; st.listing += r.listing; st.locked += r.locked; st.derived += r.derived;
      st.kept = st.kept.concat(r.kept); st.errors = st.errors.concat(r.errors);
    });
    return st;
  }

  return { collectIds: collectIds, parse: parse, load: load, apply: apply, defaultOf: defaultOf, _readCache: readCache, KEY: KEY, FRESH: FRESH, CHUNK: CHUNK, MAX_DELTA: MAX_DELTA };
});
