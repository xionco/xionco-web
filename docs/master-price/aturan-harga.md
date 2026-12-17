# Aturan harga katalog & alasan kunci (Phase 2 terbatas, 17 Des 2026)

Lanjutan dari [reconciliation-report.md](reconciliation-report.md) (Phase 1). Cakupan yang disetujui:
aturan harga eksplisit, 4 perbaikan mapping yang harganya sama, dan alasan tertulis untuk setiap kunci.
**Tidak ada harga yang berubah.** `masterPrice` tetap mati, dan `pricing.json`, `features.json`, `wrangler.jsonc`,
Customize Studio, worker, serta harga coret (`was`) tidak disentuh.

## 1. Aturan harga per simpul — `XPC.ruleOf(p, node)` (`shared/price-calc.js`)

Setiap simpul harga punya tepat satu aturan. `compute()` dan `uses()` sekarang memakai fungsi yang sama, sehingga
tidak ada jalur lain yang bisa membawa harga master ke situs.

| Aturan | Syarat | Harga akhir | Kategori Phase 1 |
|---|---|---|---|
| `base` | `higprodukID`, tanpa `priceAdd` | `price1` | EXACT_MATCH |
| `addon` | `higprodukID` + `priceAdd` > 0 | `price1` + Σ `priceAdd` | ADDON_REQUIRED |
| `derived` | `priceFrom` | Final(simpul dasar) + Σ `priceAdd` | DERIVED_PRICE |
| `locked` | `priceLock: true` + `priceLockReason` | `price` statis | lihat §2 |
| `static` | tanpa ID / varian buatan tanpa rumus / kartu listing produk bervarian | `price` statis | — |
| `none` | tanpa harga (melalui penawaran) | — | — |

Pengaman yang tetap berlaku: `price1` kosong atau tidak sah, referensi rusak, komponen tidak sah, hasil ≤ 0, atau
selisih > 50% → `price` statis. Cadangan tidak pernah ditambah `priceAdd` lagi, jadi tidak ada double counting.

## 2. Alasan kunci — `priceLockReason` (wajib bila `priceLock`)

`XPC.check()` menolak kunci tanpa alasan, alasan yang tidak dikenal, dan alasan tanpa kunci. Kodenya ada di
`XPC.LOCK_REASONS`.

| Kode | Arti | Kategori Phase 1 | Simpul | Produk |
|---|---|---|---:|---:|
| `approved` | dikunci atas keputusan bisnis tercatat | LOCKED_PRICE | 0 | 0 |
| `missing_mapping` | tanpa `higprodukID` | MISSING_MAPPING | 71 | 6 |
| `invalid_mapping` | ID menunjuk master item yang salah | INVALID_MAPPING | 1 | 1 (CUBIX Coffee Table › Gelap) |
| `invalid_master` | `price1` kosong / tidak sah | INVALID_MAPPING | 0 | 0 |
| `pattern_x115` | `price1` = harga situs × 1,15 | NEEDS_CONFIRMATION | 50 | 16 |
| `swapped` | harga tertukar | NEEDS_CONFIRMATION | 4 | 3 |
| `typo` | salah ketik harga katalog | NEEDS_CONFIRMATION | 2 | 1 (SOMNO) |
| `rounding` | selisih kecil ≤ Rp1.000 | NEEDS_CONFIRMATION | 4 | 3 |
| `size_doubt` | kemungkinan ID ukuran lain | NEEDS_CONFIRMATION | 1 | 1 (HALVED) |
| `shared_id` | beberapa varian berbagi ID tanpa varian dasar = `price1` | NEEDS_CONFIRMATION | 15 | 4 |
| `unexplained` | selisih belum terjelaskan | BASE_PRICE_MISMATCH | 42 | 17 |
| `unapproved_option` | tambahan opsi belum terbukti | NEEDS_CONFIRMATION | 0 | 0 |
| `derived_rule` | rumus turunan tidak cocok dengan `tools/curate.js` | — | 0 | 0 |
| `base_locked` | turunan dari simpul dasar yang terkunci | ikut dasarnya | 714 | 19 |
| **Total** | | | **904** | |

Jumlah di atas dihitung dari `data/products.json` (`catalog.js` hanya berisi varian asli: 190 kunci).

`approved` sengaja masih kosong. Kode ini hanya diisi lewat `APPROVED_LOCKS` di `tools/hig-price-fields.js`
setelah ada keputusan pemilik tertulis. Kunci lain adalah kunci teknis yang menunggu perbaikan atau keputusan;
daftarnya ada di §8 laporan Phase 1.

## 3. Perbaikan mapping (4, harga sama)

Koreksi dicatat di `tools/hig-ids.js` → `ID_FIXES`, sehingga tidak hilang saat `tools/hig-map.js` dijalankan ulang.
Koreksi hanya dipakai bila sumber toko (`databaseallitem_web`) **masih** memberi ID yang salah. Begitu sumber
diperbaiki di webserver, ID dari sumber dipakai apa adanya.

| Produk | Simpul | ID lama → baru | Bukti | Harga |
|---|---|---|---|---|
| NORA Dining chair | produk | 88 → **90** | #88 "NORA - Dining Table" · #90 "NORA Dining Chair" | Rp957.000 (sama) |
| CRUISEO | produk | 4 → **841** | #4 "AETHER - CLOUD K100" (lampu) · #841 "CRUISEO" | Rp19.350.000 (sama) |
| VOID SKY VX1 | produk | 678 → **847** | #678 "VOID - Cloud G1" · #847 "SKY VX1" | Rp819.000 (sama) |
| POEL Modular Cabinet | Drawer | 737 → **740** | #737 "POEL - Modular Wardrobe (Drawer)" · #740 "POEL - Modular Cabinet (Drawer)" | Rp3.200.000 (sama) |

Akibatnya NORA, CRUISEO, dan VOID SKY VX1 tidak lagi terkunci (aturan `base`). POEL Cabinet › Drawer sebelumnya tidak
terkunci dan mengikuti `price1` Wardrobe. Sekarang ia mengikuti `price1` Cabinet-nya sendiri.

**Tidak dikoreksi:** CUBIX Coffee Table › Gelap (#41 → kandidat #39). `price1` kandidat (Rp1.288.000) ≠ katalog
(Rp1.120.000), jadi simpul ini tetap `invalid_mapping` sampai ada keputusan.

Sumber toko di xionco-webserver masih memuat ID lama. Perbaikan permanen di sana memerlukan persetujuan terpisah.

## 4. Hasil sebelum / sesudah (simpul jual produk aktif, `price1` 17 Des)

| Kategori | Phase 1 | Sesudah Phase 2 |
|---|---:|---:|
| EXACT_MATCH | 258 | **262** |
| ADDON_REQUIRED | 42 | 42 |
| DERIVED_PRICE | 443 | 443 |
| LOCKED_PRICE | 0 | 0 |
| MISSING_MAPPING | 141 | 141 |
| NEEDS_CONFIRMATION | 176 | 176 |
| BASE_PRICE_MISMATCH | 459 | 459 |
| INVALID_MAPPING | 5 | **1** |
| **Siap mengikuti master** | 743 | **747** |

Harga yang akan berubah bila `masterPrice` dinyalakan hari ini: **0**, baik dengan maupun tanpa pengaman 50%.

## 5. Yang berubah di repo

| File | Perubahan |
|---|---|
| `shared/price-calc.js` | `ruleOf`, `LOCK_REASONS`, validasi `priceLockReason` di `check()`; `uses`/`compute` memakai `ruleOf` |
| `tools/hig-ids.js` | `ID_FIXES` + `fixId` dipakai `annotate` |
| `tools/hig-classify.js` | aturan ID salah hanya berlaku untuk ID salah itu; kode alasan per klasifikasi; snapshot bawaan 17 Des |
| `tools/hig-components.js`, `tools/hig-price-fields.js` | menulis `priceLockReason`; `APPROVED_LOCKS` (kosong); snapshot bawaan 17 Des |
| `data/products.json`, `v5/js/catalog.js` | 4 ID, 3 kunci dilepas, 904 / 190 `priceLockReason` — `price` & `was` identik |
| `data/price-index.json` | dibangun ulang: hanya `src` (sha256) yang berubah, isi harga identik |
| `docs/master-price/data/master-price1-2026-12-17.json`, `master-names-2026-12-17.json` | snapshot read-only (295 ID); 282 ID yang sama dengan 16 Des tidak berubah harga |
| `tests/price-rules.test.js` (baru) + 4 test lain dialihkan ke snapshot 17 Des | 177/177 lulus |

## 6. Menjalankan ulang (urutan)

```
node tools/hig-map.js            # higprodukID dari sumber toko + ID_FIXES
node tools/hig-price-fields.js   # uji kering; --write bila lulus (gagal bila ada harga berubah)
node tools/build-price-index.js  # indeks harga server
node --test tests/*.test.js tests/*.test.mjs
```

## 7. Belum dilakukan (di luar cakupan Phase 2 terbatas)

- Keputusan pemilik untuk kunci teknis (§2), termasuk SOMNO Ivory 90cm (Rp20.240.000 vs `price1` Rp2.040.000).
- Endpoint `GET /api/public/master-price` di xionco-webserver, `MASTER_PRICE_URL`, dan verifikasi harga master di
  server (Tahap F).
- Mengaktifkan `masterPrice`.
