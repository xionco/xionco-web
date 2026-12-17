/* ORACLE — salinan VERBATIM kode lama (sebelum Tahap A, 16-12-2026) dari v5/js/app.js (geomVariants, MERGED, poelMerge)
   dan v5/js/pay.js (window.XPAY). Dipakai parity test: modul shared/ harus memberi hasil identik dengan kode ini.
   JANGAN diubah mengikuti kode baru — file ini adalah patokan perilaku lama. */
'use strict';
function legacy() {
  var window = {};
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
  window.XPAY = {
    provider: null,
    // pilihan yang ditampilkan di panel; provider nanti bisa menyaring sesuai yang aktif
    methods: [
      { id: 'va', label: 'Virtual account', note: 'BCA · Mandiri · BNI · BRI', logos: ['bca', 'mandiri', 'bni', 'bri'] },
      { id: 'qris', label: 'QRIS', note: 'Semua e-wallet & m-banking', logos: ['qris'], hint: true },
      { id: 'card', label: 'Kartu kredit / debit', note: 'Visa · Mastercard · JCB', logos: ['visa', 'mastercard', 'jcb'] },
      { id: 'ewallet', label: 'E-wallet', note: 'GoPay · OVO · DANA · ShopeePay', logos: ['gopay', 'ovo', 'dana', 'shopeepay'] },
      { id: 'installment', label: 'Cicilan 0%', note: 'Kartu kredit & paylater', logos: ['visa', 'mastercard'], hint: true }
    ],
    /* Kode promo — CONTOH (dicek di browser). Versi live: kode & potongan divalidasi server / gateway.
       pct = persen (max = batas potongan), off = potongan rupiah, min = minimal belanja */
    promos: [
      { code: 'XIONCO10', pct: 10, max: 1500000, label: 'Diskon 10% (maks. Rp 1,5 jt)' },
      { code: 'WELCOME500', off: 500000, min: 5000000, label: 'Potongan Rp 500 rb (min. belanja Rp 5 jt)' }
    ],
    promo: function (code, sub) {
      var c = String(code || '').trim().toUpperCase(), p = this.promos.filter(function (x) { return x.code === c; })[0];
      if (!p) return { ok: false, err: 'unknown' };
      if (p.min && sub < p.min) return { ok: false, err: 'min', min: p.min, p: p };
      var d = p.pct ? Math.round(sub * p.pct / 100) : p.off || 0; if (p.max) d = Math.min(d, p.max);
      return { ok: true, code: p.code, disc: Math.min(d, sub), label: p.label };
    },
    ready: function () { return !!this.provider; },
    /* Pengiriman — tarif CONTOH per wilayah (ubah sesuai tarif resmi). cost null = dikonfirmasi tim.
       days = perkiraan hari kirim setelah barang siap. Produk ready: siap 1–2 hari; custom: produksi 14–21 hari. */
    zones: [
      { id: 'jabodetabek', label: 'Jabodetabek', cost: 0, days: [1, 3] },
      { id: 'jabar', label: 'Jawa Barat & Banten', cost: 350000, days: [2, 4] },
      { id: 'jateng', label: 'Jawa Tengah & DIY', cost: 550000, days: [3, 5] },
      { id: 'jatim', label: 'Jawa Timur', cost: 750000, days: [4, 6] },
      { id: 'bali', label: 'Bali & Nusa Tenggara', cost: 950000, days: [5, 8] },
      { id: 'sumatera', label: 'Sumatera', cost: 1200000, days: [6, 11] },
      { id: 'kalsul', label: 'Kalimantan & Sulawesi', cost: 1500000, days: [7, 13] },
      { id: 'timur', label: 'Maluku & Papua', cost: null, days: [10, 20] }
    ],
    install: { label: 'Rakit & pasang di lokasi', cost: 250000 },
    production: { ready: [1, 2], custom: [14, 21] },
    pay: function (order) {
      return Promise.resolve({ status: 'pending', ref: order.id, message: 'not-configured' });
    }
  }
  return { geomVariants: geomVariants, MERGED: MERGED, poelMerge: poelMerge, XPAY: window.XPAY };
}
module.exports = legacy;
