/* ==========================================================================
   XIONCO — Normalisasi katalog yang MEMENGARUHI HARGA & identitas varian (dipakai browser v5 & server)
   Dipindah apa adanya dari v5/js/app.js (Tahap A server-side price validation, 16-12-2026):
     poelMerge(list)    POEL + POEL tanpa headboard → satu produk: Model (Headboard / No headboard) × Ukuran
     geomVariants(p)    GEOM → Frame × Top table (semua kombinasi = harga dasar)
     MERGED             produk lama yang dilebur → { to, v } (tautan lama #/p/<id>)
     normalize(list)    poelMerge + geomVariants — urutan & hasil sama dengan normCatalog() di app.js
   Normalisasi tampilan saja (warna Mid Grey, nama lampu, model 3D tambahan) TETAP di app.js.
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
  // sama dengan normCatalog(): poelMerge dulu, lalu GEOM sekali per produk (p._geom)
  function normalize(list) {
    list = poelMerge(list);
    list.forEach(function (p) { if (p && p.id === 'geom' && !p._geom) geomVariants(p); });
    return list;
  }
  return { MERGED: MERGED, poelMerge: poelMerge, geomVariants: geomVariants, normalize: normalize };
});
