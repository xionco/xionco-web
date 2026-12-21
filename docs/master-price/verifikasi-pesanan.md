# Verifikasi pesanan di server dengan Master Price (Phase 4, 18 Des 2026)

Lanjutan dari [sinkronisasi.md](sinkronisasi.md) (Phase 3) dan Tahap D (`docs/server-price/`).

**Status: kode siap dan teruji, belum aktif.** Jalur ini hanya berjalan bila `masterPrice` menyala, dan fitur itu tetap mati.
Dengan fitur mati, `/api/order` berperilaku persis seperti Tahap D (harga statis). Tidak ada perubahan enforcement: pesanan
`partial` (penawaran, Customize, ukuran) tetap diterima dan ditandai seperti sebelumnya. Tidak ada commit, push, atau deploy.

## 1. Alur

```
POST /api/order (payload c1)
  → validasi payload (400)                                                  sama dengan Tahap D
  → indeks harga data/price-index.json (basi / rusak → 503)                  sama dengan Tahap D
  → masterPrice mati  → harga statis indeks                                 sama dengan Tahap D
    masterPrice nyala → ID price1 yang dibutuhkan pesanan (XOV.pidsOf → indeks.ids)
                        ├─ tidak ada (produk statis/terkunci saja) → harga statis indeks, tanpa permintaan ke webserver
                        └─ ada → masterPricesFor(): potongan ID yang sama dengan browser, lewat worker/master-price.js
                                 (cache edge yang sama) → gagal: 503 verify_unavailable 'master_unavailable'
                                 → indeks.master(price1): produk yang memakai price1 dihitung ulang dari kerangkanya
  → XOV.check: 409 item_unavailable / 409 price_changed (+ angka server) / simpan + snapshot (sumber, price1, waktu)
```

## 2. Prinsip

| Ketentuan | Implementasi |
|---|---|
| Server menghitung ulang dari sumber tepercaya | `price1` diambil server sendiri (webserver → worker). Angka browser hanya pembanding (`expect`). |
| Browser bukan sumber kebenaran | Beda → 409 `price_changed` berisi angka server. Pesanan baru tersimpan setelah pembeli menyetujui angka itu (alur Tahap C). |
| Aturan sama dengan katalog | Satu pipeline: `XOC.prepare` → `XMP.apply` → `XPC` (base / add-on / turunan / kunci / pengaman 50%) → `XCN.normalize` → `cur` / `findSel`. Server menjalankannya pada **kerangka harga** di indeks, bukan rumus kedua. |
| Add-on & turunan dihitung ulang | Ya: Elite / Seperti foto = Final dasar + priceAdd; kit VAZRA & CUBIX dari harga sumbernya. |
| Harga terkunci | Selalu harga statis (fallback yang disetujui di Phase 2), walau `price1`-nya berubah. |
| Tidak bisa diverifikasi | `price1` gagal diambil → **503**, pesanan tidak disimpan, tanpa Lead. Server tidak memakai angka browser, dan tidak diam-diam memakai harga statis untuk produk master. Browser menampilkan pesan Tahap D: "Harga belum dapat diverifikasi saat ini. Pesanan belum dikirim — coba lagi sebentar lagi." |
| Item tanpa `price1` sah (hidden, kosong) | Harga statis simpul itu, sama dengan browser (webserver tidak mengirimnya, jadi kedua sisi melihat data yang sama). |
| Snapshot & versi | `catalog.sha256` (versi katalog), `calc.verify: 'd2'`, `calc.index: 'xpi2'`, `catalog.source: 'master'\|'static'`, `master: { at, prices }` (hanya `price1` yang dipakai pesanan), `items[].src: 'master'\|'static'\|'client'`. Ditulis sekali dan tidak berubah setelahnya (diuji). |
| Order historis | Tidak disentuh: format `data.v: 4` tetap, snapshot hanya menambah kolom. |

## 3. Indeks harga `xpi2`

`data/price-index.json` sekarang memuat bagian `m`:
- `m.all`: daftar ID `price1` katalog, **sama persis** dengan yang diminta browser (`XMP.collectIds` produk aktif).
- `m.dep[produk]`: `{ ids, sk }` untuk 145 produk yang memakai `price1`.
  - `sk` (kerangka) hanya berisi kolom yang memengaruhi harga: id, key/label, price, variant, on, auto, higprodukID, priceAdd, priceFrom, priceLock.
  - Nama, label grup, foto, deskripsi, dan `was` tidak disimpan. Nama dan label diambil dari entri statis.
  - POEL dan POEL tanpa headboard disimpan bersama karena dilebur oleh `XCN.normalize`.

Pengaman:
- `XPI.check` menolak `m` yang rusak: urutan atau ID tidak sah, produk tak dikenal, kerangka kosong, ID di luar `m.all`. Indeks yang ditolak → 503.
- `--check`, `index_stale`, dan test sha256 tetap berlaku seperti Tahap D.
- Ukuran: 108 KB → **204 KB**. Batas di test dinaikkan 200 → 256 KB.

Paritas dikunci test: untuk **semua** 1.526 pilihan, 363 kombinasi kit, dan 200 susunan CUBIX acak, hasil view master
sama dengan kalkulator penuh. Ini berlaku untuk `price1` kosong, `price1` snapshot, dan `price1` acak (termasuk yang melewati pengaman 50%).

## 4. Konsistensi browser ↔ server

- Server meminta potongan ID yang sama dengan browser (100 ID urut dari `m.all`), jadi kunci cache edge-nya sama.
  Selama TTL dan di data center yang sama, server membaca entri cache yang dibaca browser, tanpa permintaan baru ke webserver (diuji).
- Pembeli yang melihat harga lama dari cache perangkat (≤ 10 menit) setelah cache edge diperbarui akan mendapat 409 `price_changed`
  dengan angka baru, lalu menyetujuinya. Ini perilaku yang benar: angka server yang berlaku.
- Di data center berbeda, cache edge berbeda (≤ 10 menit). Akibatnya juga 409 lalu setujui, tidak pernah salah harga tersimpan.

## 5. File yang berubah

| File | Perubahan |
|---|---|
| `shared/price-index.js` | `xpi2`: `entryOf` / `kitEntry` dipisah (dipakai build & view); kerangka `m`; `check` untuk `m`; `open().ids/dep/allIds/master(prices)` |
| `shared/order-verify.js` | `d2`: `pidsOf(order)`; snapshot `catalog.source`, `master`, `items[].src` |
| `worker/master-price.js` | `masterPricesFor()`: potongan ID = browser, gagal → `{ ok: false }` |
| `worker/funnel.js` | `masterPrice` nyala → jalur master (sebelumnya 503 `masterPrice`); gagal → 503 `master_unavailable` |
| `tools/master-price-local.js` (baru), `tools/serve.js`, `tools/funnel.js` | Server lokal memakai modul worker yang sama + satu cache bersama untuk `/api/master-price` & `/api/order` |
| `data/price-index.json` | Dibangun ulang (`xpi2`) |
| `tests/order-master.test.mjs` (baru) | 14 test Phase 4 |
| `tests/order-verify.test.js`, `tests/worker-order-c1.test.mjs`, `tests/readiness-c1.test.mjs`, `tests/price-index.test.js` | Versi `d2` / `xpi2`, kolom snapshot baru, `masterPrice` tanpa URL → `master_unavailable`, batas ukuran indeks |

## 6. Hasil uji

| Uji | Hasil |
|---|---|
| `node --test tests/*.test.js tests/*.test.mjs` | **192/192 lulus** |
| `tests/order-master.test.mjs` | 14/14 |
| Uji mutasi: server mengabaikan `price1` | 3 test gagal, artinya test benar-benar mendeteksinya |

Skenario integrasi (worker + D1 SQLite + webserver tiruan + cache edge tiruan):
- **price1 = snapshot:** 200 verified, snapshot `master`.
- **price1 naik:** 409, lalu setujui, lalu 200. Base, add-on, dan Elite ikut naik; CAMEO terkunci tetap.
- **Pembeli sudah melihat harga baru:** 200.
- **Pengaman 50%:** harga statis.
- **Hidden:** harga statis.
- **Webserver 500 / kunci salah / URL kosong / tidak terjangkau:** 503, tidak tersimpan, tanpa Lead.
- **Pesanan tanpa produk master:** tetap 200 walau webserver mati.
- **Fitur mati:** perilaku Tahap D.
- **Cache:** browser dan server memakai entri cache yang sama.

## 7. CPU (Node 22, mesin lokal, indikatif; 5 proses baru per mode)

| Ukuran | `masterPrice` mati | `masterPrice` nyala |
|---|---|---|
| `/api/order` cold (indeks + sha256 + verifikasi + D1) | 15–26 ms | 20–30 ms |
| `/api/order` warm | 0,7–1,2 ms | 1,7–4,3 ms |
| `JSON.parse` indeks | `xpi1` (HEAD) 1,2–2,2 ms → `xpi2` 1,9–2,1 ms | sama |
| View master untuk 4 jenis item (produk, add-on, kit, CUBIX) | — | cold 3–6 ms, warm 0,4–1,5 ms |

Kesimpulan: jalur master menambah sekitar 1–4 ms per pesanan warm, dan cold dalam rentang derau. Risiko CPU paket Free
(10 ms) dari Tahap D (BL1) tetap berlaku dan sedikit bertambah. Angka sebenarnya harus diukur di Cloudflare
(Workers Observability › cpuTime) sebelum aktivasi (Phase 5).

## 8. Blocker sebelum aktivasi (diperbarui)

1. ~~Verifikasi pesanan belum memakai Master Price~~ → **selesai di kode (Phase 4)**, belum aktif.
2. Patch webserver direview, diterapkan, dan di-deploy ([sinkronisasi.md](sinkronisasi.md) §3).
3. `PUBLIC_MASTER_PRICE_KEY_PRODUCTION` (server), serta `MASTER_PRICE_URL` dan `MASTER_PRICE_KEY` (Cloudflare).
4. Keputusan pemilik atas kunci teknis Phase 2 ([aturan-harga.md](aturan-harga.md) §2).
5. Paket Cloudflare / CPU (BL1) dan gate deploy `--check`.
6. Phase 5: E2E browser, pengukuran di Cloudflare, uji webserver dengan MySQL sungguhan.
7. ~~Keputusan saat `price1` tidak bisa diambil~~ → **diputuskan pemilik 18 Des 2026: fail-closed (503)**. Lihat bagian berikut.

## Keputusan fail-closed (pemilik, 18 Des 2026)

Keputusan pemilik: **fail-closed dipertahankan**. Bila xionco-webserver tidak tersedia, atau endpoint Master Price tidak memberi
harga yang sah, pesanan yang **butuh** harga master ditolak sementara dengan **HTTP 503 `verify_unavailable`**
(`reason: 'master_unavailable'`).

| # | Ketentuan | Implementasi | Bukti |
|---|---|---|---|
| 1 | Tanpa fallback harga statis untuk produk master | `orderC1`: `price1` gagal diambil → 503 sebelum verifikasi. Tidak ada `next` dan tidak ada angka statis yang ditawarkan. | `order-master` "ketentuan 1, 2, 3, 6"; E2E |
| 2 | Pesanan gagal verifikasi tidak disimpan | 503 dikirim sebelum `INSERT funnel_order` | sama; E2E: D1 berisi 0 baris setelah 503 |
| 3 | Tanpa Lead bernilai belum terverifikasi | Server: CAPI Lead hanya setelah tersimpan. Browser: `XT.lead` hanya di `coSaved()` (200 / duplikat milik sendiri). | sama; E2E: `xc_Lead` 0× setelah 503, 1× setelah 200 |
| 4 | Keranjang tetap utuh | `coSend()`: pada 503 hanya `coState.failed = s`; tas dihapus hanya di `coSaved()` | E2E: `xv5_bag2` utuh setelah 503 dan 409, kosong setelah 200 |
| 5 | Pilihan `priceLock` tetap bisa dipesan tanpa webserver | **Baru:** ketergantungan diputuskan **per pilihan**, bukan per produk: `index.masterDep(kind, sel)` → `XOV.pidsOf(o, index)`. Pesanan yang semua itemnya terkunci/statis tidak meminta `price1` sama sekali. | `order-master` "masterDep" (1.526 pilihan × 8 peta harga) dan "ketentuan 5"; `funnel-local-master`; E2E: SOMNO Ivory 90 → 200 `static` |
| 6 | Keranjang campuran tidak diterima dengan harga statis | Ada satu item yang bergantung dan `price1` gagal → 503 untuk **seluruh** pesanan | `order-master` "ketentuan 1, 2, 3, 6"; E2E NORA + SOMNO Ivory 90 → 503 |
| 7 | Coba lagi dengan ID pesanan yang sama | Browser mengirim ulang objek pesanan yang sama (`coState.failed`, isi sama → ID sama). Server tidak menyimpan apa pun pada 503, jadi tidak ada duplikat. | `order-master` "ketentuan 7 & 8"; E2E: `XC-MXSO1FQUM48EVU` 503 → 409 → 200 |
| 8 | Harga berubah selama gangguan → konfirmasi dulu | Kiriman ulang dihitung dengan `price1` terbaru → 409 `price_changed` + rincian baru → pembeli menyetujui → 200 (`accepted.from`). Sebelum disetujui, tidak ada yang disimpan. | sama; E2E: NORA 957.000 → 1.100.000, total 21.947.000 → 22.090.000, SOMNO terkunci tetap |

**Cara kerja `masterDep`** (`shared/price-index.js`):
- Server membuat satu view master "penanda": setiap ID katalog diberi `price1` = 900 miliar + ID, dan pengaman 50% dimatikan
  (`maxDelta: 0`, hanya dari server lewat `XOC.prepare(..., { maxDelta })`; browser tidak pernah mengisinya).
- Simpul base, add-on, dan turunan pasti berubah. Simpul terkunci dan statis tidak berubah.
- Pilihan yang harganya sama dengan indeks statis → tidak bergantung. Bila ragu (view gagal menghitung) → dianggap bergantung (aman).
- Test membuktikan: tidak ada satu pun pilihan "bebas" yang harganya berubah di 8 peta `price1` (kosong, snapshot, 6 acak).
- Hasil saat ini: 743 pilihan bergantung, 783 bebas. 5 produk campuran: SOMNO, STAX, AETHER R7, SOMNO bantal, cermin akrilik.
- Kit VAZRA TRACK bergantung. CUBIX tidak (sumbernya statis).

Catatan snapshot: di pesanan yang memakai view master, item terkunci tetap ber-`src: 'master'` (dihitung lewat pipeline master,
harganya = katalog). Pesanan tanpa item bergantung ber-`catalog.source: 'static'` dan `master: null`.
