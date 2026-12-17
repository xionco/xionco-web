# Laporan perubahan sebelum implementasi: Base Price HIG + komponen Customize situs

16 Des 2026 · Dokumen ini hanya **audit dan rencana**. Belum ada perubahan pada katalog, harga, kalkulasi, `data/pricing.json`,
`data/features.json`, harga coret, Customize Studio, atau backend. `masterPrice` tetap mati. Belum ada commit.

Kebijakan yang dipakai (keputusan pemilik): Base = `databaseallitem.price1` lewat `higprodukID`. Tambahan Customize dikelola situs.
Final = Base + tambahan valid, **dan harus sama persis dengan harga sekarang**. Harga yang belum diketahui komponennya tetap NEEDS REVIEW dan tidak diubah.

Lampiran yang bisa dibuat ulang:
- [komponen-harga.md](komponen-harga.md): usulan komponen untuk setiap simpul. Buat ulang dengan `node tools/hig-components.js --out docs/master-price/komponen-harga.md --json docs/master-price/data/komponen-usulan.json`.
- [data/komponen-usulan.json](data/komponen-usulan.json): data mesin untuk 1.604 simpul.
- `tests/hig-components.test.js`: penjaga regresi bahwa harga pelanggan tidak berubah.

---

## 1. Audit ulang seluruh harga hardcoded

| Lokasi | Isi | Asal angka | Termasuk pemisahan? |
|---|---|---|---|
| `data/products.json` / `v5/js/catalog.js`: 532 simpul asli | `price` produk/varian/sub | **Salinan harga xionco.shop** (`databaseallitem_web.listvariant[].price`): 459/460 simpul yang punya sumber toko sama persis. Pengecualian: CAPRA Deluxe Ottoman (dari varian halaman CAPRA, = master ID 22) dan 70 simpul CUBIX kayu Terang/Gelap (dirakit `curate.js` dari 2 halaman toko) | Ya |
| `tools/curate.js`: 1.072 simpul buatan | Elite Color (`ELITE_FB` 100/180/250/430 rb, `ELITE_FX` 150/250/325/430 rb, `ELITE_FIX` CANIS 340 rb, EORDE futon 0) dan "Seperti foto" (= harga dasar) | Aturan situs (katalog Tokopedia, Okt 2026). Dibekukan sebagai angka saat curate | Ya, sebagai komponen turunan |
| `data/products.json` `was` | Harga coret | xionco.shop `price_coret` (+ tambahan Elite yang sama) | **Tidak** (aturan 7) |
| `v5/js/app.js` `pcPrice` | Sesuaikan ukuran: harga final varian × rasio lebar × rasio dalam × faktor finishing + tambahan | Faktor dari `pricing.json › mats.metal.*` | Tidak diubah. Bekerja di atas Final, jadi otomatis sama selama Final sama |
| `v5/js/app.js` `kitCur`, `cbxUnit` | Kit VAZRA (penjumlahan varian), CUBIX (penjumlahan harga modul) | Harga katalog | Tidak diubah. Mengikuti Final |
| `data/pricing.json` + `v5/js/custom-spec.js` | Customize Studio | Isian tim /pricesubmit | **Tidak** (aturan 7). Tidak dibayar di situs, hanya untuk penawaran |
| `v5/js/pay.js` | Promo (XIONCO10 10% maks Rp1,5 jt; WELCOME500), ongkir 6 zona (Rp350rb–1,5 jt), rakit Rp250rb | Konstanta situs | Bukan harga produk. Perlu divalidasi backend (tahap 7) |
| `shared/master-price.js` (integrasi sebelumnya) | Menimpa `price` simpul dengan price1 | — | **Harus diubah** (lihat § 4): sekarang menghapus tambahan opsi |

Kesimpulan audit:
- Situs hampir tidak punya harga yang diketik sendiri. Selisih dengan HIG berasal dari **data toko** (xionco.shop vs HIG) dan dari **aturan Elite** di curate.js.
- Tambahan Customize yang tertanam di harga varian hanya ditemukan pada 42 simpul opsi, dengan bukti di data. Yang lain belum ada buktinya.

## 2. Hasil pemisahan per simpul (usulan)

| Sumber harga sesudah pemisahan | Asli | Buatan | Final |
|---|---:|---:|---|
| `base`: Base = price1 | 297 | — | = Base |
| `option`: Base = price1 + tambahan opsi terbukti | 42 | — | Base + opsi |
| `derived`: Seperti foto / Elite dari simpul dasar yang tidak terkunci | — | 443 | Final dasar + tambahan curate.js |
| `locked`: statis, master tidak dipakai | 191 | 629 | = harga sekarang |
| `none`: melalui penawaran | 2 | — | — |
| **Total** | **532** | **1.072** | |

**Validasi sebelum/sesudah:** 1.604 simpul disimulasikan dengan price1 snapshot dan dengan API gagal. **Tidak ada harga yang berubah (0).**
Lihat `tests/hig-components.test.js`.

### Komponen opsi (dipisah dari harga varian)

| Produk | Opsi | ID dasar | Base (price1) | Tambahan situs | Final = sekarang | Simpul |
|---|---|---:|---:|---:|---:|---:|
| KYRIOS 3s | Faux leather | 69 | Rp3.978.000 | Rp690.000 | Rp4.668.000 | 6 |
| KYRIOS 1s | Faux leather | 68 | Rp2.749.500 | Rp200.000 | Rp2.949.500 | 6 |
| GUISE Signature 3s | Faux leather | 67 | Rp4.068.000 | Rp450.000 | Rp4.518.000 | 6 |
| GUISE 2s | Faux leather | 66 | Rp2.950.000 | Rp300.000 | Rp3.250.000 | 6 |
| GUISE 1s | Faux leather | 65 | Rp2.714.000 | Rp250.000 | Rp2.964.000 | 6 |
| TESSE | Luar 3 Layer (packing luar Jabodetabek) | 133 | Rp520.650 | Rp30.000 | Rp550.650 | 10 |
| GLIZA | Packing Kayu | 62 | Rp2.976.750 | Rp300.000 | Rp3.276.750 | 1 |
| AETHER CLOUD AE8 | Bulb included | 797 | Rp342.347 | Rp30.000 | Rp372.347 | 1 |

Syarat bukti untuk setiap baris:
- Ada varian lain dengan ID yang sama yang harganya **= price1**. Contoh: KYRIOS Fabric = Rp3.978.000.
- Tambahannya seragam di semua simpul opsi produk itu.
- Pola ×1,15 **tidak pernah** dianggap opsi (diuji).

### Varian buatan
- 443 simpul turunan.
- Tambahan yang ditemukan di data cocok persis dengan konstanta curate.js: Seperti foto +0 (133), Elite +100rb (40), +150rb (20), +180rb (60), +250rb (150), +325rb (20), +430rb (10), +0 EORDE futon (10).
- Elite Faux leather KYRIOS/GUISE turun dari simpul opsi, sehingga Final = price1 + tambahan Faux leather + tambahan Elite.

### Harga terkunci (tidak diubah, master tidak dipakai)
| Alasan | Simpul asli | Turunannya |
|---|---:|---|
| NEEDS REVIEW: pola ×1,15 (50), EORDE Sectional, SYME, AZEDRA, SF3S 074/X07, Acrylic Mirror, OZ, HALVED, dan lainnya | 110 | Elite/Seperti foto EORDE (408), CANIS, CAMEO, AZEDRA, BARIONE, SF3S |
| ID terbukti salah (CRUISEO, NORA, VOID SKY VX1, CUBIX Coffee Table Gelap) | 4 | |
| Tertukar / salah ketik (SF3S 142↔174, bantal SOMNO, SOMNO Ivory) | 6 | |
| Tanpa `higprodukID` (5 modul CUBIX × 14 simpul, CAPRA Deluxe Ottoman) | 71 | Elite CUBIX (80) |

Simpul terkunci baru boleh dibuka setelah sumbernya diperbaiki atau dikonfirmasi. Setelah itu tool dijalankan ulang, dan simpul hanya pindah ke `base`/`option` bila harganya tetap sama persis.

## 3. Struktur data yang diusulkan

Usulan saya: field tambahan di simpul katalog. Harga sekarang **tidak dihapus**: `price` tetap ada sebagai cadangan Final saat API gagal.

```jsonc
// simpul opsi (42)
{ "label": "Black", "group": "Faux leather", "higprodukID": 69, "price": 4668000,
  "priceAdd": [{ "k": "material.fauxleather", "add": 690000 }] }
// simpul terkunci (191 asli)
{ "label": "5 Seater Tanpa Mesin", "higprodukID": 707, "price": 24800000, "priceLock": "needs-review" }
// simpul buatan (dibuat curate.js; 443 turunan)
{ "key": "Elite-EC01", "auto": "elite", "price": 4228000, "priceFrom": "Black", "priceAdd": [{ "k": "elite.fb.3", "add": 250000 }] }
```

- **Kenapa di simpul**, bukan file terpisah: komponen ikut berpindah bila varian diurutkan atau diedit di Developer Settings, dan tidak ada kunci indeks yang bisa rapuh.
- Aturan untuk Developer Settings: mengedit `price` simpul opsi/turunan hanya mengubah cadangan. Saat master aktif, Final = Base + `priceAdd`. Ini perlu ditampilkan di UI editor (tahap 6).
- `was` tidak disentuh.

## 4. Perubahan yang diperlukan per tahap (semuanya belum dikerjakan)

| Tahap kebijakan | File | Perubahan | Validasi |
|---|---|---|---|
| 2–3. Pisahkan & petakan komponen | `tools/hig-components.js` (ada), alat baru `tools/hig-apply-components.js`, `tools/curate.js`, `data/products.json`, `v5/js/catalog.js` | Tulis `priceAdd`/`priceLock` ke 233 simpul asli. curate.js menulis `priceFrom` + `priceAdd` saat membuat Elite/Seperti foto. **`price` tidak berubah** | Tes regresi: semua `price` identik dengan HEAD (diff JSON hanya field baru) |
| 4–5. Validasi sebelum/sesudah | `tests/hig-components.test.js` (ada) + tes baru terhadap katalog yang sudah diberi field | Simulasi master snapshot, master gagal, dan master berubah ±10% (hanya simpul `base`/`option`/`derived` yang bergerak; `locked` tetap) | 0 beda pada snapshot |
| 6. Integrasi Price Calculator | `shared/price-calc.js` (dari `docs/master-price/rancangan/price-calculator.js`), `shared/master-price.js`, `shared/db.js`, `v5/index.html` | `apply()` diganti kalkulator: `locked` dilewati, `option` = price1 + add, turunan dihitung setelah dasarnya, produk yang semua variannya buatan memakai ID tingkat produk. `activeProducts()` tetap menulis Final ke `price`, jadi `cur()`, `line()`, tas, checkout, `pcPrice`, kit, dan CUBIX tidak perlu diubah | Tes unit kalkulator + browser: listing = detail = tas = checkout |
| 7. Backend | `worker/funnel.js` (`/api/order`), modul worker baru yang memakai `shared/price-calc.js` | Hitung ulang setiap baris (id, v, s, q, `pc`, `kit`) dari katalog + price1 (cache worker) + aturan; validasi promo, ongkir, dan rakit dari konstanta yang sama; total server dipakai untuk D1 dan CAPI. Baris Customize Studio tetap jalur penawaran | Tes worker: total dimanipulasi → ditolak/ditandai; master gagal → cadangan |
| 8. Aktivasi bertahap | Variabel Cloudflare `MASTER_PRICE_URL`/`KEY`, patch webserver, `data/features.json` | Urutan: `base` → `option` → `derived`. `locked` tidak pernah ikut sampai dibuka per kasus | Per langkah: laporan `hig-price-report --live` dan cek tas/checkout |

## 5. Risiko yang tetap ada

- **Harga bergerak setelah aktif.** Begitu master aktif, perubahan price1 di HIG langsung mengubah harga situs (itu tujuannya). Tas pembeli ikut berubah karena tas tidak menyimpan harga. Disarankan: catat versi/harga saat checkout dan beri tahu pembeli bila berubah.
- **Cadangan vs master.** Selama `price` (cadangan) = Final sekarang, API gagal tidak mengubah apa pun. Setelah price1 berubah, cadangan tertinggal sampai disinkronkan (tahap 5 laporan sebelumnya).
- **Sesuaikan ukuran** tetap mengalikan Final penuh (Base + opsi). Ini perilaku sekarang dan tidak diubah. Kalau ingin hanya Base yang dikalikan, itu perubahan harga dan butuh keputusan terpisah.
- **Harga coret** Elite = `was` dasar + tambahan, statis. Tidak disentuh (aturan 7). Bila Base naik melewati `was`, aturan yang ada (`was ≤ price` → disembunyikan) mencegah harga coret yang keliru.

## 6. Keputusan yang dibutuhkan sebelum implementasi
1. Setujui struktur field di simpul (§ 3) atau pilih file komponen terpisah.
2. Backend saat total tidak cocok: **tolak** pesanan, atau **terima + tandai** untuk dicek tim (lebih aman untuk alur WhatsApp sekarang).
3. Konfirmasi 8 opsi di § 2 sebagai aturan resmi situs, termasuk nama grup: Faux leather, packing luar Jabodetabek, Packing Kayu, Bulb.
4. Mulai tahap 2–6. Semuanya tanpa perubahan harga dan tanpa mengaktifkan fitur.
