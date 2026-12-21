# Audit & klasifikasi: Base Price (HIG) vs Customize Price (situs)

16 Des 2026 · hanya audit dan rancangan. Tidak ada harga produksi, `data/pricing.json`, `data/features.json`, atau logika
kalkulasi situs yang diubah. `masterPrice` tetap mati. Belum ada commit.

Lampiran:
- [klasifikasi-harga.md](klasifikasi-harga.md): tabel 188 produk dan 162 selisih, dibuat ulang dengan `node tools/hig-classify.js --out docs/master-price/klasifikasi-harga.md`
- [rancangan/price-calculator.js](rancangan/price-calculator.js) dan [rancangan/dummy-pricing.json](rancangan/dummy-pricing.json): prototipe kalkulator dengan data dummy, tidak dimuat situs
- [data/](data/): snapshot `price1` dan nama produk master (read-only, 16 Des 2026) sebagai bukti audit

Catatan: repo ini tidak punya folder `src/`. Kode harga v5 ada di `v5/js/app.js`, `v5/js/custom-spec.js`, `v5/js/pay.js`,
`shared/db.js`, `shared/master-price.js`, dan `worker/`.

---

## 1. Arsitektur harga yang berjalan sekarang

Situs punya **lima mekanisme harga yang terpisah**. Hanya mekanisme pertama yang bersumber dari harga master.

| # | Mekanisme | Sumber angka | Rumus (kode) | Masuk tas & order? |
|---|---|---|---|---|
| 1 | **Harga katalog** per produk, varian, dan sub-varian | `data/products.json` (impor xionco.shop `listvariant[].price`) | `cur()`: `sub.price \|\| varian.price \|\| p.price`; `was` = harga coret, hanya tampilan (`app.js` ±190) | Ya. Tas menyimpan id, varian, sub, dan qty, lalu `line()` menghitung ulang setiap render |
| 2 | **Opsi berharga yang tertanam di varian** (Faux leather, Luar 3 Layer, Packing Kayu, Bulb included) | Data toko: varian lain dengan `higprodukID` sama tapi harga = master + tambahan | Tidak ada rumus. Tambahan sudah tertanam di harga absolut varian | Ya (melalui #1) |
| 3 | **Varian buatan situs**: Elite Color, "Seperti foto" | `tools/curate.js`: `ELITE_FB {1:100rb, 2:180rb, 3:250rb, set/big:430rb}`, `ELITE_FX {1:150rb, 2:250rb, 3:325rb}`, `ELITE_FIX {canis:340rb}` | Varian termurah + tambahan per jumlah dudukan, **dibekukan sebagai angka statis** saat curate | Ya (melalui #1) |
| 4 | **Sesuaikan ukuran & finishing** (kotak Advance, semua produk dengan model 3D, yaitu 188/188) | Harga varian dan `pricing.json › mats.metal.*` | `pcPrice()`: `round((harga × w/w0 × d/d0 × f_finish + add) / 100) × 100` (`app.js:1656`) | Ya. Disimpan sebagai `e.pc` di tas, dihitung ulang di `line()`, dikirim sebagai `adjust` di order |
| 5 | **Customize studio** (rancangan bebas) | `data/pricing.json` (`subs[…].base`, `opts`, `each`, `per10`, `mats`) | `XC.breakdown()`: base sub-kategori + ukuran + faktor dan tambahan opsi + markup, dibulatkan (`custom-spec.js:691`) | **Tidak.** Sejak C99 rancangan custom tidak dibayar di situs dan dipindah ke Profil › Rancangan untuk diminta penawaran |
| + | CUBIX (konfigurator modul) | Harga produk modul CUBIX (#1) | `cbxUnit(k) = byId[modul].price`, dijumlah per modul ditambah bantal (`app.js:2450`) | Ya |
| + | Kit rel VAZRA | Varian PW/PWS (#1) | `kitCur()`: rel ditambah n × PWS EU ditambah n × PWS USB | Ya |

**Checkout** (`coCalc`, `app.js:2799`) menghitung subtotal dari `line()`, lalu dikurangi promo (`XPAY.promo`, hanya untuk barang
tanpa harga penawaran), ditambah ongkir zona, ditambah rakit Rp250.000 (`v5/js/pay.js`).

**Order** (`POST /api/order`, `worker/funnel.js:91`) menyimpan `total` dari browser tanpa menghitung ulang. Angka yang sama juga
dikirim ke Meta CAPI sebagai nilai pembelian. Backend tidak menghitung harga sama sekali.

**Hubungan Customize studio dan HIG.** Rancangan "Custom dari <produk>" hanya mencatat `basePrice` produk di formulir penawaran.
Estimasinya tetap dari `pricing.json`, bukan dari harga produk. Jadi harga Customize **tidak berbasis Base Price**.

### Temuan penting untuk integrasi yang sudah dibuat

1. **Opsi berharga akan terhapus kalau `masterPrice` dinyalakan.** `shared/master-price.js` mengganti harga setiap node dengan `price1` ID-nya.
   Akibatnya Faux leather KYRIOS (Rp4.668.000) akan menjadi Rp3.978.000, sama dengan Fabric, dan tambahan Rp690.000 hilang.
   Yang terdampak 42 node, termasuk TESSE "Luar 3 Layer" (+Rp30.000), GLIZA "Packing Kayu" (+Rp300.000), dan AE8 "Bulb included" (+Rp30.000).
   Ini alasan lain fitur harus tetap mati sampai model data opsi diperbaiki (tahap 2 di bawah).
2. **Elite tidak ikut berubah.** Varian buatan dilewati. Kalau base berubah, Elite tetap pada base lama ditambah surcharge, jadi selisih Fabric→Elite menjadi salah.
3. **7 produk tidak pernah mendapat master price.** Semua variannya varian buatan (Seperti foto + Elite), sehingga satu-satunya harga asli ada di tingkat produk, padahal ID tingkat produk sengaja diabaikan.
   Produknya: AZEDRA, BARIONE 1 & 3 seater, SF3S 074/142/174/X07.
4. Penyesuaian ukuran (#4) mengalikan **harga varian penuh**, termasuk tambahan opsi yang tertanam. Ini perlu keputusan bisnis: faktor ukuran diterapkan ke Base saja, atau ke Base + opsi.

---

## 2. Klasifikasi 188 produk aktif

Tabel lengkap per produk ada di [klasifikasi-harga.md § 1](klasifikasi-harga.md#1-klasifikasi-produk-aktif). Urutan prioritas kategori D > C > B > A.

| Kat | Definisi (dari data, bukan asumsi) | Produk |
|---|---|---:|
| **A** | Setiap pilihan = satu node harga dengan ID master, dan semua harga = `price1`. Final = Base. | **108** |
| **B** | Ada node yang berbagi ID dengan node lain yang = master, dengan tambahan tetap yang seragam, atau harga penjumlahan opsi | **4**: TESSE, GLIZA, AETHER AE8, kit VAZRA. KYRIOS 3s/1s dan GUISE 3s/2s/1s (Faux leather) juga punya opsi, tetapi masuk C karena punya Elite |
| **C** | Ada harga buatan situs: Elite / Seperti foto (dihitung dari varian dasar + tambahan tetap `curate.js`), CUBIX, item lokal | **26** |
| **D** | Tanpa mapping, ID terbukti salah, harga tertukar, salah ketik, atau selisih belum terbukti | **50** |

Semua 188 produk juga punya mekanisme #4 (Sesuaikan ukuran). Mekanisme ini tidak dipakai untuk membedakan kategori.

Hubungan harga khusus (C) dengan master:
- **Elite Color**: varian dasar (punya ID master) ditambah surcharge tetap per jumlah dudukan. Ada hubungan dengan HIG melalui varian dasarnya, surcharge-nya aturan situs.
- **Seperti foto**: salinan harga produk (`std`). Sama dengan base.
- **CUBIX**: kelima modul sofa CUBIX di situs belum punya ID. Master punya padanan per warna kayu (ID 26–35) dan semuanya cocok dengan pola ×1,15 (lihat § 3). Kayu Terang dan Gelap sama harganya di master.
- **CAPRA Deluxe Ottoman** (item lokal): master ID 22 "CAPRA DELUXE - Ottoman" = Rp2.714.000, sama dengan harga situs.
- **Kit VAZRA**: penjumlahan varian. Tidak punya harga sendiri.

---

## 3. Klasifikasi 162 selisih harga

Tabel per baris berisi produk, varian, ID, nama master, Base HIG, harga situs, selisih, %, penyebab, Customize, rekomendasi, dan status.
Lihat [klasifikasi-harga.md § 2](klasifikasi-harga.md#2-klasifikasi-setiap-selisih-harga-162).

| Penyebab (aturan berbukti) | Baris | Status | Produk |
|---|---:|---|---|
| **Opsi berharga**: ID sama dengan node lain yang = master, tambahan seragam | 42 | DIDUKUNG DATA (opsi) | KYRIOS Faux leather +690rb · KYRIOS 1s +200rb · GUISE 3s +450rb · 2s +300rb · 1s +250rb · TESSE Luar 3 Layer +30rb · GLIZA Packing Kayu +300rb · AE8 Bulb +30rb |
| **Pola ×1,15**: `price1` = harga situs × 1,15 persis | 50 | NEEDS REVIEW | CANIS, CAMEO Black, GEOM, BARIONE 1s/3s, ASHARA & Nightstand, EORDE Coffee Table & TV Cabinet, GUISE Ottoman & Storage Bench (Fabric), CUBIX Coffee Table Terang, Meja Sudut, bantal CUBIX, 1 baris EORDE Sectional |
| **ID terbukti salah** (nama master menunjuk barang lain) | 4 | TERVERIFIKASI SALAH ID | CRUISEO → 4 (lampu AETHER CLOUD K100) · NORA chair → 88 (NORA Dining **Table**) · VOID SKY VX1 → 678 (VOID Cloud G1) · CUBIX Coffee Table Gelap → 41 (Meja Sudut Gelap; seharusnya 39) |
| **Tertukar** (silang persis) | 4 | DIDUKUNG DATA (tertukar) | SF3S 142 ↔ SF3S 174 · bantal SOMNO Standar ↔ Standar Lite |
| **Salah ketik** (satu digit berlebih) | 2 | DIDUKUNG DATA (salah ketik) | SOMNO Ivory Rp20.240.000 vs master Rp2.040.000 |
| Berbagi ID, tidak ada yang = master | 13 | NEEDS REVIEW | CAMEO Pet Friendly, GUISE Ottoman & Storage Bench Faux leather (base Fabric-nya ikut pola ×1,15) |
| Kemungkinan beda ukuran | 1 | NEEDS REVIEW | HALVED → 71 "HALVED 200" |
| Selisih ≤ Rp1.000 | 4 | NEEDS REVIEW | AETHER R7 100cm, SKY R100, Storage Tray S/M |
| **Belum terjelaskan** | 42 | NEEDS REVIEW | EORDE Sectional (23 varian, master 23–28% lebih rendah, tidak konsisten), SYME (2), AZEDRA, SF3S 074/X07, DE LUNE SW14, AETHER M1, OZ lamp (2), Storage Tray L, Drinking Glass, MIERU, Acrylic Mirror (6), STAX |
| **Total** | **162** | | |

Status tidak pernah ditentukan dari persentase saja:
- **TERVERIFIKASI** hanya untuk bukti nama master.
- **DIDUKUNG DATA** untuk pola yang terbukti persis di data: tambahan seragam pada ID yang sama, silang persis, atau digit berlebih. Aturan bisnisnya tetap perlu dikonfirmasi pemilik.
- Sisanya **NEEDS REVIEW**: 110 baris.

Pola ×1,15 terjadi persis pada 50 baris di 16 produk, termasuk semua harga CUBIX di master. Kemungkinannya, harga HIG dinaikkan 15% dan toko belum ikut, atau toko sengaja memberi potongan sekitar 13%. Mana yang benar hanya bisa dijawab pemilik.

---

## 4. Produk aktif tanpa mapping (8)

| Produk | Harga situs | Kandidat ID master (usulan dari nama, **belum diterapkan**) |
|---|---:|---|
| CUBIX OT | Rp892.500 | Terang 31 / Gelap 30: Rp1.026.375 (×1,15) |
| CUBIX 3 SEATER | Rp3.192.000 | Terang 35 / Gelap 34: Rp3.670.800 (×1,15) |
| CUBIX 2 SEATER | Rp2.194.500 | Terang 33 / Gelap 32: Rp2.523.675 (×1,15) |
| CUBIX AL | Rp997.500 | Terang 29 / Gelap 28: Rp1.147.125 (×1,15) |
| CUBIX AC | Rp1.102.500 | Terang 27 / Gelap 26: Rp1.267.875 (×1,15) |
| CAPRA DELUXE OTTOMAN | Rp2.714.000 | 22 "CAPRA DELUXE - Ottoman": Rp2.714.000 (sama) |
| AETHER K40 | penawaran | 6 "AETHER - HILL K40": Rp356.400 |
| AETHER SKY | penawaran | belum jelas (ID 2, 3, 171, 673, 676, 800 semuanya "AETHER - SKY …") |

## 5. Kemungkinan salah mapping & salah input (untuk diperbaiki di sumbernya)

| Masalah | Bukti | Diperbaiki di |
|---|---|---|
| CRUISEO → ID 4 | Master 4 = "AETHER - CLOUD K100" (Rp516.000), situs meja makan Rp19.350.000 | `databaseallitem_web` / xionco.shop |
| NORA chair → ID 88 | Master 88 = "NORA - Dining Table" | idem; cari ID NORA chair |
| VOID SKY VX1 → ID 678 | Master 678 = "VOID - Cloud G1" | idem |
| CUBIX Coffee Table Gelap → ID 41 | 41 = Meja Sudut Gelap; Coffee Table Gelap = 39 | idem |
| HALVED → ID 71 | "HALVED 200"; selisih Rp4.315.000 | konfirmasi ukuran |
| SF3S 142 ↔ 174 | Harga situs 142 = master 174 dan sebaliknya | cek sisi mana yang tertukar |
| Bantal SOMNO Standar ↔ Standar Lite | Silang persis (Rp99.000 / Rp159.000) | idem |
| SOMNO Ivory Rp20.240.000 | Master Rp2.040.000; varian warna lain = master | harga toko |
| Storage Tray L Rp19.798 < M Rp23.978 | Master L Rp29.000 | harga toko |
| CAMEO: 2 varian berbagi ID 17 | Pet Friendly Rp5.700.000, Black Rp4.592.000, master Rp5.280.800 | tentukan Pet Friendly = opsi kain |

---

## 6. Rancangan Base Price dan Customize Price

Tujuan: **Final = Base (HIG) + opsi situs**, dengan setiap komponen dapat ditelusuri.

**Model data** (usulan; belum diterapkan, butuh persetujuan karena mengubah struktur katalog):

```jsonc
// node harga di products.json: Base menunjuk HIG, harga statis = cadangan Base (bukan harga final)
{ "label": "Black", "group": "Faux leather", "higprodukID": 69, "price": 3978000,
  "opts": { "material": "fauxleather" } }        // tambahan dari aturan, bukan dari harga absolut
// aturan opsi situs: file baru (mis. data/price-options.json), terpisah dari pricing.json Customize studio
{ "groups": {
    "material": { "type": "one", "options": { "fabric": { "add": 0 }, "fauxleather": { "add": { "kyrios": 690000, "guise": 450000, "…": 0 } } } },
    "packing":  { "type": "one", "options": { "jabodetabek": { "add": 0 }, "luar3layer": { "add": 30000 }, "kayu": { "add": 300000 } } },
    "elite":    { "type": "one", "options": { "fb": { "add": { "1": 100000, "2": 180000, "3": 250000 } }, "fx": { "add": { "1": 150000, "2": 250000, "3": 325000 } } } }
} }
```

- **A**: node = `higprodukID` + cadangan. Final = Base.
- **B**: node opsi = `higprodukID` varian dasar + `opts`. Final = Base + add. Contoh: KYRIOS Faux leather = 3.978.000 + 690.000 = 4.668.000, sama dengan harga sekarang.
- **C Elite**: dibuat dari varian dasar + aturan `elite` saat render, bukan angka beku dari curate.js. Elite otomatis ikut Base.
- **C CUBIX**: modul diberi ID 26–35 (setelah dikonfirmasi), lalu konfigurator menjumlah Base modul.
- **Customize studio** (`pricing.json`) tetap seperti sekarang: estimasi untuk penawaran, tidak dibayar di situs. Jangan dicampur dengan opsi katalog.
- **Harga coret** tetap dari data situs dan hanya untuk tampilan. Aturan "was ≤ price → disembunyikan" yang ada tetap berlaku.

**Simulasi dummy** (`rancangan/dummy-pricing.json`, ID 900001 di luar rentang master):
Base Rp10.000.000 + Fabric Premium Rp500.000 + Wooden Legs Rp250.000 + Foam Upgrade Rp300.000 = **Rp11.050.000** (diuji).
Saat API gagal, cadangan Rp9.500.000 + Rp1.050.000 = Rp10.550.000. Tidak pernah 0.

## 7. Rancangan Price Calculator

Prototipe: [rancangan/price-calculator.js](rancangan/price-calculator.js). Modul UMD murni yang bisa dipakai browser maupun worker.

```
quote({ productId, variant?, sub?, options?, size?, qty }, { catalog, master, rules })
  → { ok, base:{ id, amount, source:'master'|'fallback' }, lines:[base|size|option…], unit, qty, total }
  → { ok:false, error:'unknown-product'|'unknown-variant'|'bad-option'|'bad-size'|'bad-qty'|'no-price' }
verify({ req, unit, total }, ctx) → { ok } | { ok:false, error:'mismatch', expected }
```

| Ketentuan | Cara dipenuhi | Test |
|---|---|---|
| Base selalu dari Master Price | `master[baseId]`, hanya bilangan bulat > 0 | ✔ |
| API gagal tidak membuat harga 0 | Jatuh ke cadangan node; tanpa cadangan → `no-price` (jalur penawaran) | ✔ 6 variasi gagal |
| Opsi mengikuti aturan situs, hanya pilihan valid | Grup harus diizinkan untuk produk; id harus ada; tipe `one` = 1 pilihan; opsi tak dikenal menolak seluruh quote | ✔ |
| Tanpa opsi = Base | | ✔ |
| Harga coret tidak dicampur | `was` tidak dibaca | ✔ |
| Tidak ada double counting | Base dari node dasar (bukan harga yang sudah termasuk opsi); opsi duplikat dihitung sekali; ukuran mengalikan Base saja | ✔ |
| Backend bisa memvalidasi | `verify()` menghitung ulang dari `req`, lalu menolak `mismatch` | ✔ |

Test: `tests/price-calculator-design.test.js`, 11 test, juga memastikan dummy tidak ada di file produksi. Semua suite: **39/39 lulus**.

## 8. Rekomendasi implementasi bertahap

Setiap tahap butuh persetujuan. `masterPrice` tetap mati sampai tahap 4.

| Tahap | Isi | Mengubah harga tampil? |
|---|---|---|
| **0. Keputusan pemilik** | Pola ×1,15 dan EORDE/SYME (mana yang benar); aturan ukuran × Base atau × (Base + opsi); daftar opsi resmi | Tidak |
| **1. Bersihkan sumber** | Perbaiki 4 ID salah, 2 pasangan tertukar, salah ketik SOMNO, dan Storage Tray di `databaseallitem_web`/HIG; petakan 6 kandidat (CUBIX, CAPRA Ottoman) setelah dikonfirmasi | Tidak (situs masih statis) |
| **2. Model opsi** | Tambah `opts` pada node opsi (42 node), buat file aturan opsi, dan Elite dari aturan. Kalkulator jadi `shared/`. Perbaiki `master-price.js`: node opsi memakai Base + add, produk tanpa varian asli memakai ID tingkat produk. Diuji dengan **harga hasil sama persis seperti sekarang** (regresi 0 beda) | Tidak |
| **3. Backend** | `/api/order` menghitung ulang dengan kalkulator yang sama: harga master dari worker cache dan aturan dari file. Total tidak cocok → ditolak/ditandai. Nilai CAPI memakai total server | Tidak |
| **4. Nyalakan bertahap** | Isi variabel worker; `masterPrice` aktif untuk kategori A yang sudah = master (0 perubahan), lalu B, lalu C; D setelah tahap 1 beres | Ya, per kelompok yang disetujui |
| **5. Fallback sejalan** | Sinkron `products.json` ← master saat publish agar harga tidak berubah ketika API gagal | Tidak (menyamakan) |

## 9. Risiko terhadap tas, checkout, dan order

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Tas tidak menyimpan harga dan menghitung ulang dari katalog | Saat API berganti antara gagal dan berhasil, harga di tas berubah antar kunjungan (diuji: SYME Prestige 7.865.000 ↔ 10.867.500) | Tahap 5 (fallback = master); opsional: simpan harga + ID versi di tas dan beri tahu pembeli bila berubah |
| Opsi tertanam ditimpa master (temuan § 1.1) | Faux leather dan opsi lain kehilangan tambahan, dijual di bawah harga | Tahap 2 sebelum fitur menyala |
| Elite beku | Selisih Fabric→Elite salah begitu Base berubah | Tahap 2 |
| `/api/order` percaya total browser | Total bisa diubah pembeli; nilai CAPI salah | Tahap 3 |
| Promo dihitung di browser (`XPAY.promo`) | Sama: belum divalidasi server | Ikut tahap 3 |
| Sesuaikan ukuran × harga varian penuh | Kalau opsi dipisah, hasil bisa berubah dibanding sekarang | Keputusan tahap 0; kalkulator mendukung keduanya |
| Pesanan lama tersimpan dengan harga lama | Tidak ada; order menyimpan snapshot `items[].price` dan `total` | — |
| Customize studio | Tidak terdampak: memakai `pricing.json` dan tidak dibayar di situs | Jangan dicampur dengan aturan opsi katalog |
