# Laporan akhir — Master Price Reconciliation & Automatic Price Synchronization (18 Des 2026)

Phase 1–5 selesai. Phase 6 (aktivasi terkendali) **belum dimulai** dan butuh persetujuan eksplisit.

Status saat ini:
- `masterPrice` **mati**, dan `data/features.json` tidak diubah.
- Harga produksi tidak diubah, dan database produksi hanya dibaca (read-only).
- Repo xionco-webserver tidak diubah.
- Tidak ada commit, push, deploy, atau merge oleh Claude. Phase 2 di-commit sendiri oleh pengguna: `011a9f62`.

## Rekomendasi

**READY FOR REVIEW** untuk kode dan dokumen Phase 2–5.
**Aktivasi (Phase 6): BLOCKED** sampai blocker di bawah selesai.

## 1. Daftar deliverable

| Deliverable | Dokumen |
|---|---|
| Laporan rekonsiliasi | [reconciliation-report.md](reconciliation-report.md) + [.csv](reconciliation-report.csv) (1.524 simpul / 188 produk aktif; snapshot 17 Des) |
| Mapping & formula | [aturan-harga.md](aturan-harga.md) (aturan base / add-on / turunan / kunci + kode alasan), [komponen-harga.md](komponen-harga.md), [klasifikasi-harga.md](klasifikasi-harga.md), [penentuan-harga.html](penentuan-harga.html) |
| Arsitektur sinkronisasi | [sinkronisasi.md](sinkronisasi.md) (alur, propagasi ±20 menit berbasis TTL, bukan real-time) |
| Verifikasi pesanan di server | [verifikasi-pesanan.md](verifikasi-pesanan.md) |
| Laporan test, E2E, performa | [pengujian.md](pengujian.md) |
| Patch webserver (belum diterapkan) | [webserver/](webserver/) + [README](README.md) |

Ringkasan rekonsiliasi setelah Phase 2:

| Kategori | Jumlah |
|---|---:|
| EXACT | 262 |
| ADDON | 42 |
| DERIVED | 443 |
| NEEDS | 176 |
| BASE_MISMATCH | 459 |
| INVALID | 1 |
| MISSING | 141 |
| **Siap ikut master** | **747** |

Sisanya terkunci di harga statis dengan `priceLockReason`, sampai pemilik memutuskan.

## 2. File yang berubah

**Phase 2 — sudah di-commit pengguna (`011a9f62`):**
- `shared/price-calc.js`
- `tools/hig-{ids,classify,components,price-fields}.js`
- `data/products.json` dan `v5/js/catalog.js`: 4 ID diperbaiki, 3 kunci dilepas, `priceLockReason` ditambahkan. Harga dan `was` **tidak** berubah.
- `data/price-index.json`
- Dokumen rekonsiliasi dan aturan
- Snapshot 17 Des
- `tests/price-rules.test.js` + 4 test lain

**Phase 3–5 — belum di-commit:**

| File | Phase | Isi |
|---|---|---|
| `worker/master-price.js` | 3, 4, 5 | Kunci wajib, tolak `no` ganda, `no-store`, `masterPricesFor()`, **`redirect: 'manual'`** (perbaikan bug runtime Cloudflare) |
| `worker/funnel.js` | 4 | `masterPrice` nyala → harga master dihitung server; gagal → 503 `master_unavailable` |
| `shared/price-index.js` | 4, FC | Indeks `xpi2`: kerangka harga + view `master(price1)` + `masterDep()` per pilihan |
| `shared/order-verify.js` | 4, FC | Verifier `d2`: `pidsOf(o, index)` hanya item yang bergantung pada price1, snapshot sumber harga, price1, dan `src` per item |
| `shared/order-calc.js` | FC | `prepare(list, { prices, maxDelta })`: `maxDelta` hanya dipakai server (uji ketergantungan). Browser tidak berubah. |
| `tools/serve.js`, `tools/funnel.js`, `tools/master-price-local.js` (baru) | 3, 4, 5 | Server lokal = perilaku worker. `XIONCO_FEATURES_FILE` untuk test. |
| `data/price-index.json` | 4 | Dibangun ulang (`xpi2`, 204 KB) |
| `docs/master-price/webserver/**` | 3 | Patch endpoint publik (router, service, test, `.env.example`, `routers-index`), integrasi lintas repo |
| `docs/master-price/{sinkronisasi,verifikasi-pesanan,pengujian,laporan-akhir}.md`, `README.md`, `e2e/` | 3–5 | Dokumentasi dan harness E2E |
| `tests/order-master.test.mjs`, `tests/funnel-local-master.test.js` (baru) | 4, 5, FC | 25 test Phase 4–5 + keputusan fail-closed |
| `tests/{worker-master-price,worker-order-c1,order-verify,readiness-c1,price-index}.test.*` | 3–5 | Disesuaikan dengan `d2`/`xpi2` dan perilaku baru |

Tidak berubah:
- `data/products.json` (setelah Phase 2), `pricing.json`, `features.json`
- `wrangler.jsonc`, `v5/`, Customize Studio, alur pembayaran, Meta/CAPI
- Repo xionco-webserver

## 3. Hasil uji (rinci di [pengujian.md](pengujian.md))

- **Test otomatis:**
  - xionco-web 204/204 (199 + 5 test keputusan fail-closed);
  - endpoint webserver 13/13;
  - integrasi lintas repo lulus;
  - `--check` indeks cocok.
- **E2E di workerd + halaman v5 asli:** semua skenario sesuai harapan:
  - harga master tampil;
  - pesanan `verified` bersumber master;
  - perubahan harga → 409 → setujui → 200;
  - webserver mati → 503 dengan pesan jelas, produk statis tetap bisa dipesan;
  - keputusan fail-closed: keranjang campuran → 503 (tas utuh, tanpa Lead, D1 kosong) → pulih → ID sama 409 → setujui → 200; pilihan terkunci (SOMNO Ivory 90) saja → 200 `static` tanpa webserver;
  - pulih → 409 → 200.
- **Performa (lokal, batas atas):**
  - +2 ms per pesanan warm;
  - lonjakan 300 permintaan → 9 kueri ke webserver;
  - webserver > 4 detik → 503 setelah 4,3 detik.
- **Bug ditemukan dan diperbaiki:** `redirect: 'error'` tidak didukung Workers tanpa compatibility flag. Tanpa E2E di workerd, harga master tidak akan pernah aktif di produksi.

## 4. Blocker sebelum aktivasi (Phase 6)

1. **Patch webserver** — Phase 6A ([phase-6a-webserver.md](phase-6a-webserver.md)): diimplementasikan dan diuji di salinan terisolasi
   (unit 19/19, MySQL sungguhan 8/8, E2E worker ↔ endpoint asli ↔ MySQL dengan data production). Patch gabungan:
   `webserver/master-price-endpoint.patch`. Sisa:
   - di-commit pengguna di xionco-webserver `development` sebagai `03d7ebaf` (21 Des 2026; 6 file, tanpa kunci); review AI di
     repo asli: sesuai kriteria (phase-6a-webserver.md §10); belum di-push;
   - kunci LOCAL dipasang di `.env` laptop; gladi lokal 21 Des: webserver `app.js` (kunci dari `.env`) ↔ situs dengan
     `masterPrice` nyala → halaman `source network`, 209 ID; pesanan uji `XC-MXWWYCJOYAZNC4` diverifikasi `source: master`;
   - uji di MySQL 8.4 (lokal memakai MariaDB 10.4);
   - deploy endpoint `/api/public/master-price`.
2. **Secret dan alamat:**
   - `PUBLIC_MASTER_PRICE_KEY_PRODUCTION` di server;
   - `MASTER_PRICE_URL` (https) dan secret `MASTER_PRICE_KEY` di Cloudflare, dengan nilai yang sama;
   - tidak boleh ditulis ke repo.
3. **Keputusan pemilik atas kunci teknis Phase 2:**
   - SOMNO Ivory: Rp20.240.000 vs price1 Rp2.040.000;
   - pola ×1,15;
   - EORDE;
   - varian yang tertukar;
   - kandidat mapping.
   - Sampai diputuskan, simpul itu tetap harga statis.
4. **Paket Cloudflare / CPU (BL1)** dan **gate deploy** `node tools/build-price-index.js --check`.
5. ~~Keputusan saat master tidak tersedia~~ → **diputuskan: fail-closed (503)**, 18 Des 2026. Ketentuan 1–8 diterapkan dan diuji ([verifikasi-pesanan.md](verifikasi-pesanan.md), bagian "Keputusan fail-closed").
6. **Propagasi ±20 menit:** diterima, atau perlu purge cache (scope baru).
7. **Persetujuan commit dan deploy.** Setelah deploy (fitur masih mati):
   - ukur CPU di Cloudflare;
   - nyalakan `masterPrice` secara terkendali;
   - pantau 24 jam: `Exceeded CPU`, 503 `master_unavailable`, 409 `price_changed`.

## 5. Temuan di luar scope (tidak diubah)

- **xionco-webserver:**
  - `.env` dan `.env.production` ter-track di git;
  - `connection.js` mencetak `DB_PASS`. Saat E2E, modul webserver juga terlihat mencetak isi env saat di-import.
  - Disarankan: keluarkan file env dari git, rotasi kredensial, dan hapus log tersebut. Ini keputusan tim webserver.
- **Tombol Buy di halaman produk v5:** terkadang butuh lebih dari satu klik selama model 3D atau transisi halaman masih dimuat. Tidak terkait harga dan tidak diubah.
