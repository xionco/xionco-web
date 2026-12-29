/* ==========================================================================
   XIONCO — Normalisasi katalog yang MEMENGARUHI HARGA & identitas varian (dipakai browser v5 & server)
   Dipindah apa adanya dari v5/js/app.js (Tahap A server-side price validation, 16-12-2026):
     poelMerge(list)    POEL + POEL tanpa headboard → satu produk: Model (Headboard / No headboard) × Ukuran
     geomVariants(p)    GEOM → Frame × Top table (semua kombinasi = harga dasar)
     MERGED             produk lama yang dilebur → { to, v } (tautan lama #/p/<id>)
     displayName(p)     nama yang tampil (lampu: seri + kode) — dipakai indeks harga & app.js (nameLamp)
     normalize(list)    poelMerge + geomVariants — urutan & hasil sama dengan normCatalog() di app.js
   Normalisasi tampilan saja (warna Mid Grey, model 3D tambahan) TETAP di app.js.
   Perilaku dikunci parity test (tests/catalog-norm.test.js) terhadap salinan kode lama di tests/fixtures/legacy-pricing.js.
   API: window.XCN (di Node: module.exports)
   ========================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.XCN = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  /* C114 (pemilik): "GEOM variantnya ada 2: frame white | grey | black, toptable white | grey | black" — varian = Frame,
     sub-varian = Top table; harga & coret sama dengan toko; foto mengikuti warna daun meja (foto toko Putih / Abu-abu / Hitam);
     model per kombinasi (assets/items/geom/model-<frame>-<top>.glb) → ganti pilihan = warna berganti di tempat. */
  function geomVariants(p) {
    var old = p.variants || [], o = function (k) { return old.filter(function (v) { return v.key === k; })[0] || old[0] || {}; };
    var img = { white: o('Putih').img, grey: o('Abu-abu').img, black: o('Hitam').img }, L = { white: 'White', grey: 'Grey', black: 'Black' };
    var HX = { white: '#ecebe8', grey: '#8d8e8f', black: '#1f1f1f' }, base = old[0] || {};
    p._geom = 1; p.vTitle = 'Frame'; p.sTitle = 'Top table'; p.vmodels = {};
    p.variants = ['white', 'grey', 'black'].map(function (f, i) {
      return { key: 'frame-' + f, label: L[f], group: '', hex: HX[f], price: base.price || p.price, was: base.was || p.was, img: img[f] || base.img, on: i === 0,
        subs: ['white', 'grey', 'black'].map(function (t, j) { p.vmodels[L[f] + '|' + L[t]] = 'assets/items/geom/model-' + f + '-' + t + '.glb'; return { label: L[t], hex: HX[t], price: base.price || p.price, was: base.was || p.was, img: img[t] || base.img, on: j === 0 }; }) };
    });
    p.variant = 0; p.model = 'assets/items/geom/model-white-white.glb';
  }
  /* C114 (pemilik): "POEL divan ada 2 produk, padahal tinggal dimasukkan ke dalam variant untuk no headrestnya" — POEL tanpa
     headboard dilebur jadi varian POEL: Model (Headboard / No headboard) x Ukuran (90–200 cm), harga & foto tiap ukuran dari
     produk asalnya (harga toko tidak berubah). Produk lama disembunyikan dari daftar; tautannya membuka POEL varian No headboard. */
  var MERGED = { 'poel-platform-bed-no-headrest': { to: 'poel', v: 'no-headboard' } };
  function poelMerge(list) {
    var a = list.filter(function (p) { return p && p.id === 'poel'; })[0], b = list.filter(function (p) { return p && p.id === 'poel-platform-bed-no-headrest'; })[0];
    if (!a || !b || a._merged) return list.filter(function (p) { return !(p && MERGED[p.id] && a); });
    var sz = function (l) { return String(l).replace(/\s+/g, ''); }, vm = {};
    var subs = function (p, key) { return (p.variants || []).map(function (v, i) { var lab = sz(v.label); vm[key + '|' + lab] = (p.vmodels && (p.vmodels[v.label] || p.vmodels[lab])) || p.model; return { label: lab, price: v.price, was: v.was, img: v.img, on: i === 0 }; }); };
    var sa = subs(a, 'Headboard'), sb = subs(b, 'No headboard');
    a.variants = [{ key: 'headboard', label: 'Headboard', group: '', price: sa[0] && sa[0].price, was: sa[0] && sa[0].was, img: a.img, on: true, subs: sa },
      { key: 'no-headboard', label: 'No headboard', group: '', price: sb[0] && sb[0].price, was: sb[0] && sb[0].was, img: b.img, on: false, subs: sb }];
    a.vmodels = vm; a.variant = 0; a.vTitle = 'Model'; a.sTitle = 'Ukuran'; a.type = 'Platform bed · divan'; a._merged = 1;
    return list.filter(function (p) { return p !== b; });
  }
  /* Nama lampu lengkap (C113) — "AETHER CLOUD" + "Q1" → "AETHER CLOUD - Q1". Dipindah dari app.js: nama item pesanan dicocokkan server
     dengan nama di indeks harga, jadi browser & indeks wajib memakai aturan nama yang sama. nameLamp(p) mengubah p di tempat. */
  function isLamp(p) { return p && (p.cat === 'lighting' || (p.kats || []).indexOf('Lightings') >= 0); }
  function lampMountOf(p) {
    var t = [p.name, p.type, p.shopName].join(' ').toLowerCase();
    if (p.mount) return p.mount;
    if (/\bsky\b|pendant|ceiling|chandelier|gantung|plafon/.test(t)) return 'ceiling';
    if (/\bcloud\b|wall light|dinding/.test(t)) return 'wall';
    if (/\bhill\b|table lamp|lampu meja/.test(t)) return 'table';
    if (/\bterra\b|floor|standing|lantai/.test(t)) return 'floor';
    return 'auto';
  }
  var LAMP_T = { ceiling: 'Pendant light', wall: 'Wall light', floor: 'Floor lamp', table: 'Table lamp', auto: 'Light' };
  function nameLamp(p) {
    if (!isLamp(p)) return;
    var m = String(p.type || '').match(/^(?:(Sky|Cloud|Terra)\s+)?([A-Za-z]{1,3}\s?\d+[A-Za-z0-9]*)(?:\s*·\s*(.+))?$/);
    if (!m) {   // kode sudah di nama (AETHER SKY V1, VOID SKY VX1) → tanda pisah; jenis 'Lightings' → jenis lampu
      var mm = String(p.name || '').match(/^(.*?)\s+([A-Z]{1,3}\d+[A-Z0-9]*)$/);
      if (!mm) return;
      if (!p.mount) p.mount = lampMountOf(p);
      p.name = mm[1] + ' - ' + mm[2]; if (/^lightings?$/i.test(p.type || '')) p.type = LAMP_T[p.mount] || 'Light';
      return;
    }
    if (!p.mount) p.mount = lampMountOf(p);
    var base = String(p.name || ''), ser = m[1] ? m[1].toUpperCase() : '';
    if (ser && /\bSERIES\b/.test(base)) base = base.replace(/\bSERIES\b/, ser);
    else if (ser && base.indexOf(ser) < 0) base += ' ' + ser;
    p.name = base + ' - ' + m[2].toUpperCase();
    p.type = m[3] || LAMP_T[p.mount] || 'Light';
  }
  // nama yang tampil di situs (tanpa mengubah p)
  function displayName(p) { var q = Object.assign({}, p); nameLamp(q); return q.name; }
  // sama dengan normCatalog(): poelMerge dulu, lalu GEOM sekali per produk (p._geom)
  function normalize(list) {
    list = poelMerge(list);
    list.forEach(function (p) { if (p && p.id === 'geom' && !p._geom) geomVariants(p); });
    return list;
  }
  return { MERGED: MERGED, poelMerge: poelMerge, geomVariants: geomVariants, normalize: normalize, isLamp: isLamp, lampMountOf: lampMountOf, LAMP_T: LAMP_T, nameLamp: nameLamp, displayName: displayName };
});
