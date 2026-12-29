/* ==========================================================================
   XIONCO — Aturan biaya checkout v10 (dipakai browser v10 & server, payload ver 'c2')
   Dipindah apa adanya dari v10/js/pay.js (29 Des 2026) supaya server menghitung ongkir & rakit yang sama dengan halaman:
     ship(lines, address)    ongkir Jabodetabek menurut kelas ukuran × zona kota; luar Jabodetabek = null (kargo, dikonfirmasi admin)
     rakit(lines, address)   biaya rakit divan (Jabodetabek)      · kelasOf(line) kelas ukuran S / M / L / free
     promos / promo(code, sub)   sama dengan v5 — dari shared/checkout-rules.js
   lines = [{ id, q, custom, sofa }]. Perkiraan tarif kargo (js/kargo.js) hanya informasi tampilan dan tetap di v10/js/pay.js.
   v5 (payload 'c1') tetap memakai shared/checkout-rules.js.   API: window.XCR10 (di Node: module.exports)
   ========================================================================== */
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('./checkout-rules.js') : root.XCR);
  if (node) module.exports = api;
  else root.XCR10 = api;
})(typeof self !== 'undefined' ? self : this, function (XCR) {
  'use strict';
  return {
    promos: XCR.promos,
    promo: XCR.promo,
    /* Pengiriman (pemilik no. 225, 23 Des: "ongkir itu ada databasenya, coba check di xionco chat").
       Jabodetabek: tabel ongkir HIG system (13 kota/kabupaten, salinan 23 Des; sama dengan aturan system xionco.shop di
       XIONCO Chat, Admin Book 2025 sheet ONGKIR DATABASE). Ongkir per barang menurut kelas ukuran S/M/L, semua barang
       dijumlah, paling tinggi "max" per pesanan. Kota di luar 13 itu (mis. Kepulauan Seribu) = luar Jabodetabek.
       Barang tanpa kelas (kosong di system, EACH & VAZRA yang tidak memakai kurir toko) = dikonfirmasi admin, bukan Rp 0.
       Luar Jabodetabek: ekspedisi kargo dengan packing kayu; ongkir + packing dihitung dari volume, dikonfirmasi admin dan
       ditagih terpisah (cost null).
       days = perkiraan hari kirim setelah barang siap. Jabodetabek: kurir toko, Senin–Sabtu. Zona lain: median estimasi
       ekspedisi kargo yang ditanyakan admin (XIONCO Chat › Kargo luar kota, 335 tarif, dihitung sejak barang berangkat).
       Produk ready: siap 1–3 hari (pemilik 24 Des, no. 227: "lama produksi sementara 1-3 hari ready"); custom: produksi 14–21 hari. */
    zones: [
      { id: 'jabodetabek', label: 'Jabodetabek', cost: 'kelas', days: [1, 3] },
      { id: 'jabar', label: 'Jawa Barat & Banten', cost: null, days: [3, 4] },
      { id: 'jateng', label: 'Jawa Tengah & DIY', cost: null, days: [4, 5] },
      { id: 'jatim', label: 'Jawa Timur', cost: null, days: [4, 6] },
      { id: 'bali', label: 'Bali & Nusa Tenggara', cost: null, days: [10, 12] },
      { id: 'sumatera', label: 'Sumatera', cost: null, days: [7, 9] },
      { id: 'kalsul', label: 'Kalimantan & Sulawesi', cost: null, days: [12, 14] },
      { id: 'timur', label: 'Maluku & Papua', cost: null, days: [16, 21] }
    ],
    ongkir: {
      // zona 1 = Jakarta Barat, Jakarta Selatan, Kota Tangerang Selatan · zona 2 = Jakarta Pusat, Timur, Utara ·
      // zona 3 = Kota Depok, Kota & Kab. Bogor, Kota & Kab. Tangerang, Kota & Kab. Bekasi
      tarif: { 1: { S: 25000, M: 50000, L: 75000, max: 225000 }, 2: { S: 50000, M: 75000, L: 100000, max: 275000 }, 3: { S: 75000, M: 100000, L: 150000, max: 375000 } },
      kota: { 'jakarta barat': 1, 'jakarta selatan': 1, 'tangerang selatan': 1, 'jakarta pusat': 2, 'jakarta timur': 2, 'jakarta utara': 2, depok: 3, bogor: 3, tangerang: 3, bekasi: 3 },
      /* Kelas ukuran per produk (id katalog): kelas di system (salinan HIG di XIONCO Chat), lalu aturan kelas tim admin
         17–18 Nov yang menang bila berbeda (mis. POEL S + rakit, lampu AETHER / VOID S, seri SF2S / SF3S L).
         free = akrilik (dikirim gratis ongkir). Sofa custom = L (Admin Book). Tim IT menggantinya dengan kelas HIG langsung. */
      kelas: {
      S: ['aether', 'aether-cloud-ae2', 'aether-cloud-ae8', 'aether-cloud-b83', 'aether-cloud-k100', 'aether-cloud-q1', 'aether-cloud-sq2', 'aether-k40', 'aether-series-cloud-m1', 'aether-series-cloud-r7', 'aether-series-cloud-rx7', 'aether-series-magnetic-track-light', 'aether-series-sky-b83', 'aether-series-sky-v2', 'aether-series-sky-z1', 'aether-sky', 'aether-sky-r100', 'aether-sky-r150', 'aether-sky-v1-ceiling-lamp', 'aether-sky-v3', 'aether-standing-side-floor-lamp', 'aether-terra-x3', 'aether-terra-x4', 'aieru-wood-dining-stool', 'astral-ottoman', 'cubix-series-1-seater-ac-kayu-terang', 'cubix-series-1-seater-al-kayu-terang', 'cubix-series-meja-sudut-side', 'cubix-series-ottoman-kayu-terang', 'cubix-series-throw-pillow-b', 'cubix-series-throw-pillow-set', 'cubixct', 'hexter', 'hout', 'nora', 'nora-bar-stool', 'oz-floor-lamp-stand', 'pluq', 'poel', 'poel-platform-bed-no-headrest', 'qaztac', 'recta', 'rhombio-puff-ottoman', 'somno', 'somno-bed-pillow', 'tesse-kursi-puff-ottoman', 'uruz', 'void-cloud-az8', 'void-cloud-bg7', 'void-cloud-cl03', 'void-cloud-g2', 'void-cloud-g8', 'void-cloud-gk-100', 'void-cloud-sg1', 'void-series-cloud-g1', 'void-series-sky-b10', 'void-series-sky-b29', 'void-series-sky-b8', 'void-series-sky-b9', 'void-series-sky-w21', 'void-sky-s7', 'void-sky-s8', 'void-sky-s9', 'void-sky-v4', 'void-sky-vg1', 'void-sky-vx1', 'void-terra-s88'],
      M: ['aobo-cabinet-and-wardrobe', 'arze', 'ashara', 'astral', 'astral-2-seater', 'barione-1-seater', 'capra-deluxe-1s', 'capra-deluxe-2s', 'capra-signature-1s', 'capra-signature-2s', 'ct62024-coffee-table', 'cubix-series-2-seater-ac-ac-kayu-terang', 'cubix-series-3-seaters-ac-al-ac-kayu-terang', 'delune-series-sw04', 'delune-series-sw14', 'eorde-curio-tv-cabinet', 'geom', 'gliza-tv-cabinet-stand', 'guise-1-seater', 'guise-2-seater', 'guise-ottoman', 'guise-side-chair', 'hout-portable-coffee-table', 'kyrios-1-seater', 'l7', 'lophus-bar-stool', 'lophus-dining-chair', 'mieru-round-wall-mirror', 'nora-bludot', 'nora-dining-table', 'oxima-side-chair', 'poel-modular-cabinet', 'poel-modular-wardrobe', 'recta-cb62018', 'recta-ct62021', 'recta-st62019', 'recta-st62020', 'recta-st62022', 'somno-bed-pillow-king-size', 'stax-minimalis-stackable-chair', 'trapezo', 'upslope-side-chair'],
      L: ['ashara-54-nightstand', 'astral-3-seater', 'azedra', 'barione-3-seater', 'cameo', 'canis', 'capra-deluxe-3s', 'capra-deluxe-ottoman', 'capra-signature-3s', 'eorde', 'eorde-coffee-table', 'eorde-sofa-bed-futon-sleeper-minimalis', 'guise', 'guise-sofa-set-l-3-2', 'guise-storage-bench', 'halved-dining-table', 'ietei-coffee-table', 'kyoukai', 'kyrios', 'lucid', 'orycto', 'recta-w-series-ct-62012-console-table-rak-cabinet-industrial-xionco', 'recta-w-series-sb-62011-sideboard-buffet-lemari-cabinet-industrial-xionco', 'rouled-nested-coffee-table', 'scandus-dining-table', 'sf2s-084', 'sf2s-158', 'sf2s-x58', 'sf3s-024', 'sf3s-027', 'sf3s-042', 'sf3s-048', 'sf3s-074', 'sf3s-101-1-seater', 'sf3s-101-2-seater', 'sf3s-101-3-seater', 'sf3s-124', 'sf3s-142', 'sf3s-174', 'sf3s-x07', 'sf3s-x24', 'sf3s-x27', 'sf3s-x42', 'sf3s-x74', 'shusio-5-shoe-storage-bench-minimalis', 'shusio-w3-console-table', 'syme', 'uas-45-dining-table', 'uruz-sofa-bed', 'vava-dining-table', 'verk'],
      free: ['acrylic-mirror-black-122-x-244-cm-thickness-1-mm-akrilik-cermin', 'acrylic-mirror-blessing-gold-122-x-244-cm-thickness-1-mm-akrilik-cermin', 'acrylic-mirror-bronze-122-x-244-cm-thickness-1-mm-akrilik-cermin', 'acrylic-mirror-emerald-jade-122-x-244-cm-thickness-1-mm-akrilik-cermin', 'acrylic-mirror-inferno-red-122-x-244-cm-thickness-1-mm-akrilik-cermin', 'acrylic-mirror-natural-brown-122-x-244-cm-thickness-1-mm-akrilik-cermin', 'acrylic-mirror-ocean-blue-122-x-244-cm-thickness-1-mm-akrilik-cermin', 'acrylic-mirror-rose-gold-122-x-244-cm-thickness-1-mm-akrilik-cermin', 'acrylic-mirror-silver-122-x-244-cm-thickness-1-or-2-mm-akrilik-cermin']
      }
    },
    // Rakit di lokasi (HIG system: Rp 50.000, terutama divan): divan Jabodetabek dikirim terurai dan dirakit tim kurir;
    // meja, sofa dan lainnya dikirim sudah jadi. Dihitung per divan, terpisah dari ongkir.
    // hanya divan (Platform bed POEL / SOMNO); ranjang elektrik ASHARA bukan divan → tidak ditawari rakit Rp 50.000
    install: { label: 'Rakit divan di lokasi', cost: 50000, ids: ['poel', 'poel-platform-bed-no-headrest', 'somno'] },
    /* kelas satu baris tas: { id, q, cat, custom, sofa } → 'S' | 'M' | 'L' | 'free' | null */
    kelasOf: function (l) {
      if (l.custom) return l.sofa ? 'L' : null;
      var K = this.ongkir.kelas;
      for (var k in K) if (K[k].indexOf(l.id) >= 0) return k;
      return null;
    },
    /* Ongkir satu pesanan. a = alamat { zone, region: { kota } } (atau { zone, city }).
       Jawaban { cost: angka | null, zona: 1–3 | null, why: 'alamat' | 'kargo' | 'kota' | 'kelas' | '', capped }. */
    ship: function (lines, a) {
      if (!a || !a.zone) return { cost: null, zona: null, why: 'alamat' };
      if (a.zone !== 'jabodetabek') return { cost: null, zona: null, why: 'kargo' };
      var k = String((a.region && a.region.kota) || a.city || '').toLowerCase().replace(/^(kota|kabupaten|kab\.?)\s+/, '').replace(/^adm(\.|inistrasi)?\s+/, '').trim();
      var zn = this.ongkir.kota[k];
      if (!(zn > 0)) return { cost: null, zona: null, why: 'kota' };
      var t = this.ongkir.tarif[zn], sum = 0, unk = false, self = this;
      (lines || []).forEach(function (l) { var c = self.kelasOf(l); if (c === 'free') return; if (!c) { unk = true; return; } sum += t[c] * (l.q || 1); });
      if (unk) return { cost: null, zona: zn, why: 'kelas' };
      return { cost: Math.min(sum, t.max), zona: zn, why: '', capped: sum > t.max };
    },
    /* Rakit: jumlah divan di pesanan Jabodetabek → { n, cost }; null bila tidak ada divan atau di luar Jabodetabek */
    rakit: function (lines, a) {
      if (!a || a.zone !== 'jabodetabek') return null;
      var ids = this.install.ids, n = (lines || []).reduce(function (s, l) { return s + (!l.custom && ids.indexOf(l.id) >= 0 ? (l.q || 1) : 0); }, 0);
      return n ? { n: n, cost: n * this.install.cost } : null;
    }
  };
});
