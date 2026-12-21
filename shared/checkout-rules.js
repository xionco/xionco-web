/* ==========================================================================
   XIONCO — Aturan biaya checkout (dipakai browser v5 & server)
   Dipindah apa adanya dari v5/js/pay.js (Tahap A server-side price validation, 16-12-2026):
     promos / promo(code, sub)   kode promo & potongan
     zones                       ongkir per wilayah (+ perkiraan hari kirim)
     install                     biaya rakit & pasang di lokasi (per pesanan)
   v5/js/pay.js (window.XPAY) membaca nilai dari sini — nilai & hasil tidak berubah.
   Perilaku dikunci parity test (tests/checkout-rules.test.js) terhadap salinan kode lama di tests/fixtures/legacy-pricing.js.
   API: window.XCR (di Node: module.exports)
   ========================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.XCR = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  /* Kode promo — CONTOH (dicek di browser). Versi live: kode & potongan divalidasi server / gateway.
     pct = persen (max = batas potongan), off = potongan rupiah, min = minimal belanja */
  var promos = [
    { code: 'XIONCO10', pct: 10, max: 1500000, label: 'Diskon 10% (maks. Rp 1,5 jt)' },
    { code: 'WELCOME500', off: 500000, min: 5000000, label: 'Potongan Rp 500 rb (min. belanja Rp 5 jt)' }
  ];
  // list: daftar promo yang dipakai (bawaan: promos di atas) — XPAY.promo meneruskan XPAY.promos
  function promo(code, sub, list) {
    var c = String(code || '').trim().toUpperCase(), p = (list || promos).filter(function (x) { return x.code === c; })[0];
    if (!p) return { ok: false, err: 'unknown' };
    if (p.min && sub < p.min) return { ok: false, err: 'min', min: p.min, p: p };
    var d = p.pct ? Math.round(sub * p.pct / 100) : p.off || 0; if (p.max) d = Math.min(d, p.max);
    return { ok: true, code: p.code, disc: Math.min(d, sub), label: p.label };
  }
  /* Pengiriman — tarif CONTOH per wilayah (ubah sesuai tarif resmi). cost null = dikonfirmasi tim.
     days = perkiraan hari kirim setelah barang siap. */
  var zones = [
    { id: 'jabodetabek', label: 'Jabodetabek', cost: 0, days: [1, 3] },
    { id: 'jabar', label: 'Jawa Barat & Banten', cost: 350000, days: [2, 4] },
    { id: 'jateng', label: 'Jawa Tengah & DIY', cost: 550000, days: [3, 5] },
    { id: 'jatim', label: 'Jawa Timur', cost: 750000, days: [4, 6] },
    { id: 'bali', label: 'Bali & Nusa Tenggara', cost: 950000, days: [5, 8] },
    { id: 'sumatera', label: 'Sumatera', cost: 1200000, days: [6, 11] },
    { id: 'kalsul', label: 'Kalimantan & Sulawesi', cost: 1500000, days: [7, 13] },
    { id: 'timur', label: 'Maluku & Papua', cost: null, days: [10, 20] }
  ];
  var install = { label: 'Rakit & pasang di lokasi', cost: 250000 };
  return { promos: promos, promo: promo, zones: zones, install: install };
});
