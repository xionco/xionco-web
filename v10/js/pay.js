/* ==========================================================================
   Maison XIONCO v5 — Pembayaran (payment gateway)
   Semua tombol pembelian (Beli langsung, Tas › Lanjut ke pembayaran) berakhir di
   panel "Pembayaran", lalu memanggil XPAY.pay(order). Saat ini BELUM ada gateway:
   pesanan disimpan dengan status "Menunggu pembayaran" dan pembeli diarahkan
   konfirmasi lewat WhatsApp.

   Menyematkan gateway (Midtrans Snap, Xendit, DOKU, dll.) cukup di file ini:
     1. isi XPAY.provider (mis. 'midtrans') dan muat skrip SDK-nya,
     2. ganti isi XPAY.pay(order) — kirim order ke server Anda untuk membuat
        transaksi (kunci rahasia gateway HANYA di server, jangan di sini),
        lalu buka halaman/popup pembayaran,
     3. kembalikan Promise berisi { status: 'paid' | 'pending' | 'failed', ref, message }.

   Bentuk order:
     { id, created, items: [{ id, name, variant, qty, price }], subtotal, total,
       customer: { name, phone, email, address, city, zip, note }, method }
   ========================================================================== */
(function () {
  'use strict';
  var R = window.XCR10;   // shared/checkout-rules-v10.js (dimuat sebelum file ini)
  window.XPAY = {
    provider: null,
    // pilihan yang ditampilkan di panel; provider nanti bisa menyaring sesuai yang aktif
    /* v10 (no. 218–219, 22 Des): metode tersusun per jenis — Virtual account · E-wallet · QRIS · Kartu · Cicilan & PayLater.
       ch  = pilihan di dalam jenis (bank / e-wallet), dipilih pembeli; gateway nanti bisa menyaring yang aktif.
       max = batas per transaksi: QRIS Rp 10 juta (Bank Indonesia) → metode dinonaktifkan dengan alasannya.
       warn = batas saldo e-money terdaftar Rp 20 juta (Bank Indonesia) → hanya catatan. */
    methods: [
      { id: 'va', label: 'Virtual account', note: 'BCA · Mandiri · BNI · BRI', logos: ['bca', 'mandiri', 'bni', 'bri'], pick: 'Pilih bank',
        ch: [{ id: 'bca', label: 'BCA', logo: 'bca' }, { id: 'mandiri', label: 'Mandiri', logo: 'mandiri' }, { id: 'bni', label: 'BNI', logo: 'bni' }, { id: 'bri', label: 'BRI', logo: 'bri' }] },
      { id: 'ewallet', label: 'E-wallet', note: 'GoPay · OVO · DANA · ShopeePay', logos: ['gopay', 'ovo', 'dana', 'shopeepay'], pick: 'Pilih e-wallet', warn: 20000000,
        ch: [{ id: 'gopay', label: 'GoPay', logo: 'gopay' }, { id: 'ovo', label: 'OVO', logo: 'ovo' }, { id: 'dana', label: 'DANA', logo: 'dana' }, { id: 'shopeepay', label: 'ShopeePay', logo: 'shopeepay' }] },
      { id: 'qris', label: 'QRIS', note: 'Semua e-wallet & m-banking', logos: ['qris'], max: 10000000 },
      { id: 'card', label: 'Kartu kredit / debit', note: 'Visa · Mastercard · JCB', logos: ['visa', 'mastercard', 'jcb'] },
      { id: 'installment', label: 'Cicilan 0% & PayLater', note: 'Bank & tenor dipilih di langkah berikutnya', logos: ['visa', 'mastercard'] }
    ],
    // kode promo: shared/checkout-rules.js, diperiksa ulang server
    promos: R.promos,
    promo: function (code, sub) { return R.promo(code, sub, this.promos); },
    ready: function () { return !!this.provider; },
    /* Zona, ongkir per kelas, biaya rakit: shared/checkout-rules-v10.js (window.XCR10) — dipakai juga server untuk memeriksa pesanan.
       Ubah tarif di sana, bukan di sini. */
    zones: R.zones, ongkir: R.ongkir, install: R.install,
    kelasOf: function (l) { return R.kelasOf(l); },
    ship: function (lines, a) {
      var r = R.ship(lines, a);
      if (r.why === 'kargo') r.kargo = this.kargo.est(lines, a.region || { kota: a.city });   // perkiraan, hanya untuk tampilan
      return r;
    },
    /* Ongkir kargo luar Jabodetabek (pemilik 24 Des, no. 227: "untuk luar jabodetabek pakai rumus p x l x t / 4000 di kali
       dengan biaya kirim volumatrik atau kubikasi"). Berat ditagih = berat asli atau P × L × T (cm) ÷ 4.000 setelah packing kayu,
       mana yang lebih besar, × tarif per kg ekspedisi ke tujuan, paling sedikit minimal kg / ongkir minimal; kubikasi (m³ × tarif
       per m³) bila ekspedisi hanya memberi tarif itu. Tarif: js/kargo.js (XIONCO Chat › Kargo luar kota), dipilih seperti aturan
       XIONCO Chat "baris terbaru dan termurah untuk tujuan itu": kecamatan yang sama dulu, lalu kota/kabupaten yang sama.
       Ukuran & berat setelah packing per produk belum ada di HIG maupun XIONCO Chat ("Ukuran & berat: belum ada di HIG"),
       jadi kemas masih kosong: selama kosong situs hanya menyebut tarif & rumusnya, angka pasti dari admin. */
    kargo: {
      bagi: 4000,
      kemas: {},   // id produk → [P, L, T dalam cm setelah packing kayu, berat kg] — diisi saat data tim gudang ada
      rate: function (r) {
        var rows = (window.XKARGO && window.XKARGO.rows) || [];
        if (!r || !r.kota) return null;
        var city = rows.filter(function (x) { return x[0] === r.kota; }), same = city.filter(function (x) { return x[1] && x[1] === r.kec; }), g = same.length ? same : city;
        if (!g.length) return null;
        var last = g.reduce(function (m, x) { return x[7] > m ? x[7] : m; }, ''), big = 1e12;
        var p = g.filter(function (x) { return x[7] === last; }).sort(function (a, b) { return (a[2] || big) - (b[2] || big) || (a[5] || big) - (b[5] || big); })[0];
        return { kota: p[0], kec: p[1], kg: p[2], minKg: p[3], minRp: p[4], m3: p[5], minM3: p[6], bln: p[7] };
      },
      est: function (lines, r) {
        var t = this.rate(r);
        if (!t) return { rate: null, cost: null, why: 'tarif' };
        var vol = 0, kg = 0, all = true, miss = false, self = this;
        (lines || []).forEach(function (l) {
          var k = !l.custom && self.kemas[l.id], q = l.q || 1;
          if (!k) { miss = true; return; }
          vol += k[0] * k[1] * k[2] * q;
          if (k[3]) kg += k[3] * q; else all = false;
        });
        if (miss || !vol) return { rate: t, cost: null, why: 'kemas' };
        var c = t.kg ? Math.max(Math.max(vol / this.bagi, all ? kg : 0, t.minKg || 0) * t.kg, t.minRp || 0)
          : Math.max(Math.max(vol / 1e6, t.minM3 || 0) * t.m3, t.minRp || 0);
        return { rate: t, cost: Math.ceil(c / 1000) * 1000, why: '' };
      }
    },
    rakit: function (lines, a) { return R.rakit(lines, a); },
    production: { ready: [1, 3], custom: [14, 21] },
    /* Jawaban pay(): { status: 'paid' | 'pending' | 'failed', ref, message,
         va, bank (virtual account) · qr (gambar QRIS) · deeplink (buka aplikasi e-wallet) · expires (ms, batas bayar dari gateway) }
       Halaman sesudah bayar (js/app.js coDoneHtml) menampilkan apa pun yang dikirim gateway; status() dipanggil tiap 5 detik
       selama menunggu (hanya bila provider terpasang). */
    pay: function (order) {
      var s = this.sample(order);
      if (s) return Promise.resolve(s);
      return Promise.resolve({ status: 'pending', ref: order.id, message: 'not-configured' });
    },
    status: function (ref) { return Promise.resolve(null); },
    /* CONTOH TAMPILAN untuk pemilik (hanya bila provider kosong dan alamat memuat ?xpay=va | qris | ewallet | paid | failed).
       Nomornya bukan nomor sungguhan dan halaman menandainya "Contoh tampilan". */
    sample: function (order) {
      if (this.provider) return null;
      var k = (String(location.search).match(/[?&]xpay=(va|qris|ewallet|paid|failed)\b/) || [])[1];
      if (!k) return null;
      var r = { ref: order.id, sample: true, status: 'pending', expires: Date.now() + 24 * 3600e3 };
      if (k === 'paid') r.status = 'paid';
      else if (k === 'failed') { r.status = 'failed'; r.message = 'Pembayaran ditolak oleh bank. Saldo atau limit tidak mencukupi.'; }
      else if (k === 'va') { r.va = '1234 5678 9012 3456'; r.bank = order.channel || 'bca'; }
      else if (k === 'qris') { r.qr = 'contoh'; r.expires = Date.now() + 15 * 60e3; }
      else { r.deeplink = '#'; r.wallet = order.channel || 'gopay'; r.expires = Date.now() + 15 * 60e3; }
      return r;
    }
  };
})();
