# Rekonsiliasi Master Price — Phase 1 (audit)

Dibuat 17 Desember 2026. **Hanya audit.** Tidak ada harga, mapping, konfigurasi, atau fitur yang diubah. `price1` dibaca read-only dari database produksi (db1, `databaseallitem`) pada 2026-12-17, dicocokkan dengan checksum di database (289 baris: `no`, `price1`, `product`, `hidden`).

Satuan hitung: **simpul jual**, yaitu pilihan yang benar-benar dibeli pelanggan (produk tanpa varian, varian tanpa sub, atau sub-varian) di 188 produk aktif `data/products.json`, total 1.524 simpul. Daftar lengkap per simpul, dengan semua kolom yang diminta, ada di [`reconciliation-report.csv`](reconciliation-report.csv).

## Kesimpulan

- **Sinkronisasi otomatis belum bisa berjalan.** Endpoint `GET /api/public/master-price` belum ada di xionco-webserver (tidak ada di `main` maupun `development` di GitHub). Kodenya masih berupa patch di `docs/master-price/webserver/`. `MASTER_PRICE_URL` tidak ada di `wrangler.jsonc`, dan fitur `masterPrice` tidak ada di `data/features.json`.
- **743 dari 1.524 simpul (49%) sudah siap mengikuti price1**, dengan harga hari ini persis sama dan rumus terbukti. Ini mencakup 137 dari 188 produk.
- **0 harga akan berubah** bila Master Price dinyalakan hari ini, karena semua simpul yang tidak dikunci sudah sama dengan price1. Pemeriksaan struktur `XPC.check` menemukan 0 kesalahan.
- **778 simpul dikunci (`priceLock`), dan tidak satu pun punya alasan bisnis tertulis.** Karena itu kategori LOCKED_PRICE berjumlah 0. Semuanya masuk BASE_PRICE_MISMATCH, NEEDS_CONFIRMATION, MISSING_MAPPING, atau INVALID_MAPPING sampai pemilik memutuskan.
- **5 mapping salah sudah punya padanan yang benar di database.** Empat di antaranya harganya sama persis dengan katalog (NORA → 90, CRUISEO → 841, VOID SKY VX1 → 847, POEL Cabinet Drawer → 740).
- **Temuan mendesak:** SOMNO Fabric · Ivory › 90cm dijual Rp20.240.000 di katalog, sementara price1 Rp2.040.000 (satu digit berlebih). Harga ini sedang tayang karena dikunci. Belum diubah, menunggu persetujuan.
- **Data sudah cukup untuk memulai Phase 2 secara terbatas**, yaitu normalisasi aturan untuk simpul yang siap dan perbaikan 5 mapping setelah disetujui. Phase 3 dan aktivasi masih terblokir (lihat [§10](#10-blocker-sebelum-sinkronisasi-dapat-diaktifkan)).

## 1. Ringkasan hasil audit

### 1.1 xionco-webserver

| Yang diperiksa | Temuan |
|---|---|
| Tabel | `databaseallitem` (db1). `no` INT PK auto_increment; `product` TEXT; `price1` **TEXT** (bukan angka); `hidden` ENUM('false','true',''). Ada juga `harga_marketplace`, `harga_offline`, `harga_original`, `harga_bottom` (BIGINT) dan `price2` (TEXT) yang tidak dipakai situs. |
| Pengubah price1 | Halaman admin `/editdatabase/higproduk`, termasuk Edit Bulk (`src/controllers/editdatabaseSharedController.js`, kolom `price1: "angkateks"`). |
| Endpoint `GET /api/public/master-price` | **Tidak terpasang.** Tidak ditemukan di checkout lokal (branch `development`) maupun hasil fetch GitHub: `main` e655088 (17 Des 16:03), `development` ecf9750. |
| Patch `docs/master-price/webserver/` | Router `publicmasterpricecode.js`, service `publicMasterPrice.js`, test, dan `routers-index.patch`. Isinya hanya `SELECT no, price1` dengan query berparameter, 1–100 ID, parameter lain ditolak 400, 405 untuk metode lain, galat DB → 500 generik, kunci opsional `x-master-price-key` (timing-safe), rate limit 60/600 per menit per IP, `Cache-Control: public, max-age=300`. Helper `queryPromise(1, …)` cocok dengan `src/config/connection.js`. Test patch belum pernah dijalankan di repo webserver. |
| Celah patch | (1) Item `hidden=true` tetap dikembalikan; RHOMBIO HIGH (ID 107) hidden tapi dipakai 3 simpul. (2) Webserver memakai `trust proxy: true`, jadi `req.ip` diambil dari `X-Forwarded-For` dan rate limit per IP bisa diakali. (3) Bila kunci kosong, siapa pun bisa membaca price1 ID mana pun, termasuk item internal. Sebaiknya kunci wajib. (4) `price1` TEXT berisi desimal dibulatkan diam-diam. Format "1.500.000" ditolak dan situs kembali ke harga statis (aman). |
| Konsistensi dengan DB | Tidak bisa diuji langsung karena endpoint belum ada. Semua 206 ID yang dipakai situs (`XPC.uses`) ada di tabel dan punya price1 angka yang sah. |

### 1.2 xionco-web

| Komponen | Status / temuan |
|---|---|
| `data/products.json` | 188 produk aktif, 1524 simpul jual (452 simpul dasar, 1072 turunan). Field: `higprodukID`, `priceAdd` [{k, add}], `priceLock: true`, `priceFrom` (jalur ke simpul dasar), `auto` (elite / std). |
| `shared/price-calc.js` (XPC) | Rumus: lock → statis; priceFrom → Final(dasar) + Σ priceAdd; higprodukID → price1 + Σ priceAdd. Pengaman: price1 tidak sah, rujukan rusak, hasil ≤ 0, atau selisih > 50% → harga statis. Dipakai browser saja; server belum. |
| `shared/master-price.js` (XMP) | Browser memuat price1 lewat `/api/master-price` per 100 ID (206 ID → 3 permintaan), timeout 2,5 dtk, cache `localStorage` 10 menit, gagal → harga statis. |
| `worker/master-price.js` | Proxy ke `MASTER_PRICE_URL` (wajib https), header kunci opsional `MASTER_PRICE_KEY`, timeout 4 dtk, validasi skema & ID, cache `caches.default` 10 menit **per data center**, galat tidak disimpan di cache. Tanpa URL → 503 dan situs memakai harga statis. |
| `MASTER_PRICE_URL` | Tidak ada di `wrangler.jsonc` (memang harus di Variables/Secrets dashboard). Isi dashboard tidak bisa saya periksa. |
| `data/features.json` | Key `masterPrice` tidak ada → mati. |
| Verifikasi pesanan (Tahap D) | `shared/order-verify.js` + `data/price-index.json` hanya memakai harga statis yang diikat ke sha256 `products.json`. Bila `masterPrice` menyala, `worker/funnel.js` menolak pesanan baru dengan 503 `verify_unavailable` (Tahap F belum ada). |
| Build & cache indeks | `tools/build-price-index.js --check` belum menjadi gerbang deploy. Cache indeks di worker 1 jam per versi worker. Harga master tidak masuk indeks. |
| Server lokal | `tools/serve.js` menjalankan modul worker yang sama untuk `/api/master-price` (tanpa cache). |

**Waktu propagasi (bila semuanya aktif dengan kode sekarang):** hingga sekitar 20 menit, yaitu cache worker 10 menit per data center ditambah `localStorage` 10 menit. Bisa bertambah 5 menit bila ada cache HTTP di depan webserver (`max-age=300`). Ini bukan real-time.

## 2. Jumlah berdasarkan kategori

| Kategori | Arti | Simpul jual | Simpul dasar | Turunan | Produk (kategori terburuk) |
|---|---|---:|---:|---|---|
| EXACT_MATCH | Harga katalog = price1 | 258 | 258 | 0 | 108 |
| DERIVED_PRICE | Turunan (Elite / Seperti foto) dari dasar yang valid | 443 | 0 | 443 | 21 |
| ADDON_REQUIRED | price1 + tambahan opsi terbukti | 42 | 42 | 0 | 8 |
| LOCKED_PRICE | Sengaja dikunci dengan alasan bisnis tercatat | 0 | 0 | 0 | 0 |
| MISSING_MAPPING | Tanpa higprodukID | 141 | 61 | 80 | 6 |
| NEEDS_CONFIRMATION | Perlu keputusan pemilik bisnis | 176 | 69 | 107 | 22 |
| BASE_PRICE_MISMATCH | Berbeda dari price1, alasan belum terverifikasi | 459 | 17 | 442 | 18 |
| INVALID_MAPPING | higprodukID menunjuk master item yang salah | 5 | 5 | 0 | 5 |
| **Total** |  | 1524 | 452 | 1072 | 188 |

Simpul turunan mengikuti kategori simpul dasarnya. Contoh: 17 varian Elite dan Seperti foto AZEDRA ikut BASE_PRICE_MISMATCH karena harga dasar AZEDRA berbeda dari price1. Kategori produk diambil dari simpul terburuk, dengan urutan INVALID_MAPPING > BASE_PRICE_MISMATCH > NEEDS_CONFIRMATION > MISSING_MAPPING > LOCKED_PRICE > ADDON_REQUIRED > DERIVED_PRICE > EXACT_MATCH.

Simpul terkunci (`priceLock`): **778**, terdiri dari NEEDS_CONFIRMATION 174, BASE_PRICE_MISMATCH 459, INVALID_MAPPING 4, MISSING_MAPPING 141. Simpul tidak terkunci yang bermasalah: poel-modular-cabinet › Drawer (INVALID_MAPPING); aether-k40 › — (NEEDS_CONFIRMATION); aether-sky › — (NEEDS_CONFIRMATION).

## 3. Produk yang bermasalah (51)

| Produk | Kategori terburuk | Simpul | Rincian |
|---|---|---:|---|
| `cruiseo-dining-table` CRUISEO | INVALID_MAPPING | 1 | INVALID_MAPPING 1 |
| `cubixct` CUBIX COFFEE TABLE | INVALID_MAPPING | 2 | NEEDS_CONFIRMATION 1, INVALID_MAPPING 1 |
| `nora` NORA | INVALID_MAPPING | 1 | INVALID_MAPPING 1 |
| `poel-modular-cabinet` POEL | INVALID_MAPPING | 3 | EXACT_MATCH 2, INVALID_MAPPING 1 |
| `void-sky-vx1` VOID SKY VX1 | INVALID_MAPPING | 1 | INVALID_MAPPING 1 |
| `acrylic-mirror-black-122-x-244-cm-thickness-1-mm-akrilik-cermin` ACRYLIC MIRROR | BASE_PRICE_MISMATCH | 1 | BASE_PRICE_MISMATCH 1 |
| `acrylic-mirror-blessing-gold-122-x-244-cm-thickness-1-mm-akrilik-cermin` ACRYLIC MIRROR | BASE_PRICE_MISMATCH | 2 | EXACT_MATCH 1, BASE_PRICE_MISMATCH 1 |
| `acrylic-mirror-bronze-122-x-244-cm-thickness-1-mm-akrilik-cermin` ACRYLIC MIRROR | BASE_PRICE_MISMATCH | 1 | BASE_PRICE_MISMATCH 1 |
| `acrylic-mirror-emerald-jade-122-x-244-cm-thickness-1-mm-akrilik-cermin` ACRYLIC MIRROR | BASE_PRICE_MISMATCH | 1 | BASE_PRICE_MISMATCH 1 |
| `acrylic-mirror-silver-122-x-244-cm-thickness-1-or-2-mm-akrilik-cermin` ACRYLIC MIRROR | BASE_PRICE_MISMATCH | 2 | BASE_PRICE_MISMATCH 2 |
| `aether-series-cloud-m1` AETHER SERIES | BASE_PRICE_MISMATCH | 1 | BASE_PRICE_MISMATCH 1 |
| `azedra` AZEDRA | BASE_PRICE_MISMATCH | 17 | BASE_PRICE_MISMATCH 17 |
| `delune-series-sw14` DELUNE SERIES | BASE_PRICE_MISMATCH | 1 | BASE_PRICE_MISMATCH 1 |
| `drinking-glass-each` DRINKING GLASS | BASE_PRICE_MISMATCH | 1 | BASE_PRICE_MISMATCH 1 |
| `eorde` EORDE Sectional | BASE_PRICE_MISMATCH | 408 | BASE_PRICE_MISMATCH 391, NEEDS_CONFIRMATION 17 |
| `mieru-round-wall-mirror` MIERU | BASE_PRICE_MISMATCH | 1 | BASE_PRICE_MISMATCH 1 |
| `oz-floor-lamp-stand` OZ | BASE_PRICE_MISMATCH | 2 | BASE_PRICE_MISMATCH 2 |
| `sf3s-074` SF3S 074 | BASE_PRICE_MISMATCH | 17 | BASE_PRICE_MISMATCH 17 |
| `sf3s-x07` SF3S X07 | BASE_PRICE_MISMATCH | 17 | BASE_PRICE_MISMATCH 17 |
| `somno` SOMNO | BASE_PRICE_MISMATCH | 30 | EXACT_MATCH 29, BASE_PRICE_MISMATCH 1 |
| `stax-minimalis-stackable-chair` STAX MINIMALIS STACKABLE CHAIR | BASE_PRICE_MISMATCH | 2 | EXACT_MATCH 1, BASE_PRICE_MISMATCH 1 |
| `storage-tray-each` STORAGE TRAY | BASE_PRICE_MISMATCH | 3 | NEEDS_CONFIRMATION 2, BASE_PRICE_MISMATCH 1 |
| `syme` SYME | BASE_PRICE_MISMATCH | 2 | BASE_PRICE_MISMATCH 2 |
| `aether-k40` AETHER | NEEDS_CONFIRMATION | 1 | NEEDS_CONFIRMATION 1 |
| `aether-series-cloud-r7` AETHER SERIES | NEEDS_CONFIRMATION | 2 | EXACT_MATCH 1, NEEDS_CONFIRMATION 1 |
| `aether-sky` AETHER SKY | NEEDS_CONFIRMATION | 1 | NEEDS_CONFIRMATION 1 |
| `aether-sky-r100` AETHER SKY | NEEDS_CONFIRMATION | 1 | NEEDS_CONFIRMATION 1 |
| `ashara` ASHARA 34 | NEEDS_CONFIRMATION | 1 | NEEDS_CONFIRMATION 1 |
| `ashara-54-nightstand` ASHARA 54 | NEEDS_CONFIRMATION | 1 | NEEDS_CONFIRMATION 1 |
| `barione-1-seater` BARIONE | NEEDS_CONFIRMATION | 17 | NEEDS_CONFIRMATION 17 |
| `barione-3-seater` BARIONE | NEEDS_CONFIRMATION | 17 | NEEDS_CONFIRMATION 17 |
| `cameo` CAMEO | NEEDS_CONFIRMATION | 14 | NEEDS_CONFIRMATION 14 |
| `canis` CANIS | NEEDS_CONFIRMATION | 14 | NEEDS_CONFIRMATION 14 |
| `cubix-series-meja-sudut-side` CUBIX SIDE TABLE | NEEDS_CONFIRMATION | 2 | NEEDS_CONFIRMATION 2 |
| `cubix-series-throw-pillow-b` CUBIX SERIES | NEEDS_CONFIRMATION | 10 | NEEDS_CONFIRMATION 10 |
| `cubix-series-throw-pillow-set` CUBIX SERIES | NEEDS_CONFIRMATION | 10 | NEEDS_CONFIRMATION 10 |
| `eorde-coffee-table` EORDE | NEEDS_CONFIRMATION | 1 | NEEDS_CONFIRMATION 1 |
| `eorde-curio-tv-cabinet` EORDE | NEEDS_CONFIRMATION | 1 | NEEDS_CONFIRMATION 1 |
| `geom` GEOM | NEEDS_CONFIRMATION | 3 | NEEDS_CONFIRMATION 3 |
| `guise-ottoman` GUISE | NEEDS_CONFIRMATION | 12 | NEEDS_CONFIRMATION 12 |
| `guise-storage-bench` GUISE | NEEDS_CONFIRMATION | 12 | NEEDS_CONFIRMATION 12 |
| `halved-dining-table` HALVED | NEEDS_CONFIRMATION | 1 | NEEDS_CONFIRMATION 1 |
| `sf3s-142` SF3S 142 | NEEDS_CONFIRMATION | 17 | NEEDS_CONFIRMATION 17 |
| `sf3s-174` SF3S 174 | NEEDS_CONFIRMATION | 17 | NEEDS_CONFIRMATION 17 |
| `somno-bed-pillow` SOMNO BED PILLOW | NEEDS_CONFIRMATION | 3 | NEEDS_CONFIRMATION 2, EXACT_MATCH 1 |
| `capra-deluxe-ottoman` CAPRA DELUXE OTTOMAN | MISSING_MAPPING | 1 | MISSING_MAPPING 1 |
| `cubix-series-1-seater-ac-kayu-terang` CUBIX AC | MISSING_MAPPING | 32 | MISSING_MAPPING 32 |
| `cubix-series-1-seater-al-kayu-terang` CUBIX AL | MISSING_MAPPING | 32 | MISSING_MAPPING 32 |
| `cubix-series-2-seater-ac-ac-kayu-terang` CUBIX 2 SEATER | MISSING_MAPPING | 32 | MISSING_MAPPING 32 |
| `cubix-series-3-seaters-ac-al-ac-kayu-terang` CUBIX 3 SEATER | MISSING_MAPPING | 32 | MISSING_MAPPING 32 |
| `cubix-series-ottoman-kayu-terang` CUBIX OT | MISSING_MAPPING | 12 | MISSING_MAPPING 12 |

### 3.1 Rincian simpul dasar bermasalah

Simpul turunannya ada di CSV dengan kategori yang sama. Kolom "Diharapkan" adalah hasil `XPC.compute` dengan price1 hari ini; untuk simpul terkunci nilainya tetap harga katalog. "Jika ikut price1" adalah price1 + priceAdd. Selisih dihitung sebagai katalog dikurangi nilai "Jika ikut price1".

| Produk | Varian | higprodukID | Master | Katalog | price1 | priceAdd | Lock | Diharapkan | Jika ikut price1 | Selisih | % | Kategori | Alasan | Bukti / rujukan |
|---|---|---|---|---:|---:|---|---|---:|---:|---:|---:|---|---|---|
| `cruiseo-dining-table` | — | 4 | #4 AETHER - CLOUD K100 | Rp19.350.000 | Rp516.000 | — | ya | Rp19.350.000 | Rp516.000 | Rp18.834.000 | +3.650% | INVALID_MAPPING | Salah mapping ID (terverifikasi dari nama master) | ID 4 = "AETHER - CLOUD K100" (lampu), bukan meja makan CRUISEO · padanan: ID 841 "CRUISEO" price1 19350000 = katalog |
| `cubixct` | Gelap | 41 | #41 CUBIX Meja Sudut - Gelap | Rp1.120.000 | Rp897.000 | — | ya | Rp1.120.000 | Rp897.000 | Rp223.000 | +24,9% | INVALID_MAPPING | Salah mapping ID (terverifikasi dari nama master) | ID 41 = "CUBIX Meja Sudut - Gelap"; Coffee Table Gelap = ID 39 · padanan: ID 39 "CUBIX Coffee Table - Gelap" price1 1288000 ≠ katalog 1120000 |
| `nora` | — | 88 | #88 NORA - Dining Table | Rp957.000 | Rp1.759.200 | — | ya | Rp957.000 | Rp1.759.200 | −Rp802.200 | −45,6% | INVALID_MAPPING | Salah mapping ID (terverifikasi dari nama master) | ID 88 = "NORA - Dining Table", produk situs = NORA Dining chair · padanan: ID 90 "NORA Dining Chair" price1 957000 = katalog |
| `poel-modular-cabinet` | Drawer | 737 | #737 POEL - Modular Wardrobe (Drawer) | Rp3.200.000 | Rp3.200.000 | — | tidak | Rp3.200.000 | Rp3.200.000 | Rp0 | 0% | INVALID_MAPPING | Salah mapping ID (terverifikasi dari nama master) | ID 737 = "POEL - Modular Wardrobe (Drawer)" (produk lain); Cabinet Drawer = ID 740 · padanan: ID 740 "POEL - Modular Cabinet (Drawer)" price1 3200000 = katalog |
| `void-sky-vx1` | — | 678 | #678 VOID - Cloud G1 | Rp819.000 | Rp401.600 | — | ya | Rp819.000 | Rp401.600 | Rp417.400 | +103,9% | INVALID_MAPPING | Salah mapping ID (terverifikasi dari nama master) | ID 678 = "VOID - Cloud G1", bukan VOID SKY VX1 · padanan: ID 847 "SKY VX1" price1 819000 = katalog |
| `acrylic-mirror-black-122-x-244-cm-thickness-1-mm-akrilik-cermin` | — | 196 | #196 SVALINN - Black 1mm | Rp772.800 | Rp780.500 | — | ya | Rp772.800 | Rp780.500 | −Rp7.700 | −1% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih tinggi) | master "SVALINN - Black 1mm" price1 780500 vs katalog 772800 |
| `acrylic-mirror-blessing-gold-122-x-244-cm-thickness-1-mm-akrilik-cermin` | 2 mm | 177 | #177 SVALINN - Gold 2 mm | Rp931.950 | Rp899.250 | — | ya | Rp931.950 | Rp899.250 | Rp32.700 | +3,6% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | master "SVALINN - Gold 2 mm" price1 899250 vs katalog 931950 |
| `acrylic-mirror-bronze-122-x-244-cm-thickness-1-mm-akrilik-cermin` | — | 197 | #197 SVALINN - Bronze 1mm | Rp772.800 | Rp780.500 | — | ya | Rp772.800 | Rp780.500 | −Rp7.700 | −1% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih tinggi) | master "SVALINN - Bronze 1mm" price1 780500 vs katalog 772800 |
| `acrylic-mirror-emerald-jade-122-x-244-cm-thickness-1-mm-akrilik-cermin` | — | 198 | #198 SVALINN - Emerald 1mm | Rp917.700 | Rp772.800 | — | ya | Rp917.700 | Rp772.800 | Rp144.900 | +18,8% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | master "SVALINN - Emerald 1mm" price1 772800 vs katalog 917700 |
| `acrylic-mirror-silver-122-x-244-cm-thickness-1-or-2-mm-akrilik-cermin` | 1 mm | 178 | #178 SVALINN - Silver 1 mm | Rp559.512 | Rp588.960 | — | ya | Rp559.512 | Rp588.960 | −Rp29.448 | −5% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih tinggi) | master "SVALINN - Silver 1 mm" price1 588960 vs katalog 559512 |
| `acrylic-mirror-silver-122-x-244-cm-thickness-1-or-2-mm-akrilik-cermin` | 2 mm | 179 | #179 SVALINN - Silver 2 mm | Rp931.950 | Rp981.000 | — | ya | Rp931.950 | Rp981.000 | −Rp49.050 | −5% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih tinggi) | master "SVALINN - Silver 2 mm" price1 981000 vs katalog 931950 |
| `aether-series-cloud-m1` | — | 677 | #677 AETHER - Cloud M1 | Rp818.000 | Rp546.240 | — | ya | Rp818.000 | Rp546.240 | Rp271.760 | +49,8% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | master "AETHER - Cloud M1" price1 546240 vs katalog 818000 |
| `delune-series-sw14` | — | 771 | #771 DE LUNE Series \| SW14 \| Sofa Single Modern Minimalis Premium | Rp3.614.000 | Rp3.164.000 | — | ya | Rp3.614.000 | Rp3.164.000 | Rp450.000 | +14,2% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | master "DE LUNE Series \| SW14 \| Sofa Single Modern Minimalis Premium" price1 3164000 vs katalog 3614000 |
| `drinking-glass-each` | — | 659 | #659 EACH - DRINKING GLASS | Rp38.400 | Rp31.900 | — | ya | Rp38.400 | Rp31.900 | Rp6.500 | +20,4% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | master "EACH - DRINKING GLASS" price1 31900 vs katalog 38400 |
| `mieru-round-wall-mirror` | — | 845 | #845 MIERU - Round Wall Mirror | Rp689.000 | Rp649.000 | — | ya | Rp689.000 | Rp649.000 | Rp40.000 | +6,2% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | master "MIERU - Round Wall Mirror" price1 649000 vs katalog 689000 |
| `oz-floor-lamp-stand` | White | 695 | #695 Lampu Stand OZ kap putih | Rp936.000 | Rp788.000 | — | ya | Rp936.000 | Rp788.000 | Rp148.000 | +18,8% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | master "Lampu Stand OZ kap putih" price1 788000 vs katalog 936000 |
| `oz-floor-lamp-stand` | Black | 694 | #694 Lampu Stand OZ kap hitam | Rp936.000 | Rp788.000 | — | ya | Rp936.000 | Rp788.000 | Rp148.000 | +18,8% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | master "Lampu Stand OZ kap hitam" price1 788000 vs katalog 936000 |
| `somno` | Fabric · Ivory › 90cm | 124 | #124 SOMNO 90cm - VIENNA | Rp20.240.000 | Rp2.040.000 | — | ya | Rp20.240.000 | Rp2.040.000 | Rp18.200.000 | +892,2% | BASE_PRICE_MISMATCH | Salah ketik harga katalog (satu digit berlebih) | katalog 20240000 → hapus satu digit = price1 2040000 |
| `stax-minimalis-stackable-chair` | Set | 806 | #806 STAX Minimalis Stackable Chair SET 6 | Rp4.320.000 | Rp4.360.000 | — | ya | Rp4.320.000 | Rp4.360.000 | −Rp40.000 | −0,9% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih tinggi) | master "STAX Minimalis Stackable Chair SET 6" price1 4360000 vs katalog 4320000 |
| `storage-tray-each` | L | 649 | #649 EACH - STORAGE TRAY - L | Rp19.798 | Rp29.000 | — | ya | Rp19.798 | Rp29.000 | −Rp9.202 | −31,7% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih tinggi) | master "EACH - STORAGE TRAY - L" price1 29000 vs katalog 19798 |
| `syme` | Signature | 132 | #132 SYME Signature | Rp9.922.500 | Rp7.513.000 | — | ya | Rp9.922.500 | Rp7.513.000 | Rp2.409.500 | +32,1% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | master "SYME Signature" price1 7513000 vs katalog 9922500 |
| `syme` | Prestige | 131 | #131 SYME Prestige | Rp10.867.500 | Rp7.865.000 | — | ya | Rp10.867.500 | Rp7.865.000 | Rp3.002.500 | +38,2% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | master "SYME Prestige" price1 7865000 vs katalog 10867500 |
| `aether-k40` | — | — | — | — | — | — | tidak | — | — | — | — | NEEDS_CONFIRMATION | Harga katalog kosong (produk "melalui penawaran") | Kandidat ID: 6 ("AETHER - HILL K40") — situs: melalui penawaran |
| `aether-series-cloud-r7` | 100cm | 675 | #675 AETHER - Cloud R7 100 | Rp503.000 | Rp503.280 | — | ya | Rp503.000 | Rp503.280 | −Rp280 | −0,1% | NEEDS_CONFIRMATION | Selisih kecil (≤ Rp1.000), kemungkinan pembulatan | price1 503280 vs katalog 503000 |
| `aether-sky` | — | — | — | — | — | — | tidak | — | — | — | — | NEEDS_CONFIRMATION | Harga katalog kosong (produk "melalui penawaran") | Kandidat ID: belum jelas: beberapa ID AETHER SKY (2, 3, 171, 673, 676, 800) |
| `aether-sky-r100` | — | 2 | #2 AETHER - SKY R100 | Rp398.680 | Rp398.000 | — | ya | Rp398.680 | Rp398.000 | Rp680 | +0,2% | NEEDS_CONFIRMATION | Selisih kecil (≤ Rp1.000), kemungkinan pembulatan | price1 398000 vs katalog 398680 |
| `ashara` | — | 9 | #9 ASHARA 34 - Adjustable Bed | Rp24.999.200 | Rp28.749.080 | — | ya | Rp24.999.200 | Rp28.749.080 | −Rp3.749.880 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 28749080 / katalog 24999200 = 1.1500 |
| `ashara-54-nightstand` | — | 10 | #10 ASHARA 54 - Nightstand | Rp6.799.200 | Rp7.819.080 | — | ya | Rp6.799.200 | Rp7.819.080 | −Rp1.019.880 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 7819080 / katalog 6799200 = 1.1500 |
| `cameo` | Fabric · Pet Friendly | 17 | #17 CAMEO | Rp5.700.000 | Rp5.280.800 | — | ya | Rp5.700.000 | Rp5.280.800 | Rp419.200 | +7,9% | NEEDS_CONFIRMATION | Beberapa varian berbagi ID 17 dan tidak ada yang = price1 (mungkin opsi, belum terbukti) | harga varian: Pet Friendly 5700000; Black 4592000 |
| `cameo` | Fabric · Black | 17 | #17 CAMEO | Rp4.592.000 | Rp5.280.800 | — | ya | Rp4.592.000 | Rp5.280.800 | −Rp688.800 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 5280800 / katalog 4592000 = 1.1500 |
| `canis` | Fabric · Ivory | 18 | #18 CANIS | Rp7.150.000 | Rp8.222.500 | — | ya | Rp7.150.000 | Rp8.222.500 | −Rp1.072.500 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 8222500 / katalog 7150000 = 1.1500 |
| `canis` | Fabric · Graphite | 18 | #18 CANIS | Rp7.150.000 | Rp8.222.500 | — | ya | Rp7.150.000 | Rp8.222.500 | −Rp1.072.500 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 8222500 / katalog 7150000 = 1.1500 |
| `canis` | Fabric · Black | 18 | #18 CANIS | Rp7.150.000 | Rp8.222.500 | — | ya | Rp7.150.000 | Rp8.222.500 | −Rp1.072.500 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 8222500 / katalog 7150000 = 1.1500 |
| `canis` | Fabric · Mid Grey | 18 | #18 CANIS | Rp7.150.000 | Rp8.222.500 | — | ya | Rp7.150.000 | Rp8.222.500 | −Rp1.072.500 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 8222500 / katalog 7150000 = 1.1500 |
| `cubix-series-meja-sudut-side` | Terang | 42 | #42 CUBIX Meja Sudut - Terang | Rp780.000 | Rp897.000 | — | ya | Rp780.000 | Rp897.000 | −Rp117.000 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 897000 / katalog 780000 = 1.1500 |
| `cubix-series-meja-sudut-side` | Gelap | 41 | #41 CUBIX Meja Sudut - Gelap | Rp780.000 | Rp897.000 | — | ya | Rp780.000 | Rp897.000 | −Rp117.000 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 897000 / katalog 780000 = 1.1500 |
| `cubix-series-throw-pillow-b` | Fabric · Black | 36 | #36 CUBIX Bantal Besar | Rp108.000 | Rp124.200 | — | ya | Rp108.000 | Rp124.200 | −Rp16.200 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 124200 / katalog 108000 = 1.1500 |
| `cubix-series-throw-pillow-b` | Fabric · Graphite | 36 | #36 CUBIX Bantal Besar | Rp108.000 | Rp124.200 | — | ya | Rp108.000 | Rp124.200 | −Rp16.200 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 124200 / katalog 108000 = 1.1500 |
| `cubix-series-throw-pillow-b` | Fabric · Mid Grey | 36 | #36 CUBIX Bantal Besar | Rp108.000 | Rp124.200 | — | ya | Rp108.000 | Rp124.200 | −Rp16.200 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 124200 / katalog 108000 = 1.1500 |
| `cubix-series-throw-pillow-b` | Fabric · Moss | 36 | #36 CUBIX Bantal Besar | Rp108.000 | Rp124.200 | — | ya | Rp108.000 | Rp124.200 | −Rp16.200 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 124200 / katalog 108000 = 1.1500 |
| `cubix-series-throw-pillow-b` | Fabric · Red | 36 | #36 CUBIX Bantal Besar | Rp108.000 | Rp124.200 | — | ya | Rp108.000 | Rp124.200 | −Rp16.200 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 124200 / katalog 108000 = 1.1500 |
| `cubix-series-throw-pillow-b` | Fabric · Blue | 36 | #36 CUBIX Bantal Besar | Rp108.000 | Rp124.200 | — | ya | Rp108.000 | Rp124.200 | −Rp16.200 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 124200 / katalog 108000 = 1.1500 |
| `cubix-series-throw-pillow-b` | Fabric · Kiwi | 36 | #36 CUBIX Bantal Besar | Rp108.000 | Rp124.200 | — | ya | Rp108.000 | Rp124.200 | −Rp16.200 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 124200 / katalog 108000 = 1.1500 |
| `cubix-series-throw-pillow-b` | Fabric · Brown | 36 | #36 CUBIX Bantal Besar | Rp108.000 | Rp124.200 | — | ya | Rp108.000 | Rp124.200 | −Rp16.200 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 124200 / katalog 108000 = 1.1500 |
| `cubix-series-throw-pillow-b` | Fabric · Custard | 36 | #36 CUBIX Bantal Besar | Rp108.000 | Rp124.200 | — | ya | Rp108.000 | Rp124.200 | −Rp16.200 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 124200 / katalog 108000 = 1.1500 |
| `cubix-series-throw-pillow-b` | Fabric · Ivory | 36 | #36 CUBIX Bantal Besar | Rp108.000 | Rp124.200 | — | ya | Rp108.000 | Rp124.200 | −Rp16.200 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 124200 / katalog 108000 = 1.1500 |
| `cubix-series-throw-pillow-set` | Fabric · Custard | 38 | #38 CUBIX Bantal Set | Rp173.000 | Rp198.950 | — | ya | Rp173.000 | Rp198.950 | −Rp25.950 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 198950 / katalog 173000 = 1.1500 |
| `cubix-series-throw-pillow-set` | Fabric · Black | 38 | #38 CUBIX Bantal Set | Rp173.000 | Rp198.950 | — | ya | Rp173.000 | Rp198.950 | −Rp25.950 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 198950 / katalog 173000 = 1.1500 |
| `cubix-series-throw-pillow-set` | Fabric · Graphite | 38 | #38 CUBIX Bantal Set | Rp173.000 | Rp198.950 | — | ya | Rp173.000 | Rp198.950 | −Rp25.950 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 198950 / katalog 173000 = 1.1500 |
| `cubix-series-throw-pillow-set` | Fabric · Mid Grey | 38 | #38 CUBIX Bantal Set | Rp173.000 | Rp198.950 | — | ya | Rp173.000 | Rp198.950 | −Rp25.950 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 198950 / katalog 173000 = 1.1500 |
| `cubix-series-throw-pillow-set` | Fabric · Red | 38 | #38 CUBIX Bantal Set | Rp173.000 | Rp198.950 | — | ya | Rp173.000 | Rp198.950 | −Rp25.950 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 198950 / katalog 173000 = 1.1500 |
| `cubix-series-throw-pillow-set` | Fabric · Blue | 38 | #38 CUBIX Bantal Set | Rp173.000 | Rp198.950 | — | ya | Rp173.000 | Rp198.950 | −Rp25.950 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 198950 / katalog 173000 = 1.1500 |
| `cubix-series-throw-pillow-set` | Fabric · Ivory | 38 | #38 CUBIX Bantal Set | Rp173.000 | Rp198.950 | — | ya | Rp173.000 | Rp198.950 | −Rp25.950 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 198950 / katalog 173000 = 1.1500 |
| `cubix-series-throw-pillow-set` | Fabric · Moss | 38 | #38 CUBIX Bantal Set | Rp173.000 | Rp198.950 | — | ya | Rp173.000 | Rp198.950 | −Rp25.950 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 198950 / katalog 173000 = 1.1500 |
| `cubix-series-throw-pillow-set` | Fabric · Kiwi | 38 | #38 CUBIX Bantal Set | Rp173.000 | Rp198.950 | — | ya | Rp173.000 | Rp198.950 | −Rp25.950 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 198950 / katalog 173000 = 1.1500 |
| `cubix-series-throw-pillow-set` | Fabric · Brown | 38 | #38 CUBIX Bantal Set | Rp173.000 | Rp198.950 | — | ya | Rp173.000 | Rp198.950 | −Rp25.950 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 198950 / katalog 173000 = 1.1500 |
| `cubixct` | Terang | 40 | #40 CUBIX Coffee Table - Terang | Rp1.120.000 | Rp1.288.000 | — | ya | Rp1.120.000 | Rp1.288.000 | −Rp168.000 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 1288000 / katalog 1120000 = 1.1500 |
| `eorde-coffee-table` | — | 55 | #55 EORDE - Coffee Table | Rp4.899.000 | Rp5.633.850 | — | ya | Rp4.899.000 | Rp5.633.850 | −Rp734.850 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 5633850 / katalog 4899000 = 1.1500 |
| `eorde-curio-tv-cabinet` | — | 58 | #58 EORDE - TV Cabinet | Rp5.199.000 | Rp5.978.850 | — | ya | Rp5.199.000 | Rp5.978.850 | −Rp779.850 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 5978850 / katalog 5199000 = 1.1500 |
| `geom` | Putih | 61 | #61 GEOM | Rp1.850.000 | Rp2.127.500 | — | ya | Rp1.850.000 | Rp2.127.500 | −Rp277.500 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 2127500 / katalog 1850000 = 1.1500 |
| `geom` | Hitam | 61 | #61 GEOM | Rp1.850.000 | Rp2.127.500 | — | ya | Rp1.850.000 | Rp2.127.500 | −Rp277.500 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 2127500 / katalog 1850000 = 1.1500 |
| `geom` | Abu-abu | 61 | #61 GEOM | Rp1.850.000 | Rp2.127.500 | — | ya | Rp1.850.000 | Rp2.127.500 | −Rp277.500 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 2127500 / katalog 1850000 = 1.1500 |
| `guise-ottoman` | Fabric · Black | 768 | #768 Guise - Ottoman | Rp1.416.000 | Rp1.628.400 | — | ya | Rp1.416.000 | Rp1.628.400 | −Rp212.400 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 1628400 / katalog 1416000 = 1.1500 |
| `guise-ottoman` | Fabric · Blue | 768 | #768 Guise - Ottoman | Rp1.416.000 | Rp1.628.400 | — | ya | Rp1.416.000 | Rp1.628.400 | −Rp212.400 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 1628400 / katalog 1416000 = 1.1500 |
| `guise-ottoman` | Fabric · Custard | 768 | #768 Guise - Ottoman | Rp1.416.000 | Rp1.628.400 | — | ya | Rp1.416.000 | Rp1.628.400 | −Rp212.400 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 1628400 / katalog 1416000 = 1.1500 |
| `guise-ottoman` | Fabric · Graphite | 768 | #768 Guise - Ottoman | Rp1.416.000 | Rp1.628.400 | — | ya | Rp1.416.000 | Rp1.628.400 | −Rp212.400 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 1628400 / katalog 1416000 = 1.1500 |
| `guise-ottoman` | Fabric · Ivory | 768 | #768 Guise - Ottoman | Rp1.416.000 | Rp1.628.400 | — | ya | Rp1.416.000 | Rp1.628.400 | −Rp212.400 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 1628400 / katalog 1416000 = 1.1500 |
| `guise-ottoman` | Fabric · Mid Grey | 768 | #768 Guise - Ottoman | Rp1.416.000 | Rp1.628.400 | — | ya | Rp1.416.000 | Rp1.628.400 | −Rp212.400 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 1628400 / katalog 1416000 = 1.1500 |
| `guise-ottoman` | Faux leather · Black | 768 | #768 Guise - Ottoman | Rp1.666.000 | Rp1.628.400 | — | ya | Rp1.666.000 | Rp1.628.400 | Rp37.600 | +2,3% | NEEDS_CONFIRMATION | Beberapa varian berbagi ID 768 dan tidak ada yang = price1 (mungkin opsi, belum terbukti) | harga varian: Black 1666000; Black 1416000; Blue 1416000; Custard 1416000; Graphite 1416000; Ivory 1416000; Mid Grey 1416000; Canyon 1666000; D. Grey 1666000; Peanut 1666000; Snow 1666000; Vl. Grey 1666000 |
| `guise-ottoman` | Faux leather · Canyon | 768 | #768 Guise - Ottoman | Rp1.666.000 | Rp1.628.400 | — | ya | Rp1.666.000 | Rp1.628.400 | Rp37.600 | +2,3% | NEEDS_CONFIRMATION | Beberapa varian berbagi ID 768 dan tidak ada yang = price1 (mungkin opsi, belum terbukti) | harga varian: Canyon 1666000; Black 1416000; Blue 1416000; Custard 1416000; Graphite 1416000; Ivory 1416000; Mid Grey 1416000; Black 1666000; D. Grey 1666000; Peanut 1666000; Snow 1666000; Vl. Grey 1666000 |
| `guise-ottoman` | Faux leather · D. Grey | 768 | #768 Guise - Ottoman | Rp1.666.000 | Rp1.628.400 | — | ya | Rp1.666.000 | Rp1.628.400 | Rp37.600 | +2,3% | NEEDS_CONFIRMATION | Beberapa varian berbagi ID 768 dan tidak ada yang = price1 (mungkin opsi, belum terbukti) | harga varian: D. Grey 1666000; Black 1416000; Blue 1416000; Custard 1416000; Graphite 1416000; Ivory 1416000; Mid Grey 1416000; Black 1666000; Canyon 1666000; Peanut 1666000; Snow 1666000; Vl. Grey 1666000 |
| `guise-ottoman` | Faux leather · Peanut | 768 | #768 Guise - Ottoman | Rp1.666.000 | Rp1.628.400 | — | ya | Rp1.666.000 | Rp1.628.400 | Rp37.600 | +2,3% | NEEDS_CONFIRMATION | Beberapa varian berbagi ID 768 dan tidak ada yang = price1 (mungkin opsi, belum terbukti) | harga varian: Peanut 1666000; Black 1416000; Blue 1416000; Custard 1416000; Graphite 1416000; Ivory 1416000; Mid Grey 1416000; Black 1666000; Canyon 1666000; D. Grey 1666000; Snow 1666000; Vl. Grey 1666000 |
| `guise-ottoman` | Faux leather · Snow | 768 | #768 Guise - Ottoman | Rp1.666.000 | Rp1.628.400 | — | ya | Rp1.666.000 | Rp1.628.400 | Rp37.600 | +2,3% | NEEDS_CONFIRMATION | Beberapa varian berbagi ID 768 dan tidak ada yang = price1 (mungkin opsi, belum terbukti) | harga varian: Snow 1666000; Black 1416000; Blue 1416000; Custard 1416000; Graphite 1416000; Ivory 1416000; Mid Grey 1416000; Black 1666000; Canyon 1666000; D. Grey 1666000; Peanut 1666000; Vl. Grey 1666000 |
| `guise-ottoman` | Faux leather · Vl. Grey | 768 | #768 Guise - Ottoman | Rp1.666.000 | Rp1.628.400 | — | ya | Rp1.666.000 | Rp1.628.400 | Rp37.600 | +2,3% | NEEDS_CONFIRMATION | Beberapa varian berbagi ID 768 dan tidak ada yang = price1 (mungkin opsi, belum terbukti) | harga varian: Vl. Grey 1666000; Black 1416000; Blue 1416000; Custard 1416000; Graphite 1416000; Ivory 1416000; Mid Grey 1416000; Black 1666000; Canyon 1666000; D. Grey 1666000; Peanut 1666000; Snow 1666000 |
| `guise-storage-bench` | Fabric · Blue | 769 | #769 GUISE - Storage Bench | Rp2.400.000 | Rp2.760.000 | — | ya | Rp2.400.000 | Rp2.760.000 | −Rp360.000 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 2760000 / katalog 2400000 = 1.1500 |
| `guise-storage-bench` | Fabric · Custard | 769 | #769 GUISE - Storage Bench | Rp2.400.000 | Rp2.760.000 | — | ya | Rp2.400.000 | Rp2.760.000 | −Rp360.000 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 2760000 / katalog 2400000 = 1.1500 |
| `guise-storage-bench` | Fabric · Graphite | 769 | #769 GUISE - Storage Bench | Rp2.400.000 | Rp2.760.000 | — | ya | Rp2.400.000 | Rp2.760.000 | −Rp360.000 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 2760000 / katalog 2400000 = 1.1500 |
| `guise-storage-bench` | Fabric · Ivory | 769 | #769 GUISE - Storage Bench | Rp2.400.000 | Rp2.760.000 | — | ya | Rp2.400.000 | Rp2.760.000 | −Rp360.000 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 2760000 / katalog 2400000 = 1.1500 |
| `guise-storage-bench` | Fabric · Mid Grey | 769 | #769 GUISE - Storage Bench | Rp2.400.000 | Rp2.760.000 | — | ya | Rp2.400.000 | Rp2.760.000 | −Rp360.000 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 2760000 / katalog 2400000 = 1.1500 |
| `guise-storage-bench` | Faux leather · Black | 769 | #769 GUISE - Storage Bench | Rp2.550.000 | Rp2.760.000 | — | ya | Rp2.550.000 | Rp2.760.000 | −Rp210.000 | −7,6% | NEEDS_CONFIRMATION | Beberapa varian berbagi ID 769 dan tidak ada yang = price1 (mungkin opsi, belum terbukti) | harga varian: Black 2550000; Blue 2400000; Custard 2400000; Graphite 2400000; Ivory 2400000; Mid Grey 2400000; Canyon 2550000; D. Grey 2550000; Peanut 2550000; Snow 2550000; Vl. Grey 2550000; Black 2400000 |
| `guise-storage-bench` | Faux leather · Canyon | 769 | #769 GUISE - Storage Bench | Rp2.550.000 | Rp2.760.000 | — | ya | Rp2.550.000 | Rp2.760.000 | −Rp210.000 | −7,6% | NEEDS_CONFIRMATION | Beberapa varian berbagi ID 769 dan tidak ada yang = price1 (mungkin opsi, belum terbukti) | harga varian: Canyon 2550000; Blue 2400000; Custard 2400000; Graphite 2400000; Ivory 2400000; Mid Grey 2400000; Black 2550000; D. Grey 2550000; Peanut 2550000; Snow 2550000; Vl. Grey 2550000; Black 2400000 |
| `guise-storage-bench` | Faux leather · D. Grey | 769 | #769 GUISE - Storage Bench | Rp2.550.000 | Rp2.760.000 | — | ya | Rp2.550.000 | Rp2.760.000 | −Rp210.000 | −7,6% | NEEDS_CONFIRMATION | Beberapa varian berbagi ID 769 dan tidak ada yang = price1 (mungkin opsi, belum terbukti) | harga varian: D. Grey 2550000; Blue 2400000; Custard 2400000; Graphite 2400000; Ivory 2400000; Mid Grey 2400000; Black 2550000; Canyon 2550000; Peanut 2550000; Snow 2550000; Vl. Grey 2550000; Black 2400000 |
| `guise-storage-bench` | Faux leather · Peanut | 769 | #769 GUISE - Storage Bench | Rp2.550.000 | Rp2.760.000 | — | ya | Rp2.550.000 | Rp2.760.000 | −Rp210.000 | −7,6% | NEEDS_CONFIRMATION | Beberapa varian berbagi ID 769 dan tidak ada yang = price1 (mungkin opsi, belum terbukti) | harga varian: Peanut 2550000; Blue 2400000; Custard 2400000; Graphite 2400000; Ivory 2400000; Mid Grey 2400000; Black 2550000; Canyon 2550000; D. Grey 2550000; Snow 2550000; Vl. Grey 2550000; Black 2400000 |
| `guise-storage-bench` | Faux leather · Snow | 769 | #769 GUISE - Storage Bench | Rp2.550.000 | Rp2.760.000 | — | ya | Rp2.550.000 | Rp2.760.000 | −Rp210.000 | −7,6% | NEEDS_CONFIRMATION | Beberapa varian berbagi ID 769 dan tidak ada yang = price1 (mungkin opsi, belum terbukti) | harga varian: Snow 2550000; Blue 2400000; Custard 2400000; Graphite 2400000; Ivory 2400000; Mid Grey 2400000; Black 2550000; Canyon 2550000; D. Grey 2550000; Peanut 2550000; Vl. Grey 2550000; Black 2400000 |
| `guise-storage-bench` | Faux leather · Vl. Grey | 769 | #769 GUISE - Storage Bench | Rp2.550.000 | Rp2.760.000 | — | ya | Rp2.550.000 | Rp2.760.000 | −Rp210.000 | −7,6% | NEEDS_CONFIRMATION | Beberapa varian berbagi ID 769 dan tidak ada yang = price1 (mungkin opsi, belum terbukti) | harga varian: Vl. Grey 2550000; Blue 2400000; Custard 2400000; Graphite 2400000; Ivory 2400000; Mid Grey 2400000; Black 2550000; Canyon 2550000; D. Grey 2550000; Peanut 2550000; Snow 2550000; Black 2400000 |
| `guise-storage-bench` | Fabric · Black | 769 | #769 GUISE - Storage Bench | Rp2.400.000 | Rp2.760.000 | — | ya | Rp2.400.000 | Rp2.760.000 | −Rp360.000 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | price1 2760000 / katalog 2400000 = 1.1500 |
| `halved-dining-table` | — | 71 | #71 HALVED 200 | Rp7.890.000 | Rp3.575.000 | — | ya | Rp7.890.000 | Rp3.575.000 | Rp4.315.000 | +120,7% | NEEDS_CONFIRMATION | Kemungkinan beda ukuran | ID 71 = "HALVED 200"; situs tidak menyebut ukuran |
| `somno-bed-pillow` | Standar | 128 | #128 SOMNO BED PILLOW - Standar | Rp99.000 | Rp159.000 | — | ya | Rp99.000 | Rp159.000 | −Rp60.000 | −37,7% | NEEDS_CONFIRMATION | Harga tertukar dengan somno-bed-pillow › Standar Lite (ID 129) | katalog 99000 = price1 #129, dan katalog 159000 = price1 #128 |
| `somno-bed-pillow` | Standar Lite | 129 | #129 SOMNO BED PILLOW - Standar Lite | Rp159.000 | Rp99.000 | — | ya | Rp159.000 | Rp99.000 | Rp60.000 | +60,6% | NEEDS_CONFIRMATION | Harga tertukar dengan somno-bed-pillow › Standar (ID 128) | katalog 159000 = price1 #128, dan katalog 99000 = price1 #129 |
| `storage-tray-each` | S | 647 | #647 EACH - STORAGE TRAY - S | Rp9.978 | Rp9.900 | — | ya | Rp9.978 | Rp9.900 | Rp78 | +0,8% | NEEDS_CONFIRMATION | Selisih kecil (≤ Rp1.000), kemungkinan pembulatan | price1 9900 vs katalog 9978 |
| `storage-tray-each` | M | 648 | #648 EACH - STORAGE TRAY - M | Rp23.978 | Rp24.000 | — | ya | Rp23.978 | Rp24.000 | −Rp22 | −0,1% | NEEDS_CONFIRMATION | Selisih kecil (≤ Rp1.000), kemungkinan pembulatan | price1 24000 vs katalog 23978 |
| `capra-deluxe-ottoman` | — | — | — | Rp2.714.000 | — | — | ya | Rp2.714.000 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: 22 ("CAPRA DELUXE - Ottoman") |
| `cubix-series-1-seater-ac-kayu-terang` | Terang › Black | — | — | Rp1.102.500 | — | — | ya | Rp1.102.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 27, Gelap → 26 ("CUBIX 1 Seater AC") |
| `cubix-series-1-seater-ac-kayu-terang` | Terang › Blue | — | — | Rp1.102.500 | — | — | ya | Rp1.102.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 27, Gelap → 26 ("CUBIX 1 Seater AC") |
| `cubix-series-1-seater-ac-kayu-terang` | Terang › Custard | — | — | Rp1.102.500 | — | — | ya | Rp1.102.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 27, Gelap → 26 ("CUBIX 1 Seater AC") |
| `cubix-series-1-seater-ac-kayu-terang` | Terang › Graphite | — | — | Rp1.102.500 | — | — | ya | Rp1.102.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 27, Gelap → 26 ("CUBIX 1 Seater AC") |
| `cubix-series-1-seater-ac-kayu-terang` | Terang › Ivory | — | — | Rp1.102.500 | — | — | ya | Rp1.102.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 27, Gelap → 26 ("CUBIX 1 Seater AC") |
| `cubix-series-1-seater-ac-kayu-terang` | Terang › Mid Grey | — | — | Rp1.102.500 | — | — | ya | Rp1.102.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 27, Gelap → 26 ("CUBIX 1 Seater AC") |
| `cubix-series-1-seater-ac-kayu-terang` | Gelap › Black | — | — | Rp1.102.500 | — | — | ya | Rp1.102.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 27, Gelap → 26 ("CUBIX 1 Seater AC") |
| `cubix-series-1-seater-ac-kayu-terang` | Gelap › Blue | — | — | Rp1.102.500 | — | — | ya | Rp1.102.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 27, Gelap → 26 ("CUBIX 1 Seater AC") |
| `cubix-series-1-seater-ac-kayu-terang` | Gelap › Custard | — | — | Rp1.102.500 | — | — | ya | Rp1.102.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 27, Gelap → 26 ("CUBIX 1 Seater AC") |
| `cubix-series-1-seater-ac-kayu-terang` | Gelap › Graphite | — | — | Rp1.102.500 | — | — | ya | Rp1.102.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 27, Gelap → 26 ("CUBIX 1 Seater AC") |
| `cubix-series-1-seater-ac-kayu-terang` | Gelap › Ivory | — | — | Rp1.102.500 | — | — | ya | Rp1.102.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 27, Gelap → 26 ("CUBIX 1 Seater AC") |
| `cubix-series-1-seater-ac-kayu-terang` | Gelap › Mid Grey | — | — | Rp1.102.500 | — | — | ya | Rp1.102.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 27, Gelap → 26 ("CUBIX 1 Seater AC") |
| `cubix-series-1-seater-al-kayu-terang` | Terang › Black | — | — | Rp997.500 | — | — | ya | Rp997.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 29, Gelap → 28 ("CUBIX 1 Seater AL") |
| `cubix-series-1-seater-al-kayu-terang` | Terang › Blue | — | — | Rp997.500 | — | — | ya | Rp997.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 29, Gelap → 28 ("CUBIX 1 Seater AL") |
| `cubix-series-1-seater-al-kayu-terang` | Terang › Custard | — | — | Rp997.500 | — | — | ya | Rp997.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 29, Gelap → 28 ("CUBIX 1 Seater AL") |
| `cubix-series-1-seater-al-kayu-terang` | Terang › Graphite | — | — | Rp997.500 | — | — | ya | Rp997.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 29, Gelap → 28 ("CUBIX 1 Seater AL") |
| `cubix-series-1-seater-al-kayu-terang` | Terang › Ivory | — | — | Rp997.500 | — | — | ya | Rp997.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 29, Gelap → 28 ("CUBIX 1 Seater AL") |
| `cubix-series-1-seater-al-kayu-terang` | Terang › Mid Grey | — | — | Rp997.500 | — | — | ya | Rp997.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 29, Gelap → 28 ("CUBIX 1 Seater AL") |
| `cubix-series-1-seater-al-kayu-terang` | Gelap › Black | — | — | Rp997.500 | — | — | ya | Rp997.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 29, Gelap → 28 ("CUBIX 1 Seater AL") |
| `cubix-series-1-seater-al-kayu-terang` | Gelap › Blue | — | — | Rp997.500 | — | — | ya | Rp997.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 29, Gelap → 28 ("CUBIX 1 Seater AL") |
| `cubix-series-1-seater-al-kayu-terang` | Gelap › Custard | — | — | Rp997.500 | — | — | ya | Rp997.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 29, Gelap → 28 ("CUBIX 1 Seater AL") |
| `cubix-series-1-seater-al-kayu-terang` | Gelap › Graphite | — | — | Rp997.500 | — | — | ya | Rp997.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 29, Gelap → 28 ("CUBIX 1 Seater AL") |
| `cubix-series-1-seater-al-kayu-terang` | Gelap › Ivory | — | — | Rp997.500 | — | — | ya | Rp997.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 29, Gelap → 28 ("CUBIX 1 Seater AL") |
| `cubix-series-1-seater-al-kayu-terang` | Gelap › Mid Grey | — | — | Rp997.500 | — | — | ya | Rp997.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 29, Gelap → 28 ("CUBIX 1 Seater AL") |
| `cubix-series-2-seater-ac-ac-kayu-terang` | Terang › Black | — | — | Rp2.194.500 | — | — | ya | Rp2.194.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 33, Gelap → 32 ("CUBIX 2 Seaters AC AC") |
| `cubix-series-2-seater-ac-ac-kayu-terang` | Terang › Blue | — | — | Rp2.194.500 | — | — | ya | Rp2.194.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 33, Gelap → 32 ("CUBIX 2 Seaters AC AC") |
| `cubix-series-2-seater-ac-ac-kayu-terang` | Terang › Custard | — | — | Rp2.194.500 | — | — | ya | Rp2.194.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 33, Gelap → 32 ("CUBIX 2 Seaters AC AC") |
| `cubix-series-2-seater-ac-ac-kayu-terang` | Terang › Graphite | — | — | Rp2.194.500 | — | — | ya | Rp2.194.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 33, Gelap → 32 ("CUBIX 2 Seaters AC AC") |
| `cubix-series-2-seater-ac-ac-kayu-terang` | Terang › Ivory | — | — | Rp2.194.500 | — | — | ya | Rp2.194.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 33, Gelap → 32 ("CUBIX 2 Seaters AC AC") |
| `cubix-series-2-seater-ac-ac-kayu-terang` | Terang › Mid Grey | — | — | Rp2.194.500 | — | — | ya | Rp2.194.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 33, Gelap → 32 ("CUBIX 2 Seaters AC AC") |
| `cubix-series-2-seater-ac-ac-kayu-terang` | Gelap › Black | — | — | Rp2.194.500 | — | — | ya | Rp2.194.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 33, Gelap → 32 ("CUBIX 2 Seaters AC AC") |
| `cubix-series-2-seater-ac-ac-kayu-terang` | Gelap › Blue | — | — | Rp2.194.500 | — | — | ya | Rp2.194.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 33, Gelap → 32 ("CUBIX 2 Seaters AC AC") |
| `cubix-series-2-seater-ac-ac-kayu-terang` | Gelap › Custard | — | — | Rp2.194.500 | — | — | ya | Rp2.194.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 33, Gelap → 32 ("CUBIX 2 Seaters AC AC") |
| `cubix-series-2-seater-ac-ac-kayu-terang` | Gelap › Graphite | — | — | Rp2.194.500 | — | — | ya | Rp2.194.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 33, Gelap → 32 ("CUBIX 2 Seaters AC AC") |
| `cubix-series-2-seater-ac-ac-kayu-terang` | Gelap › Ivory | — | — | Rp2.194.500 | — | — | ya | Rp2.194.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 33, Gelap → 32 ("CUBIX 2 Seaters AC AC") |
| `cubix-series-2-seater-ac-ac-kayu-terang` | Gelap › Mid Grey | — | — | Rp2.194.500 | — | — | ya | Rp2.194.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 33, Gelap → 32 ("CUBIX 2 Seaters AC AC") |
| `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Terang › Black | — | — | Rp3.192.000 | — | — | ya | Rp3.192.000 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 35, Gelap → 34 ("CUBIX 3 Seaters AC AL AC") |
| `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Terang › Blue | — | — | Rp3.192.000 | — | — | ya | Rp3.192.000 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 35, Gelap → 34 ("CUBIX 3 Seaters AC AL AC") |
| `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Terang › Custard | — | — | Rp3.192.000 | — | — | ya | Rp3.192.000 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 35, Gelap → 34 ("CUBIX 3 Seaters AC AL AC") |
| `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Terang › Graphite | — | — | Rp3.192.000 | — | — | ya | Rp3.192.000 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 35, Gelap → 34 ("CUBIX 3 Seaters AC AL AC") |
| `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Terang › Ivory | — | — | Rp3.192.000 | — | — | ya | Rp3.192.000 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 35, Gelap → 34 ("CUBIX 3 Seaters AC AL AC") |
| `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Terang › Mid Grey | — | — | Rp3.192.000 | — | — | ya | Rp3.192.000 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 35, Gelap → 34 ("CUBIX 3 Seaters AC AL AC") |
| `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Gelap › Black | — | — | Rp3.192.000 | — | — | ya | Rp3.192.000 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 35, Gelap → 34 ("CUBIX 3 Seaters AC AL AC") |
| `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Gelap › Blue | — | — | Rp3.192.000 | — | — | ya | Rp3.192.000 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 35, Gelap → 34 ("CUBIX 3 Seaters AC AL AC") |
| `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Gelap › Custard | — | — | Rp3.192.000 | — | — | ya | Rp3.192.000 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 35, Gelap → 34 ("CUBIX 3 Seaters AC AL AC") |
| `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Gelap › Graphite | — | — | Rp3.192.000 | — | — | ya | Rp3.192.000 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 35, Gelap → 34 ("CUBIX 3 Seaters AC AL AC") |
| `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Gelap › Ivory | — | — | Rp3.192.000 | — | — | ya | Rp3.192.000 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 35, Gelap → 34 ("CUBIX 3 Seaters AC AL AC") |
| `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Gelap › Mid Grey | — | — | Rp3.192.000 | — | — | ya | Rp3.192.000 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 35, Gelap → 34 ("CUBIX 3 Seaters AC AL AC") |
| `cubix-series-ottoman-kayu-terang` | Terang › Black | — | — | Rp892.500 | — | — | ya | Rp892.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 31, Gelap → 30 ("CUBIX 1 Seater Ottoman") |
| `cubix-series-ottoman-kayu-terang` | Terang › Blue | — | — | Rp892.500 | — | — | ya | Rp892.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 31, Gelap → 30 ("CUBIX 1 Seater Ottoman") |
| `cubix-series-ottoman-kayu-terang` | Terang › Custard | — | — | Rp892.500 | — | — | ya | Rp892.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 31, Gelap → 30 ("CUBIX 1 Seater Ottoman") |
| `cubix-series-ottoman-kayu-terang` | Terang › Graphite | — | — | Rp892.500 | — | — | ya | Rp892.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 31, Gelap → 30 ("CUBIX 1 Seater Ottoman") |
| `cubix-series-ottoman-kayu-terang` | Terang › Ivory | — | — | Rp892.500 | — | — | ya | Rp892.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 31, Gelap → 30 ("CUBIX 1 Seater Ottoman") |
| `cubix-series-ottoman-kayu-terang` | Terang › Mid Grey | — | — | Rp892.500 | — | — | ya | Rp892.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 31, Gelap → 30 ("CUBIX 1 Seater Ottoman") |
| `cubix-series-ottoman-kayu-terang` | Gelap › Black | — | — | Rp892.500 | — | — | ya | Rp892.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 31, Gelap → 30 ("CUBIX 1 Seater Ottoman") |
| `cubix-series-ottoman-kayu-terang` | Gelap › Blue | — | — | Rp892.500 | — | — | ya | Rp892.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 31, Gelap → 30 ("CUBIX 1 Seater Ottoman") |
| `cubix-series-ottoman-kayu-terang` | Gelap › Custard | — | — | Rp892.500 | — | — | ya | Rp892.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 31, Gelap → 30 ("CUBIX 1 Seater Ottoman") |
| `cubix-series-ottoman-kayu-terang` | Gelap › Graphite | — | — | Rp892.500 | — | — | ya | Rp892.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 31, Gelap → 30 ("CUBIX 1 Seater Ottoman") |
| `cubix-series-ottoman-kayu-terang` | Gelap › Ivory | — | — | Rp892.500 | — | — | ya | Rp892.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 31, Gelap → 30 ("CUBIX 1 Seater Ottoman") |
| `cubix-series-ottoman-kayu-terang` | Gelap › Mid Grey | — | — | Rp892.500 | — | — | ya | Rp892.500 | — | — | — | MISSING_MAPPING | Tanpa higprodukID (priceLock) | Kandidat ID: Terang → 31, Gelap → 30 ("CUBIX 1 Seater Ottoman") |

Simpul dasar yang bukan simpul jual (varian induk yang hanya dijual lewat sub-varian turunan):

| Produk | Dasar | Master | Harga dasar | price1 | Selisih | % | Kategori | Alasan | Turunan |
|---|---:|---|---|---:|---:|---:|---|---|---|
| `eorde` | 5 Seater Tanpa Mesin | #707 EORDE - Sofa Sectional -5 Seater Tanpa Mesin | Rp24.800.000 | Rp18.400.000 | Rp6.400.000 | +34,8% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 5 Seater 1 Mesin | #708 EORDE - Sofa Sectional -5 Seater 1 Mesin | Rp28.800.000 | Rp21.275.000 | Rp7.525.000 | +35,4% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 5 Seater 2 Mesin | #709 EORDE - Sofa Sectional -5 Seater 2 Mesin | Rp33.300.000 | Rp24.150.000 | Rp9.150.000 | +37,9% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 6 Seater Tanpa Mesin | #710 EORDE - Sofa Sectional -6 Seater Tanpa Mesin | Rp31.600.000 | Rp23.575.000 | Rp8.025.000 | +34% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 6 Seater 1 Mesin | #711 EORDE - Sofa Sectional -6 Seater 1 Mesin | Rp35.600.000 | Rp26.450.000 | Rp9.150.000 | +34,6% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 6 Seater 2 Mesin | #712 EORDE - Sofa Sectional -6 Seater 2 Mesin | Rp39.600.000 | Rp29.325.000 | Rp10.275.000 | +35% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 7 Seater Type A Tanpa Mesin | #713 EORDE - Sofa Sectional -7 Seater Type A Tanpa Mesin | Rp34.800.000 | Rp25.300.000 | Rp9.500.000 | +37,5% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 7 Seater Type A 1 Mesin | #714 EORDE - Sofa Sectional -7 Seater Type A 1 Mesin | Rp38.800.000 | Rp28.175.000 | Rp10.625.000 | +37,7% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 7 Seater Type A 2 Mesin | #715 EORDE - Sofa Sectional -7 Seater Type A 2 Mesin | Rp42.800.000 | Rp31.050.000 | Rp11.750.000 | +37,8% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 7 Seater Type B Tanpa Mesin | #716 EORDE - Sofa Sectional -7 Seater Type B Tanpa Mesin | Rp35.100.000 | Rp27.025.000 | Rp8.075.000 | +29,9% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 7 Seater Type B 1 Mesin | #717 EORDE - Sofa Sectional -7 Seater Type B 1 Mesin | Rp39.600.000 | Rp29.900.000 | Rp9.700.000 | +32,4% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 7 Seater Type B 2 Mesin | #718 EORDE - Sofa Sectional -7 Seater Type B 2 Mesin | Rp44.100.000 | Rp32.775.000 | Rp11.325.000 | +34,6% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 7 Seater Type C Tanpa Mesin | #719 EORDE - Sofa Sectional -7 Seater Type C Tanpa Mesin | Rp35.100.000 | Rp27.025.000 | Rp8.075.000 | +29,9% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 7 Seater Type C 1 Mesin | #720 EORDE - Sofa Sectional -7 Seater Type C 1 Mesin | Rp44.100.000 | Rp29.900.000 | Rp14.200.000 | +47,5% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 7 Seater Type C 2 Mesin | #721 EORDE - Sofa Sectional -7 Seater Type C 2 Mesin | Rp28.500.000 | Rp32.775.000 | −Rp4.275.000 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | 17 |
| `eorde` | 7 Seater Type D Tanpa Mesin | #722 EORDE - Sofa Sectional -7 Seater Type D Tanpa Mesin | Rp36.400.000 | Rp28.750.000 | Rp7.650.000 | +26,6% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 7 Seater Type D 1 Mesin | #723 EORDE - Sofa Sectional -7 Seater Type D 1 Mesin | Rp40.900.000 | Rp31.625.000 | Rp9.275.000 | +29,3% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 7 Seater Type D 2 Mesin | #724 EORDE - Sofa Sectional -7 Seater Type D 2 Mesin | Rp45.400.000 | Rp34.500.000 | Rp10.900.000 | +31,6% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 8 Seater Tanpa Mesin | #725 EORDE - Sofa Sectional -8 Seater Tanpa Mesin | Rp39.600.000 | Rp29.900.000 | Rp9.700.000 | +32,4% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 8 Seater 1 Mesin | #726 EORDE - Sofa Sectional -8 Seater 1 Mesin | Rp44.100.000 | Rp32.775.000 | Rp11.325.000 | +34,6% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 8 Seater 2 Mesin | #727 EORDE - Sofa Sectional -8 Seater 2 Mesin | Rp48.600.000 | Rp35.650.000 | Rp12.950.000 | +36,3% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 9 Seater Tanpa Mesin | #728 EORDE - Sofa Sectional -9 Seater Tanpa Mesin | Rp44.100.000 | Rp33.350.000 | Rp10.750.000 | +32,2% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 9 Seater 1 Mesin | #729 EORDE - Sofa Sectional -9 Seater 1 Mesin | Rp48.600.000 | Rp36.225.000 | Rp12.375.000 | +34,2% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `eorde` | 9 Seater 2 Mesin | #730 EORDE - Sofa Sectional -9 Seater 2 Mesin | Rp48.600.000 | Rp39.100.000 | Rp9.500.000 | +24,3% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `azedra` | (produk) | #777 AZEDRA | Rp7.900.000 | Rp6.500.000 | Rp1.400.000 | +21,5% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `barione-1-seater` | (produk) | #764 Barione- 1 Seater | Rp2.520.000 | Rp2.898.000 | −Rp378.000 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | 17 |
| `barione-3-seater` | (produk) | #763 Barione- 3 Seater | Rp3.874.500 | Rp4.455.675 | −Rp581.175 | −13% | NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | 17 |
| `sf3s-142` | (produk) | #824 SF3s 142 | Rp5.260.000 | Rp4.860.000 | Rp400.000 | +8,2% | NEEDS_CONFIRMATION | Harga tertukar dengan sf3s-174 › (produk) (ID 825) | 17 |
| `sf3s-074` | (produk) | #821 SF3s 074 | Rp4.600.000 | Rp3.550.000 | Rp1.050.000 | +29,6% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `sf3s-x07` | (produk) | #831 SF3S X07 | Rp8.420.000 | Rp6.240.000 | Rp2.180.000 | +34,9% | BASE_PRICE_MISMATCH | Selisih belum terjelaskan (master lebih rendah) | 17 |
| `sf3s-174` | (produk) | #825 SF3s 174 | Rp4.860.000 | Rp5.260.000 | −Rp400.000 | −7,6% | NEEDS_CONFIRMATION | Harga tertukar dengan sf3s-142 › (produk) (ID 824) | 17 |

## 4. Mapping yang tidak valid

| Produk | Varian | ID sekarang | Bukti salah | Padanan di database | price1 padanan | Sama dengan katalog? | Dikunci? |
|---|---|---|---|---|---:|---|---|
| `nora` | — | #88 NORA - Dining Table | ID 88 = "NORA - Dining Table", produk situs = NORA Dining chair | #90 NORA Dining Chair | Rp957.000 | ya (Rp957.000) | ya |
| `cubixct` | Gelap | #41 CUBIX Meja Sudut - Gelap | ID 41 = "CUBIX Meja Sudut - Gelap"; Coffee Table Gelap = ID 39 | #39 CUBIX Coffee Table - Gelap | Rp1.288.000 | tidak (katalog Rp1.120.000) | ya |
| `cruiseo-dining-table` | — | #4 AETHER - CLOUD K100 | ID 4 = "AETHER - CLOUD K100" (lampu), bukan meja makan CRUISEO | #841 CRUISEO | Rp19.350.000 | ya (Rp19.350.000) | ya |
| `poel-modular-cabinet` | Drawer | #737 POEL - Modular Wardrobe (Drawer) | ID 737 = "POEL - Modular Wardrobe (Drawer)" (produk lain); Cabinet Drawer = ID 740 | #740 POEL - Modular Cabinet (Drawer) | Rp3.200.000 | ya (Rp3.200.000) | **tidak**, ikut price1 ID yang salah |
| `void-sky-vx1` | — | #678 VOID - Cloud G1 | ID 678 = "VOID - Cloud G1", bukan VOID SKY VX1 | #847 SKY VX1 | Rp819.000 | ya (Rp819.000) | ya |

Padanan ditemukan dengan mencari nama di `databaseallitem` (read-only). Ini **usulan** dan belum diterapkan. Perbaikan `higprodukID` dilakukan di `databaseallitem_web` / xionco.shop lalu diimpor, atau langsung di `products.json` setelah disetujui.

Peringatan mapping lain (harga sama atau sudah dikategorikan di tempat lain):

| Produk | Varian | Master | Peringatan | Kategori |
|---|---|---|---|---|
| `rhombio-puff-ottoman` | High › Hijau | #107 RHOMBIO HIGH | master hidden=true | EXACT_MATCH |
| `rhombio-puff-ottoman` | High › Merah | #107 RHOMBIO HIGH | master hidden=true | EXACT_MATCH |
| `rhombio-puff-ottoman` | High › Kuning | #107 RHOMBIO HIGH | master hidden=true | EXACT_MATCH |
| `cubix-series-meja-sudut-side` | Gelap | #41 CUBIX Meja Sudut - Gelap | ID juga dipakai cubixct | NEEDS_CONFIRMATION |
| `nora-dining-table` | — | #88 NORA - Dining Table | ID juga dipakai nora | EXACT_MATCH |
| `poel-modular-wardrobe` | Drawer | #737 POEL - Modular Wardrobe (Drawer) | ID juga dipakai poel-modular-cabinet | EXACT_MATCH |
| `void-series-cloud-g1` | — | #678 VOID - Cloud G1 | ID juga dipakai void-sky-vx1 | EXACT_MATCH |
| `aether-cloud-k100` | — | #4 AETHER - CLOUD K100 | ID juga dipakai cruiseo-dining-table | EXACT_MATCH |
| `charger-each` | — | #733 EACH - Fast Charging Adaptor USB Type C | nama master tidak memuat nama produk | EXACT_MATCH |

Catatan pemeriksaan nama: produk ACRYLIC MIRROR dipetakan ke master "SVALINN - <warna> <tebal>" dan warna serta ketebalannya cocok; CHARGER dipetakan ke "EACH - Fast Charging Adaptor USB Type C". Keduanya dinilai wajar. Pemeriksaan otomatis membandingkan kata nama produk dan angka ukuran (cm) dengan nama master; nama yang cocok tidak menjamin varian ukuran/warna benar bila harganya juga sama.

## 5. Add-on yang terverifikasi

Sumber satu-satunya: `tools/price-options.js`. Syarat bukti: varian lain dengan ID sama = price1, tambahan seragam, dan bukan pola ×1,15.

| Produk | Komponen | Dasar (ID) | price1 | Tambahan | Simpul | Bukti |
|---|---|---:|---:|---:|---:|---|
| `kyrios` | material.fauxleather | #69 GUISE KYRIOS 3 Seater | Rp3.978.000 | Rp690.000 | 6 | Fabric (ID 69) = Rp3.978.000 = price1 69; Faux leather (ID 69) = Rp4.668.000 |
| `guise` | material.fauxleather | #67 GUISE 3 Seaters | Rp4.068.000 | Rp450.000 | 6 | Fabric (ID 67) = Rp4.068.000 = price1 67; Faux leather = Rp4.518.000 |
| `tesse-kursi-puff-ottoman` | packing.luar3layer | #133 TESSE | Rp520.650 | Rp30.000 | 10 | sub "Jabodetabek" (ID 133) = Rp520.650 = price1 133; sub "Luar 3 Layer" = Rp550.650 |
| `kyrios-1-seater` | material.fauxleather | #68 GUISE KYRIOS 1 Seater | Rp2.749.500 | Rp200.000 | 6 | Fabric (ID 68) = Rp2.749.500 = price1 68; Faux leather = Rp2.949.500 |
| `guise-2-seater` | material.fauxleather | #66 GUISE 2 Seaters | Rp2.950.000 | Rp300.000 | 6 | Fabric (ID 66) = Rp2.950.000 = price1 66; Faux leather = Rp3.250.000 |
| `guise-1-seater` | material.fauxleather | #65 GUISE 1 Seater | Rp2.714.000 | Rp250.000 | 6 | Fabric (ID 65) = Rp2.714.000 = price1 65; Faux leather = Rp2.964.000 |
| `gliza-tv-cabinet-stand` | packing.kayu | #62 GLIZA | Rp2.976.750 | Rp300.000 | 1 | "Packing Plastik" (ID 62) = Rp2.976.750 = price1 62; "Packing Kayu" = Rp3.276.750 |
| `aether-cloud-ae8` | lamp.bulb | #797 AETHER CLOUD - AE8 | Rp342.347 | Rp30.000 | 1 | "Bulb not included" (ID 797) = Rp342.347 = price1 797; "Bulb included" = Rp372.347 |

Bukan add-on, belum terbukti: `cameo`, `guise-ottoman`, `guise-storage-bench`. Varian berbagi ID tetapi tidak ada yang sama dengan price1, sehingga masuk NEEDS_CONFIRMATION. Pola ×1,15 juga tidak dianggap add-on.

## 6. Derived price dan formulanya

| Jenis | Rumus | Sumber | Simpul siap (DERIVED_PRICE) | Simpul turunan terblokir dasar |
|---|---|---|---:|---:|
| Seperti foto (`auto: std`) | Final = Final(dasar) + 0 | tools/curate.js `std()` | 133 | 219 |
| Elite Fabric (`elite.fb.N`) | Final = Final(dasar) + ELITE_FB[N] — 1 seat Rp100.000, 2 seat Rp180.000, 3 seat Rp250.000, set/besar Rp430.000 | tools/curate.js (katalog Tokopedia XIONCO Official, Okt 2026) | 250 | 400 |
| Elite Faux leather (`elite.fx.N`) | Final = Final(dasar) + ELITE_FX[N] — Rp150.000 / Rp250.000 / Rp325.000 / Rp430.000 | tools/curate.js | 50 | 0 |
| Elite khusus (`elite.fix.<id>`) | CANIS +Rp340.000; EORDE Sofa Bed +Rp0 | tools/curate.js ELITE_FIX | 0 | 10 |

Semua 1072 turunan lolos pemeriksaan: harga = harga dasar + tambahan, dan tambahan cocok dengan tabel di `tools/curate.js`. Yang memblokir hanya simpul dasarnya. Catatan: rumus Elite adalah aturan situs (bukan dari database). Nilainya berasal dari katalog Tokopedia, tetapi belum ada persetujuan tertulis pemilik di repo.

## 7. Locked price dan alasannya

Field `priceLock` tidak menyimpan alasan, dan tidak ada daftar persetujuan bisnis di repo. Karena itu **tidak ada simpul yang memenuhi LOCKED_PRICE**. Alasan teknis penguncian (dari `tools/hig-classify.js` dan rekonsiliasi ini):

| Kategori | Alasan | Simpul terkunci |
|---|---|---:|
| BASE_PRICE_MISMATCH | Selisih belum terjelaskan | 458 |
| MISSING_MAPPING | Tanpa higprodukID | 141 |
| NEEDS_CONFIRMATION | Pola ×1,15: price1 = katalog × 1,15 | 120 |
| NEEDS_CONFIRMATION | Harga tertukar | 36 |
| NEEDS_CONFIRMATION | Beberapa varian berbagi ID 768 dan tidak ada yang = price1 | 6 |
| NEEDS_CONFIRMATION | Beberapa varian berbagi ID 769 dan tidak ada yang = price1 | 6 |
| INVALID_MAPPING | Salah mapping ID | 4 |
| NEEDS_CONFIRMATION | Selisih kecil | 4 |
| NEEDS_CONFIRMATION | Beberapa varian berbagi ID 17 dan tidak ada yang = price1 | 1 |
| BASE_PRICE_MISMATCH | Salah ketik harga katalog | 1 |
| NEEDS_CONFIRMATION | Kemungkinan beda ukuran | 1 |

Agar sebuah kunci bisa menjadi LOCKED_PRICE yang sah, perlu alasan dan persetujuan tertulis per produk, misalnya field `priceLockReason` atau daftar di `docs/master-price/`. Ini usulan untuk Phase 2.

## 8. Produk yang membutuhkan keputusan bisnis

**Pola ×1,15: price1 = harga katalog × 1,15** — 16 produk, 120 simpul. Keputusan: Apakah kenaikan 15% di HIG berlaku untuk situs (ikut price1, harga naik), atau harga toko tetap (kunci beralasan)?

`cameo` (13; katalog Rp4.592.000 vs price1 Rp5.280.800), `canis` (14; katalog Rp7.150.000 vs price1 Rp8.222.500), `eorde` (17; katalog Rp28.500.000 vs price1 Rp32.775.000), `geom` (3; katalog Rp1.850.000 vs price1 Rp2.127.500), `cubixct` (1; katalog Rp1.120.000 vs price1 Rp1.288.000), `ashara` (1; katalog Rp24.999.200 vs price1 Rp28.749.080), `barione-1-seater` (17; katalog Rp2.520.000 vs price1 Rp2.898.000), `barione-3-seater` (17; katalog Rp3.874.500 vs price1 Rp4.455.675), `guise-ottoman` (6; katalog Rp1.416.000 vs price1 Rp1.628.400), `guise-storage-bench` (6; katalog Rp2.400.000 vs price1 Rp2.760.000), `cubix-series-meja-sudut-side` (2; katalog Rp780.000 vs price1 Rp897.000), `eorde-coffee-table` (1; katalog Rp4.899.000 vs price1 Rp5.633.850), `ashara-54-nightstand` (1; katalog Rp6.799.200 vs price1 Rp7.819.080), `eorde-curio-tv-cabinet` (1; katalog Rp5.199.000 vs price1 Rp5.978.850), `cubix-series-throw-pillow-b` (10; katalog Rp108.000 vs price1 Rp124.200), `cubix-series-throw-pillow-set` (10; katalog Rp173.000 vs price1 Rp198.950)

**Harga tertukar antar varian/produk** — 3 produk, 36 simpul. Keputusan: Mana yang benar: situs atau HIG? Perbaiki sumber yang salah.

`sf3s-142` (17; katalog Rp5.260.000 vs price1 Rp4.860.000), `sf3s-174` (17; katalog Rp4.860.000 vs price1 Rp5.260.000), `somno-bed-pillow` (2; katalog Rp99.000 vs price1 Rp159.000)

**EORDE Sectional: katalog 24–47% di atas price1 (tanpa pola tetap)** — 1 produk, 391 simpul. Keputusan: Harga situs (Rp24,8–48,6 jt) atau price1 (Rp18,4–39,1 jt)? Catatan: "7 Seater Type C 2 Mesin" katalog Rp28,5 jt jauh di bawah saudaranya (Type C 1 Mesin Rp44,1 jt), dan 9 Seater 1 Mesin = 2 Mesin = Rp48,6 jt; kemungkinan salah input.

`eorde` (391; katalog Rp24.800.000 vs price1 Rp18.400.000)

**Selisih belum terjelaskan (selain EORDE)** — 16 produk, 67 simpul. Keputusan: Butuh daftar harga resmi atau keputusan per produk.

`syme` (2; katalog Rp9.922.500 vs price1 Rp7.513.000), `azedra` (17; katalog Rp7.900.000 vs price1 Rp6.500.000), `sf3s-074` (17; katalog Rp4.600.000 vs price1 Rp3.550.000), `sf3s-x07` (17; katalog Rp8.420.000 vs price1 Rp6.240.000), `stax-minimalis-stackable-chair` (1; katalog Rp4.320.000 vs price1 Rp4.360.000), `delune-series-sw14` (1; katalog Rp3.614.000 vs price1 Rp3.164.000), `aether-series-cloud-m1` (1; katalog Rp818.000 vs price1 Rp546.240), `oz-floor-lamp-stand` (2; katalog Rp936.000 vs price1 Rp788.000), `storage-tray-each` (1; katalog Rp19.798 vs price1 Rp29.000), `drinking-glass-each` (1; katalog Rp38.400 vs price1 Rp31.900), `mieru-round-wall-mirror` (1; katalog Rp689.000 vs price1 Rp649.000), `acrylic-mirror-emerald-jade-122-x-244-cm-thickness-1-mm-akrilik-cermin` (1; katalog Rp917.700 vs price1 Rp772.800), `acrylic-mirror-blessing-gold-122-x-244-cm-thickness-1-mm-akrilik-cermin` (1; katalog Rp931.950 vs price1 Rp899.250), `acrylic-mirror-bronze-122-x-244-cm-thickness-1-mm-akrilik-cermin` (1; katalog Rp772.800 vs price1 Rp780.500), `acrylic-mirror-silver-122-x-244-cm-thickness-1-or-2-mm-akrilik-cermin` (2; katalog Rp559.512 vs price1 Rp588.960), `acrylic-mirror-black-122-x-244-cm-thickness-1-mm-akrilik-cermin` (1; katalog Rp772.800 vs price1 Rp780.500)

**Salah ketik harga katalog** — 1 produk, 1 simpul. Keputusan: Setujui koreksi harga katalog (SOMNO Ivory 90cm Rp20.240.000 → Rp2.040.000).

`somno` (1; katalog Rp20.240.000 vs price1 Rp2.040.000)

**Varian berbagi ID tanpa dasar (kemungkinan opsi)** — 3 produk, 13 simpul. Keputusan: Tetapkan varian dasar dan besaran tambahan opsi beserta buktinya.

`cameo` (1; katalog Rp5.700.000 vs price1 Rp5.280.800), `guise-ottoman` (6; katalog Rp1.666.000 vs price1 Rp1.628.400), `guise-storage-bench` (6; katalog Rp2.550.000 vs price1 Rp2.760.000)

**Selisih kecil ≤ Rp1.000** — 3 produk, 4 simpul. Keputusan: Boleh ikut price1 (pembulatan)?

`aether-series-cloud-r7` (1; katalog Rp503.000 vs price1 Rp503.280), `aether-sky-r100` (1; katalog Rp398.680 vs price1 Rp398.000), `storage-tray-each` (2; katalog Rp9.978 vs price1 Rp9.900)

**Kemungkinan beda ukuran** — 1 produk, 1 simpul. Keputusan: HALVED yang dijual ukuran berapa? (#71 HALVED 200 Rp3.575.000, #72 HALVED 240 Rp4.125.000, katalog Rp7.890.000)

`halved-dining-table` (1; katalog Rp7.890.000 vs price1 Rp3.575.000)

**Tanpa mapping** — 6 produk, 141 simpul. Keputusan: Setujui kandidat ID (CUBIX → 26–35, CAPRA DELUXE Ottoman → 22); CUBIX price1 berbeda dari harga situs.

`cubix-series-ottoman-kayu-terang` (12), `cubix-series-3-seaters-ac-al-ac-kayu-terang` (32), `cubix-series-2-seater-ac-ac-kayu-terang` (32), `cubix-series-1-seater-al-kayu-terang` (32), `cubix-series-1-seater-ac-kayu-terang` (32), `capra-deluxe-ottoman` (1)

**Tanpa harga (melalui penawaran)** — 2 produk, 2 simpul. Keputusan: Tetap "melalui penawaran" atau dijual dengan harga tetap?

`aether-k40` (1), `aether-sky` (1)

## 9. Rekomendasi tindakan per produk

| Produk | Kategori | Rekomendasi |
|---|---|---|
| `cruiseo-dining-table` | INVALID_MAPPING | Ganti higprodukID 4 → 841 (harga sama, lalu bisa ikut price1) |
| `cubixct` | INVALID_MAPPING | Owner: kenaikan 15% di HIG resmi (ikut price1) atau harga toko dipertahankan (kunci beralasan) · Ganti higprodukID 41 → 39 (harga berbeda: putuskan juga harganya) |
| `nora` | INVALID_MAPPING | Ganti higprodukID 88 → 90 (harga sama, lalu bisa ikut price1) |
| `poel-modular-cabinet` | INVALID_MAPPING | Ganti higprodukID 737 → 740 (harga sama, lalu bisa ikut price1) |
| `void-sky-vx1` | INVALID_MAPPING | Ganti higprodukID 678 → 847 (harga sama, lalu bisa ikut price1) |
| `acrylic-mirror-black-122-x-244-cm-thickness-1-mm-akrilik-cermin` | BASE_PRICE_MISMATCH | Butuh bukti harga (daftar harga resmi / keputusan owner) |
| `acrylic-mirror-blessing-gold-122-x-244-cm-thickness-1-mm-akrilik-cermin` | BASE_PRICE_MISMATCH | Butuh bukti harga (daftar harga resmi / keputusan owner) |
| `acrylic-mirror-bronze-122-x-244-cm-thickness-1-mm-akrilik-cermin` | BASE_PRICE_MISMATCH | Butuh bukti harga (daftar harga resmi / keputusan owner) |
| `acrylic-mirror-emerald-jade-122-x-244-cm-thickness-1-mm-akrilik-cermin` | BASE_PRICE_MISMATCH | Butuh bukti harga (daftar harga resmi / keputusan owner) |
| `acrylic-mirror-silver-122-x-244-cm-thickness-1-or-2-mm-akrilik-cermin` | BASE_PRICE_MISMATCH | Butuh bukti harga (daftar harga resmi / keputusan owner) (2 simpul dasar) |
| `aether-series-cloud-m1` | BASE_PRICE_MISMATCH | Butuh bukti harga (daftar harga resmi / keputusan owner) |
| `azedra` | BASE_PRICE_MISMATCH | Butuh bukti harga (daftar harga resmi / keputusan owner) |
| `delune-series-sw14` | BASE_PRICE_MISMATCH | Butuh bukti harga (daftar harga resmi / keputusan owner) |
| `drinking-glass-each` | BASE_PRICE_MISMATCH | Butuh bukti harga (daftar harga resmi / keputusan owner) |
| `eorde` | BASE_PRICE_MISMATCH | Butuh bukti harga (daftar harga resmi / keputusan owner) (23 simpul dasar) · Owner: kenaikan 15% di HIG resmi (ikut price1) atau harga toko dipertahankan (kunci beralasan) |
| `mieru-round-wall-mirror` | BASE_PRICE_MISMATCH | Butuh bukti harga (daftar harga resmi / keputusan owner) |
| `oz-floor-lamp-stand` | BASE_PRICE_MISMATCH | Butuh bukti harga (daftar harga resmi / keputusan owner) (2 simpul dasar) |
| `sf3s-074` | BASE_PRICE_MISMATCH | Butuh bukti harga (daftar harga resmi / keputusan owner) |
| `sf3s-x07` | BASE_PRICE_MISMATCH | Butuh bukti harga (daftar harga resmi / keputusan owner) |
| `somno` | BASE_PRICE_MISMATCH | Perbaiki harga katalog (perlu persetujuan) — harga situs ini tidak layak jadi cadangan |
| `stax-minimalis-stackable-chair` | BASE_PRICE_MISMATCH | Butuh bukti harga (daftar harga resmi / keputusan owner) |
| `storage-tray-each` | BASE_PRICE_MISMATCH | Konfirmasi; kemungkinan aman ikut price1 (2 simpul dasar) · Butuh bukti harga (daftar harga resmi / keputusan owner) |
| `syme` | BASE_PRICE_MISMATCH | Butuh bukti harga (daftar harga resmi / keputusan owner) (2 simpul dasar) |
| `aether-k40` | NEEDS_CONFIRMATION | Tentukan apakah dijual dengan harga tetap; bila ya, petakan ID dan tetapkan harga |
| `aether-series-cloud-r7` | NEEDS_CONFIRMATION | Konfirmasi; kemungkinan aman ikut price1 |
| `aether-sky` | NEEDS_CONFIRMATION | Tentukan apakah dijual dengan harga tetap; bila ya, petakan ID dan tetapkan harga |
| `aether-sky-r100` | NEEDS_CONFIRMATION | Konfirmasi; kemungkinan aman ikut price1 |
| `ashara` | NEEDS_CONFIRMATION | Owner: kenaikan 15% di HIG resmi (ikut price1) atau harga toko dipertahankan (kunci beralasan) |
| `ashara-54-nightstand` | NEEDS_CONFIRMATION | Owner: kenaikan 15% di HIG resmi (ikut price1) atau harga toko dipertahankan (kunci beralasan) |
| `barione-1-seater` | NEEDS_CONFIRMATION | Owner: kenaikan 15% di HIG resmi (ikut price1) atau harga toko dipertahankan (kunci beralasan) |
| `barione-3-seater` | NEEDS_CONFIRMATION | Owner: kenaikan 15% di HIG resmi (ikut price1) atau harga toko dipertahankan (kunci beralasan) |
| `cameo` | NEEDS_CONFIRMATION | Tentukan varian dasar & tambahan opsi dengan bukti · Owner: kenaikan 15% di HIG resmi (ikut price1) atau harga toko dipertahankan (kunci beralasan) (2 simpul dasar) |
| `canis` | NEEDS_CONFIRMATION | Owner: kenaikan 15% di HIG resmi (ikut price1) atau harga toko dipertahankan (kunci beralasan) (5 simpul dasar) |
| `cubix-series-meja-sudut-side` | NEEDS_CONFIRMATION | Owner: kenaikan 15% di HIG resmi (ikut price1) atau harga toko dipertahankan (kunci beralasan) (2 simpul dasar) |
| `cubix-series-throw-pillow-b` | NEEDS_CONFIRMATION | Owner: kenaikan 15% di HIG resmi (ikut price1) atau harga toko dipertahankan (kunci beralasan) (10 simpul dasar) |
| `cubix-series-throw-pillow-set` | NEEDS_CONFIRMATION | Owner: kenaikan 15% di HIG resmi (ikut price1) atau harga toko dipertahankan (kunci beralasan) (10 simpul dasar) |
| `eorde-coffee-table` | NEEDS_CONFIRMATION | Owner: kenaikan 15% di HIG resmi (ikut price1) atau harga toko dipertahankan (kunci beralasan) |
| `eorde-curio-tv-cabinet` | NEEDS_CONFIRMATION | Owner: kenaikan 15% di HIG resmi (ikut price1) atau harga toko dipertahankan (kunci beralasan) |
| `geom` | NEEDS_CONFIRMATION | Owner: kenaikan 15% di HIG resmi (ikut price1) atau harga toko dipertahankan (kunci beralasan) (3 simpul dasar) |
| `guise-ottoman` | NEEDS_CONFIRMATION | Owner: kenaikan 15% di HIG resmi (ikut price1) atau harga toko dipertahankan (kunci beralasan) (6 simpul dasar) · Tentukan varian dasar & tambahan opsi dengan bukti (6 simpul dasar) |
| `guise-storage-bench` | NEEDS_CONFIRMATION | Owner: kenaikan 15% di HIG resmi (ikut price1) atau harga toko dipertahankan (kunci beralasan) (6 simpul dasar) · Tentukan varian dasar & tambahan opsi dengan bukti (6 simpul dasar) |
| `halved-dining-table` | NEEDS_CONFIRMATION | Konfirmasi ukuran yang dijual; petakan ke ID ukuran yang benar |
| `sf3s-142` | NEEDS_CONFIRMATION | Putuskan sumber yang benar (situs atau HIG), lalu tukar kembali di sumber yang salah |
| `sf3s-174` | NEEDS_CONFIRMATION | Putuskan sumber yang benar (situs atau HIG), lalu tukar kembali di sumber yang salah |
| `somno-bed-pillow` | NEEDS_CONFIRMATION | Putuskan sumber yang benar (situs atau HIG), lalu tukar kembali di sumber yang salah (2 simpul dasar) |
| `capra-deluxe-ottoman` | MISSING_MAPPING | Verifikasi kandidat ID lalu petakan (setelah disetujui) |
| `cubix-series-1-seater-ac-kayu-terang` | MISSING_MAPPING | Verifikasi kandidat ID lalu petakan (setelah disetujui) (12 simpul dasar) |
| `cubix-series-1-seater-al-kayu-terang` | MISSING_MAPPING | Verifikasi kandidat ID lalu petakan (setelah disetujui) (12 simpul dasar) |
| `cubix-series-2-seater-ac-ac-kayu-terang` | MISSING_MAPPING | Verifikasi kandidat ID lalu petakan (setelah disetujui) (12 simpul dasar) |
| `cubix-series-3-seaters-ac-al-ac-kayu-terang` | MISSING_MAPPING | Verifikasi kandidat ID lalu petakan (setelah disetujui) (12 simpul dasar) |
| `cubix-series-ottoman-kayu-terang` | MISSING_MAPPING | Verifikasi kandidat ID lalu petakan (setelah disetujui) (12 simpul dasar) |

Produk lain (137) siap mengikuti price1 tanpa perubahan data, karena harganya sama hari ini dan rumusnya terbukti. Daftarnya ada di CSV (kategori EXACT_MATCH, ADDON_REQUIRED, DERIVED_PRICE).

## 10. Blocker sebelum sinkronisasi dapat diaktifkan

1. **Webserver.** Endpoint `/api/public/master-price` belum terpasang. Perlu review patch, perbaikan celah §1.1 (filter `hidden`, rate limit di balik proxy, kunci wajib), test di repo webserver, lalu deploy. Ini di luar repo xionco-web dan butuh persetujuan pemilik webserver.
2. **Konfigurasi.** `MASTER_PRICE_URL` dan `MASTER_PRICE_KEY` di Cloudflare (Variables/Secrets) belum diisi atau belum terverifikasi; `PUBLIC_MASTER_PRICE_KEY` di webserver.
3. **Verifikasi pesanan.** Server belum bisa menghitung harga master (Tahap F). Menyalakan `masterPrice` sekarang membuat semua pesanan baru ditolak 503. Selain itu, cache browser (10 mnt) dan cache worker (10 mnt per data center) bisa menyajikan harga yang berbeda dari server → risiko 409 `price_changed`. Perlu satu sumber harga master yang dipakai bersama oleh katalog dan verifikasi.
4. **Pengaman 50%.** Hanya ada di browser (`XPC` maxDelta). Server harus menerapkan pengaman yang sama, kalau tidak hasil hitungnya bisa berbeda dengan browser.
5. **Data.** 5 mapping salah (§4), 176 simpul NEEDS_CONFIRMATION, 459 simpul BASE_PRICE_MISMATCH, 141 simpul MISSING_MAPPING, dan 0 kunci beralasan tertulis.
6. **Mapping yang ikut tanpa dikunci.** POEL Modular Cabinet › Drawer tidak dikunci tetapi memakai ID Wardrobe (737). Bila price1 #737 berubah, harga Cabinet ikut berubah.
7. **Master hidden.** RHOMBIO HIGH (#107) `hidden=true` masih dipakai 3 simpul. Perlu diputuskan apakah master tersembunyi boleh menjadi sumber harga.
8. **Deploy gate.** `tools/build-price-index.js --check` belum menjadi gerbang build Workers Builds (rekomendasi Tahap D).
9. **Paket Cloudflare & CPU.** Belum dipastikan (Free 10 ms vs Paid). Pengukuran Tahap D: pesanan pertama sekitar 9–14 ms CPU sebelum ada harga master.

## Lampiran: metode dan data

- Data master: `SELECT no, price1, hidden, product FROM databaseallitem WHERE no IN (…289 ID…)`, read-only. Checksum dicocokkan: COUNT 289, SUM(no) 128172, SUM(CRC32(price1)) 592720230312, SUM(CRC32(product)) 628790511405, SUM(CRC32(hidden)) 215907140237. Padanan tambahan (#72, #90, #740, #841, #847, #848) dibaca dengan kueri terpisah.
- Klasifikasi memakai `shared/price-calc.js` (XPC) tanpa perubahan, bukti opsi dari `tools/price-options.js`, rumus Elite dari `tools/curate.js`, serta aturan salah ID, tertukar, dan salah ketik dari `tools/hig-classify.js`. Salah ID baru: `poel-modular-cabinet › Drawer`. Padanan baru: #90, #841, #847, #740.
- Urutan aturan simpul dasar: tanpa harga → tanpa ID → ID tidak ada atau price1 tidak sah → salah ID terverifikasi → (tidak dikunci) sama / sama + opsi terbukti / beda → (dikunci) sama → beda ukuran → tertukar → salah ketik → ×1,15 → selisih ≤ Rp1.000 → varian berbagi ID tanpa dasar → nama atau ID meragukan → belum terjelaskan.
- CSV memuat satu baris per simpul jual dengan kolom: product, name, variant, higprodukID, master_no, master_name, catalog_price, price1, priceAdd, priceLock, priceFrom, base, expected_final, if_master, diff, diff_pct, category, reason, evidence, recommendation, flags.
- Skrip rekonsiliasi dijalankan dari folder kerja sementara dan tidak ditambahkan ke repo. Bila Phase 2 disetujui, skrip ini bisa dijadikan `tools/master-price-reconcile.js`.
