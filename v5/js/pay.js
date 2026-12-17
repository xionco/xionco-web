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
  var R = window.XCR;   // shared/checkout-rules.js (dimuat sebelum file ini)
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
    /* Kode promo, ongkir per wilayah, biaya pasang — dari shared/checkout-rules.js (window.XCR), dipakai juga oleh server.
       pct = persen (max = batas potongan), off = potongan rupiah, min = minimal belanja · cost null = dikonfirmasi tim */
    promos: R.promos,
    promo: function (code, sub) { return R.promo(code, sub, this.promos); },
    ready: function () { return !!this.provider; },
    zones: R.zones,
    install: R.install,
    // perkiraan siap kirim: produk ready 1–2 hari; custom: produksi 14–21 hari
    production: { ready: [1, 2], custom: [14, 21] },
    pay: function (order) {
      return Promise.resolve({ status: 'pending', ref: order.id, message: 'not-configured' });
    }
  };
})();
