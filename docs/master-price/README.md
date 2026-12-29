# Integrasi Master Price HIG → situs XIONCO (v5)

**29 Des 2026 — HIG adalah sumber harga yang benar (keputusan pemilik).** Semua harga produk aktif mengikuti `price1`; tidak ada lagi
yang terkunci atau statis. Fitur `masterPrice` nyala. Tambahan yang tidak ada di HIG (Elite, faux leather, packing, bohlam — `tools/price-options.js`)
tetap ditambahkan di atas `price1`. Pemetaan baru ada di `tools/hig-ids.js` (`ID_ADDS`, `ID_FIXES`). `side-table-new` (arsip) tetap terkunci: ID 4 = lampu.
Urutan bila katalog diimpor ulang: `hig-map.js` → `hig-sync-price.js --write` → `hig-price-fields.js --write` → `build-price-index.js` → test.
Tabel kunci di aturan-harga.md §2 adalah keadaan 17 Des, sebelum keputusan ini. Catatan di bawah adalah riwayat.

Status 16 Des 2026: **kode siap, fitur mati secara bawaan.** Belum ada commit, push, deploy, atau perubahan
konfigurasi production. Harga yang tampil untuk pengunjung saat ini **tidak berubah**.

Tabel perbandingan lengkap per produk: [perbandingan-harga.md](perbandingan-harga.md).

**Terbaru (18 Des 2026):** rekonsiliasi Phase 1 → [reconciliation-report.md](reconciliation-report.md) · aturan harga & alasan kunci (Phase 2)
→ [aturan-harga.md](aturan-harga.md) · arsitektur sinkronisasi, waktu propagasi & cara menerapkan patch webserver (Phase 3)
→ [sinkronisasi.md](sinkronisasi.md) · verifikasi pesanan di server dengan Master Price (Phase 4) → [verifikasi-pesanan.md](verifikasi-pesanan.md) · pengujian Phase 5 → [pengujian.md](pengujian.md) · **laporan akhir → [laporan-akhir.md](laporan-akhir.md)** · endpoint webserver (Phase 6A) → [phase-6a-webserver.md](phase-6a-webserver.md).
Bagian di bawah adalah catatan 16 Des.

**Struktur data & Price Calculator (16 Des 2026, diterapkan — fitur tetap mati):** setiap simpul harga memakai
`price` (cadangan = Final sekarang) + `higprodukID` + `priceAdd` (tambahan terbukti, `tools/price-options.js`) / `priceFrom`
(varian turunan, dibuat `tools/curate.js`) / `priceLock: true` (NEEDS REVIEW, ID salah, tanpa mapping). Kalkulasi:
`shared/price-calc.js` (dipakai `shared/master-price.js`). Hasil: [hasil-pemisahan.md](hasil-pemisahan.md).
Urutan saat data diimpor ulang: `node tools/import-shop.js` → `node tools/curate.js` → `node tools/hig-map.js` →
`node tools/hig-price-fields.js --write` (menolak menulis bila ada harga yang berubah) → `node --test tests/`.

**Kebijakan Base HIG + komponen situs (rencana sebelum implementasi):** [rencana-pemisahan.md](rencana-pemisahan.md) ·
usulan per simpul [komponen-harga.md](komponen-harga.md).

**Lanjutan (audit Base vs Customize):** [audit-base-customize.md](audit-base-customize.md) dan [klasifikasi-harga.md](klasifikasi-harga.md).
Penting: dengan model data sekarang, menyalakan `masterPrice` akan **menghapus tambahan opsi** yang tertanam di varian
(mis. Faux leather KYRIOS +Rp690.000). Fitur harus tetap mati sampai tahap 2 di dokumen itu selesai.

---

## 1. Hasil audit

### xionco-webserver (hanya dibaca, tidak diubah)
| Yang diperiksa | Temuan |
|---|---|
| `databaseallitem` (db1) | `no` INT PK; **`price1` bertipe TEXT** (perlu divalidasi: bisa `""`, `"X"`). Kolom harga lain (`price2`, `harga_marketplace`, `harga_offline`, `harga_original`) kosong / berisi "X" untuk semua ID yang berbeda harga → `price1` satu-satunya harga master. Ada juga kolom internal (`harga_bottom`, `investor`, `investor_mj`, `price_fabric`…) — **tidak boleh** ikut keluar. `hidden` enum; 1 ID terpakai situs berstatus `hidden='true'` (no. 107 RHOMBIO HIGH). |
| `src/services/itcc/itemCatalog.js`, `suggest.js` | Sudah memakai `databaseallitem_web.listvariant[].higprodukID → databaseallitem.no → price1` ("Harga SELALU price1 HIG"). **Area ITCC terlindungi** (AGENTS.md) → tidak dipakai ulang & tidak diubah; endpoint baru berdiri sendiri. |
| Routing | `/api` dipasang 2× (`rekrutmenKandidat`, `api`), tanpa middleware penangkap-semua. `gerbangLoginTulis` menolak semua penulisan tanpa login (GET bebas). `maintenanceGuard` memblokir `/api` saat maintenance (→ situs otomatis fallback). `cors()` global terbuka. Tidak ada rate limiter umum. |
| Aturan repo | `AGENTS.md`: agen **tidak boleh mengubah file langsung** (patch-style, konfirmasi manual) → patch disiapkan di [`webserver/`](webserver/) dan diuji di salinan terpisah. |

### xionco-web
| Yang diperiksa | Temuan |
|---|---|
| `data/products.json` | Katalog yang dipakai situs online (204 item, 188 aktif). Harga per produk / varian / sub-varian + `was` (harga coret). Sebelum ini **tidak menyimpan `higprodukID`**. |
| `data/source/xionco-shop*.json` | Ekspor `databaseallitem_web` + data live xionco.shop. 282 `higprodukID` unik di varian/sub/produk. |
| `tools/import-shop.js` | Membuang `higprodukID`. **Menjalankan ulang importer menimpa koreksi manual** di `products.json` (hex warna, `modelRot`, tipe CAMEO) → ID ditambahkan dengan alat terpisah (`tools/hig-map.js`). |
| `tools/curate.js` | Membuat varian **buatan situs** (Elite Color = harga dasar + tambahan tetap, "Seperti foto", kayu Terang/Gelap CUBIX, CAPRA Deluxe Ottoman) → tidak ada padanannya di master. |
| `shared/db.js` → `v5/js/app.js` | Situs menunggu `XVDB.ready`, lalu `XV.PRODUCTS = activeProducts()`. **Listing** memakai `p.price`, **detail** memakai harga varian (`cur()`), **tas & checkout** menyimpan hanya id/varian/jumlah dan **menghitung ulang harga dari katalog** setiap render → satu titik integrasi cukup untuk keempatnya. |
| Customize | `XC` + `data/pricing.json`, tidak membaca `XV.PRODUCTS` → terpisah dari harga master. |
| `worker/index.js`, `worker/funnel.js` | Worker hanya untuk alamat non-file. **`POST /api/order` menyimpan `total` dari browser tanpa dihitung ulang di server** (pesanan = lead, dibayar lewat konfirmasi WhatsApp; `XPAY.pay` belum ada gateway). Tidak ada perhitungan harga di backend situs. |
| Cache / fallback yang ada | Belum ada untuk harga produk (harga = file statis). |

---

## 2. Arsitektur final

```
browser (v5)                         Cloudflare Worker (xionco-web)                 xionco-webserver
shared/db.js ── XVDB.ready menunggu ─▶ GET /api/master-price?ids=…  ──(https)──▶ GET /api/public/master-price?ids=…
  │  shared/master-price.js (XMP)       worker/master-price.js                       routers/publicmasterpricecode.js
  │  • ID unik & urut, batch ≤100       • validasi ids & respons                     • ids 1–100, query berparameter
  │  • cache perangkat 10 mnt           • cache 10 mnt per set ID (caches.default)   • SELECT no, price1 saja
  │  • batas tunggu 2,5 dtk             • timeout 4 dtk, error tidak di-cache        • kunci wajib, rate limit
  │  • gagal → harga statis             • alamat & kunci hanya di variabel CF
  ▼
activeProducts() = katalog statis + price1 (per higprodukID)  →  listing · detail · tas · checkout
products()       = katalog statis (yang diedit Developer Settings, cadangan fallback)
```

Dua kunci pengaman, keduanya **mati** saat ini:
1. Variabel worker `MASTER_PRICE_URL` kosong → `/api/master-price` 503.
2. Fitur `masterPrice` di `data/features.json` tidak ada / `false` → situs bahkan tidak meminta.

Aturan penerapan harga (`shared/master-price.js`):
- Mapping hanya lewat `higprodukID`; harga coret, varian buatan, harga Customize tidak disentuh.
- `price1` hanya mengganti harga yang ada (> 0); produk "Melalui penawaran" tetap tanpa harga.
- Produk bervarian: `higprodukID` tingkat produk **tidak dipakai** (di data toko sering salah, mis. CRUISEO → ID 4 = lampu AETHER); harga listing mengikuti varian bawaan.
- Selisih > 50 % dari harga statis = anomali → harga statis dipertahankan & dicatat (`XVDB.masterPrice().kept`).
- Semua-atau-tidak: satu batch gagal → seluruh katalog memakai harga statis (tidak ada campuran).
- Data dimuat sebelum halaman tampil → tidak ada harga yang berkedip / layout bergeser.

---

## 3. File

### xionco-web (diubah di working tree, belum di-commit)
| File | Perubahan |
|---|---|
| `tools/hig-ids.js` *(baru)* | Fungsi murni: indeks sumber toko, `annotate` (ID per produk/varian/sub), `compare`. |
| `tools/hig-map.js` *(baru)* | Menambah `higprodukID` ke katalog yang ada tanpa impor ulang (`--check` = uji kering). |
| `tools/hig-price-report.js` *(baru)* | Laporan perbandingan dari snapshot atau `--live <url>`. |
| `tools/import-shop.js`, `tools/curate.js` | Impor berikutnya ikut menyimpan `higprodukID`; Ottoman turunan tidak mewarisi ID induk. Hasilnya identik dengan `hig-map` (473 simpul, 0 beda). |
| `data/products.json`, `v5/js/catalog.js` | **Hanya** penambahan `higprodukID` (dicek: isi lain identik dengan HEAD). |
| `shared/master-price.js` *(baru)* | Klien harga master (batch, cache, timeout, fallback, apply). |
| `shared/db.js` | `loadMaster()` sebelum `ready`; `activeProducts()` menerapkan harga; `masterPrice()` status. |
| `v5/index.html` | Memuat `shared/master-price.js` sebelum `db.js`. |
| `worker/master-price.js` *(baru)*, `worker/index.js` | Proxy `/api/master-price`. |
| `tools/serve.js` | Rute lokal `/api/master-price` memakai modul worker yang sama (env `MASTER_PRICE_URL`). |
| `tests/*.test.*` *(baru)* | 28 test (`node --test tests/`). |

### xionco-webserver — patch, **belum diterapkan** ([`webserver/`](webserver/))
| File | Isi |
|---|---|
| `src/services/publicMasterPrice.js` *(baru)* | `parseIds`, `toPrice` (bulat saja), `getMasterPrices` — `SELECT no, price1 … WHERE no IN (?,…) AND hidden <> 'true'`. |
| `src/routers/publicmasterpricecode.js` *(baru)* | Router GET saja, **kunci wajib** `PUBLIC_MASTER_PRICE_KEY_<ENV>` (≥ 32 karakter), rate limit per socket, `no-store`. |
| `src/routers/index.js` | [`routers-index.patch`](webserver/routers-index.patch): `app.use("/api/public/master-price", …)` sebelum router `/api` lain (dicek `git apply --check`: bersih). |
| `.env.example` | [`env-example.patch`](webserver/env-example.patch): dokumentasi `PUBLIC_MASTER_PRICE_KEY_LOCAL/_BETA/_PRODUCTION`. |
| `test/public-master-price.test.js` *(baru)* | 13 test HTTP (express sungguhan, DB tiruan). |

Cara menerapkan dan hasil uji (Phase 3, 18 Des 2026): lihat [sinkronisasi.md](sinkronisasi.md).

---

## 4. Risiko keamanan & kompatibilitas

| Risiko | Penanganan / status |
|---|---|
| Kebocoran kolom internal (HPP, investor, harga bawah) | Query hanya `no, price1`; test memastikan kolom lain tidak terkirim. |
| SQL injection | ID divalidasi regex + placeholder `?`; test memastikan nilai tidak masuk teks SQL. |
| Endpoint publik di-scrape / dibanjiri | Phase 3: kunci **wajib** (tanpa kunci → 503/401, tidak ada data); kunci salah dibatasi per alamat socket (X-Forwarded-For tidak memberi kuota baru); permintaan berkunci 600/menit total; cache worker 10 menit. |
| Alamat server internal terekspos | Hanya di variabel Cloudflare; respons & error worker tidak memuat alamat/kunci (diuji). Redirect tidak diikuti (`redirect: 'manual'` → 3xx = 502; `'error'` ditolak Workers tanpa compatibility flag — temuan Phase 5), URL wajib https (http hanya localhost). |
| Error dianggap harga sah | Error (HTTP, timeout, JSON rusak, > 200 KB, bentuk salah) → no-store, tidak di-cache di worker maupun perangkat. |
| Harga 0 / kosong | Ditolak di webserver, worker, dan klien (diuji). |
| **Harga berubah-ubah antar kunjungan** | Tas menghitung ulang dari katalog: bila API gagal, harga kembali ke statis (contoh uji: SYME Prestige 7.865.000 → 10.867.500). Selama `products.json` belum disamakan dengan master, perbedaan ini terlihat pembeli. |
| **Total pesanan dipercaya dari browser** (`/api/order`) | Bukan baru, tapi penting saat harga master aktif & sebelum payment gateway: server harus menghitung ulang dari `price1`. Belum diubah (di luar scope, butuh keputusan). |
| Varian buatan (Elite / Seperti foto / CUBIX) | Tetap dari harga statis → bisa tidak sejalan dengan varian dasar yang sudah ikut master. |
| Versi lama v1–v4, `/pricesubmit` | Tidak memuat `master-price.js` → tidak terpengaruh. |
| Temuan lain (tidak diubah) | `src/config/connection.js` di webserver mencetak `DB_PASS` ke log saat start (`console.log("process.env", …)`). |

---

## 5. Hasil perbandingan harga (snapshot 16 Des 2026)

Produk **aktif** (188):

| Ukuran | Jumlah |
|---|---:|
| Produk berhasil dipetakan | 180 |
| Produk tanpa mapping | 8 (CUBIX kayu Terang/Gelap, CAPRA Deluxe Ottoman, `regale`, `aetherk80`) |
| Harga (simpul) terpetakan | 459 |
| Harga sama | 297 |
| **Harga berbeda** | **162** (produk 23 · varian 128 · sub 11) |
| ID tidak valid | 0 |
| ID tidak ditemukan di master | 0 |
| Varian buatan situs (tidak dipetakan) | 1.072 |

Pola perbedaan:
- **Kemungkinan salah petakan / salah data (selisih > 50 %, ditahan otomatis):** CRUISEO (ID 4 = lampu), NORA, HALVED, VOID SKY VX1, SOMNO Ivory (harga web Rp20.240.000 — kemungkinan salah ketik), SOMNO Bed Pillow Standar ↔ Standar Lite (tertukar).
- **Selisih sistematis 23–35 %:** seluruh EORDE Sectional (web Rp24,8 jt vs master Rp18,4 jt, dst.), SYME (web Rp9,9–10,9 jt vs Rp7,5–7,9 jt), BARIONE, beberapa SF3S, Svalinn, dll.
- Bila fitur dinyalakan dengan data saat ini: **148 harga berubah**, 13 harga listing ikut varian bawaan, 7 ditahan sebagai anomali.

---

## 6. Implementasi yang sudah selesai
- ✅ Mapping `higprodukID` untuk 473 simpul harga (186 produk), berdasarkan ID; importer menghasilkan hasil yang sama.
- ✅ Klien harga master + integrasi `db.js` (batch, dedupe, cache, timeout, fallback, anomali).
- ✅ Proxy worker `/api/master-price` + rute lokal di `tools/serve.js`.
- ✅ Patch endpoint webserver + test (belum diterapkan ke repo webserver, sesuai AGENTS.md).
- ✅ Laporan perbandingan + alat untuk mengulanginya (`node tools/hig-price-report.js --live https://<situs>/api/master-price`).
- ⛔ Sengaja **tidak** dilakukan: menyalakan fitur, mengisi variabel Cloudflare, mengubah harga di `products.json`, mengubah `/api/order`.

---

## 7. Hasil test

| Suite | Hasil |
|---|---|
| `node --test tests/` (xionco-web) | **28/28 lulus** — mapping ID (7), klien harga & `db.js` di sandbox browser (13), worker (8). |
| `test/public-master-price.test.js` (patch webserver, express + DB tiruan) | **9/9 lulus**. |
| Regression di browser (v5 mode online, router patch → `tools/serve.js` → situs, snapshot price1) | Fitur mati: harga statis, tanpa permintaan. Fitur nyala: 148 harga diterapkan, 0 harga coret berubah, 0 harga nol; listing = detail = tas = checkout (SYME Prestige 7.865.000 × 2, subtotal Rp23.365.000 cocok). Server HIG mati: semua harga kembali statis (0 beda dari baseline), 1 peringatan console, tidak ada cache error. |

Cakupan: mapping ID, validasi harga, endpoint, batch, cache (perangkat & worker), timeout & server mati, fallback, harga Customize tidak berubah, harga coret tidak berubah, produk banyak varian, alur katalog → tas → checkout.
Belum tercakup: endpoint di aplikasi webserver penuh (`app.js` dengan semua middleware) dan worker di Cloudflare sungguhan (`caches.default` hanya aktif di domain kustom, bukan `*.workers.dev`).

---

## 8. Butuh keputusan Anda
1. **Sumber kebenaran harga.** 162 harga aktif berbeda. Apakah `price1` memang harga jual situs (termasuk EORDE/SYME yang 25–35 % lebih rendah dari harga toko sekarang)? Atau harga toko yang benar dan master yang perlu diperbarui?
2. **Data yang salah petakan** di `databaseallitem_web` (CRUISEO, NORA, HALVED, VOID SKY VX1, bantal SOMNO tertukar) dan harga SOMNO Ivory Rp20.240.000 — diperbaiki di HIG / xionco.shop?
3. **Menerapkan patch webserver** (`docs/master-price/webserver/`) — review & merge oleh tim webserver.
4. **Konfigurasi production**: `MASTER_PRICE_URL` (+ `MASTER_PRICE_KEY` / `PUBLIC_MASTER_PRICE_KEY`) di Cloudflare & server HIG, lalu `masterPrice: true` di `data/features.json`.
5. **Ambang anomali 50 %** — dipertahankan, diubah, atau dimatikan?
6. **Varian buatan** (Elite = dasar + tambahan, Seperti foto, CUBIX, CAPRA Ottoman) — dibiarkan statis, atau dihitung dari `price1` varian dasarnya?
7. **`/api/order`** — hitung ulang total dari `price1` di server sebelum payment gateway dipasang?
8. **Fallback yang sejalan**: setelah (1) diputuskan, samakan `data/products.json` dengan master (sinkron saat publish) agar harga tidak berubah saat API gagal.

---

```text
ITCC Scope Check (xionco-webserver):
- Task scope: NON-ITCC
- ITCC files modified: NO   (repo webserver tidak diubah sama sekali; git status bersih)
- ITCC behavior modified: NO
- ITCC tests modified: NO
- Unrelated ITCC changes: NO
```
