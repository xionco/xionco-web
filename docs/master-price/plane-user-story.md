# Plane — Integrasi Master Price HIG → xionco-web

Status per **29 Des 2026**.

## Cara pakai

1. Buat **1 Work Item (Story)**, lalu **13 Sub-Work Item (Task)** dengan Parent = Story tersebut.
2. Isi field Plane (Estimate, Label, Status, Assignee) dari tabel di atas setiap blok.
3. Salin isi blok ` ```md ` ke kolom Description.
4. Pindahkan Story ke **Done** setelah semua AC tercentang.

**Estimate:**
- **Story:** story point (Fibonacci 1 · 2 · 3 · 5 · 8 · 13 · 21).
- **Task:** jam, bukan poin.
- Estimasi task yang sudah Done adalah perkiraan besar pekerjaannya, bukan catatan jam aktual.
- Silakan sesuaikan dengan velocity tim.

**Penanda status di checklist:** Plane hanya punya kotak centang, jadi statusnya ditulis di depan teks.

| Tanda | Arti |
|---|---|
| `- [x] ✅` | Done |
| `- [ ] 🟡 In Progress` | Sedang dikerjakan / sebagian |
| `- [ ] ⬜ Todo` | Belum dimulai |
| `- [ ] ⛔ Blocked` | Menunggu task lain / keputusan |

---

## Ringkasan

| # | Work Item | Label | Estimate | Status |
|---|---|---|---:|---|
| **S1** | **Harga xionco-web mengikuti Master Price HIG** | feature | **21 poin** | 🟡 In Progress |
| T1 | Audit & rekonsiliasi harga (Phase 1) | analysis | 8 jam | ✅ Done |
| T2 | Aturan harga & perbaikan data katalog (Phase 2) | backend | 12 jam | ✅ Done |
| T3 | Validasi harga pesanan di server (Tahap A–D) | backend | 16 jam | ✅ Done |
| T4 | Sinkronisasi harga master di browser & worker (Phase 3) | frontend, backend | 8 jam | ✅ Done |
| T5 | Verifikasi pesanan dengan Master Price + fail-closed (Phase 4) | backend | 12 jam | ✅ Done |
| T6 | Pengujian E2E & performa (Phase 5) | testing | 6 jam | ✅ Done |
| T7 | Endpoint `GET /api/public/master-price` di xionco-webserver (Phase 6A) | backend | 8 jam | 🟡 In Progress |
| T8 | Perbaikan deploy VPS testing.xionco.com | devops | 3 jam | ✅ Done |
| T9 | Pemasangan kunci & env per lingkungan | devops | 2 jam | 🟡 In Progress |
| T10 | Aktivasi `masterPrice` di testing | testing | 3 jam | ⛔ Blocked (T9) |
| T11 | Rilis & aktivasi production + pantau 24 jam | devops | 4 jam | ⛔ Blocked (T10) |
| T12 | Pengamanan kunci yang ter-commit di git | security | 2 jam | ⬜ Todo |
| T13 | Keputusan owner untuk harga yang masih terkunci | business | 4 jam | ⬜ Todo |
| | **Total** | | **88 jam** | 7 Done · 2 In Progress · 2 Blocked · 2 Todo |

Sisa pekerjaan: **16 jam** (T7 sisa 1, T9 2, T10 3, T11 4, T12 2, T13 4; sisa T7 dihitung kira-kira).
Pemantauan 24 jam di T11 berjalan pasif, jadi tidak dihitung sebagai jam kerja.

---

## S1 — Harga xionco-web mengikuti Master Price HIG

| Field | Isi |
|---|---|
| Type | Work Item (Story) |
| Estimate | **21 poin** |
| Label | feature |
| Status | 🟡 In Progress |
| Assignee | — |

```md
## User Story
Sebagai admin/owner HIG, saya mau harga produk di website XIONCO mengikuti price1 di xionco-webserver, supaya harga cukup diubah di satu tempat dan setiap pesanan diverifikasi dengan harga yang benar.

## Acceptance Criteria (AC)
- [x] ✅ Setiap simpul harga situs terpetakan ke higprodukID (1.524 simpul / 188 produk aktif); 747 siap ikut master, sisanya terkunci di harga statis dengan priceLockReason
- [x] ✅ xionco-webserver punya endpoint read-only GET /api/public/master-price (wajib kunci, ids 1–100, hanya no + price1, item hidden tidak dikirim)
- [x] ✅ Bila masterPrice nyala, halaman memakai harga master (cache 10 menit); webserver tidak terjangkau → harga statis tetap tampil
- [x] ✅ Server memverifikasi ulang harga pesanan dengan harga master; harga berubah → 409 → customer setujui harga baru → 200
- [x] ✅ Fail-closed: harga master tidak tersedia → 503 master_unavailable, pesanan tidak tersimpan; produk berharga statis tetap bisa dipesan
- [x] ✅ Kunci tidak muncul di log, respons no-store, tidak ada kolom internal (harga_bottom, investor, dll.) yang keluar
- [x] ✅ Perubahan price1 tampil di website paling lambat ±20 menit (berbasis TTL cache, bukan real-time) — teruji lokal
- [x] ✅ Rollback: matikan masterPrice → website kembali ke harga statis tanpa deploy webserver — teruji lokal
- [ ] 🟡 In Progress — Aktif dan teruji di testing.xionco.com (terhubung ke webserver beta)
- [ ] ⬜ Todo — Aktif di production dan dipantau 24 jam tanpa lonjakan 503 / error CPU
- [ ] ⬜ Todo — Owner memutuskan simpul yang masih terkunci (BASE_MISMATCH 459, NEEDS 176, MISSING 141, INVALID 1)

## Notes
Estimate: 21 poin (total task 88 jam, sisa 16 jam)
Dokumen: docs/master-price/README.md, laporan-akhir.md, phase-6a-webserver.md, pengujian.md
Repo: xionco/xionco-web (PR #2, #3 → development), xionco/xionco-webserver (PR #590 → development)
Depends on: kunci PUBLIC_MASTER_PRICE_KEY_* terpasang di server beta & production
Batasan: tidak mengubah harga produksi, pricing.json, Customize Studio, atau alur pembayaran; database produksi hanya dibaca
Keputusan 29 Des 2026: acuan harga website = Master Price (price1) di xionco-webserver apa adanya; markup Offline, Harga Offline, dan MP % di Quotation HIG tidak dipakai, sehingga harga website boleh berbeda dari harga Quotation platform Website
Keputusan 29 Des 2026: HIG adalah sumber harga yang benar; semua harga produk aktif yang sebelumnya terkunci (45 produk) dihubungkan ke price1
```

---

## T1 — Audit & rekonsiliasi harga (Phase 1)

| Field | Isi |
|---|---|
| Parent | S1 |
| Estimate | 8 jam |
| Label | analysis |
| Status | ✅ Done |
| Assignee | — |

```md
## Task
Bandingkan seluruh harga situs (products.json) dengan price1 di databaseallitem dan klasifikasikan tiap simpul harga.

## Detail
- File/module yg disentuh: docs/master-price/reconciliation-report.md + .csv, tools/hig-classify.js, snapshot master 17 Des
- Pendekatan/library dipake: query read-only ke db produksi, klasifikasi EXACT / ADDON / DERIVED / NEEDS / BASE_MISMATCH / INVALID / MISSING

## Definition of Done (DoD)
- [x] ✅ Code selesai + jalan lokal
- [x] ✅ Unit test (tests/hig-ids.test.js)
- [x] ✅ Code review approved
- [x] ✅ Merge ke branch dev
```

---

## T2 — Aturan harga & perbaikan data katalog (Phase 2)

| Field | Isi |
|---|---|
| Parent | S1 |
| Estimate | 12 jam |
| Label | backend |
| Status | ✅ Done |
| Assignee | — |

```md
## Task
Tetapkan aturan base / add-on / turunan / kunci per simpul harga dan perbaiki data katalog tanpa mengubah harga yang tampil.

## Detail
- File/module yg disentuh: shared/price-calc.js, tools/hig-{ids,classify,components,price-fields}.js, data/products.json, v5/js/catalog.js, data/price-index.json, docs/master-price/aturan-harga.md
- Pendekatan/library dipake: priceAdd / priceFrom / priceLock + priceLockReason; 4 ID diperbaiki, 3 kunci dilepas; harga & "was" tidak berubah (commit 011a9f62)

## Definition of Done (DoD)
- [x] ✅ Code selesai + jalan lokal
- [x] ✅ Unit test (tests/price-rules.test.js + 4 test lain)
- [x] ✅ Code review approved
- [x] ✅ Merge ke branch dev
```

---

## T3 — Validasi harga pesanan di server (Tahap A–D)

| Field | Isi |
|---|---|
| Parent | S1 |
| Estimate | 16 jam |
| Label | backend |
| Status | ✅ Done |
| Assignee | — |

```md
## Task
Hitung ulang total pesanan di worker (bukan percaya angka browser) memakai kalkulator yang sama dengan browser dan indeks harga ringkas.

## Detail
- File/module yg disentuh: shared/order-calc.js, shared/checkout-rules.js, shared/order-shadow.js, shared/order-verify.js, shared/price-index.js, worker/funnel.js, tools/build-price-index.js
- Pendekatan/library dipake: payload c1 (sel + expect), indeks xpi2 + sha256 products.json, gerbang `node tools/build-price-index.js --check`

## Definition of Done (DoD)
- [x] ✅ Code selesai + jalan lokal
- [x] ✅ Unit test (worker-order-c1, order-verify, readiness-c1, price-index)
- [x] ✅ Code review approved
- [x] ✅ Merge ke branch dev
```

---

## T4 — Sinkronisasi harga master di browser & worker (Phase 3)

| Field | Isi |
|---|---|
| Parent | S1 |
| Estimate | 8 jam |
| Label | frontend, backend |
| Status | ✅ Done |
| Assignee | — |

```md
## Task
Ambil price1 dari webserver lewat worker GET /api/master-price dan terapkan ke harga situs bila fitur masterPrice nyala.

## Detail
- File/module yg disentuh: worker/master-price.js, shared/master-price.js, shared/db.js, tools/serve.js, tools/master-price-local.js, docs/master-price/sinkronisasi.md
- Pendekatan/library dipake: batch ≤100 ID, cache worker 10 menit (caches.default), cache perangkat xionco.mp, redirect manual, URL wajib https, kunci ≥32 karakter

## Definition of Done (DoD)
- [x] ✅ Code selesai + jalan lokal
- [x] ✅ Unit test (tests/worker-master-price.test.mjs, master-price-client.test.js)
- [x] ✅ Code review approved
- [x] ✅ Merge ke branch dev
```

---

## T5 — Verifikasi pesanan dengan Master Price + fail-closed (Phase 4)

| Field | Isi |
|---|---|
| Parent | S1 |
| Estimate | 12 jam |
| Label | backend |
| Status | ✅ Done |
| Assignee | — |

```md
## Task
Saat masterPrice nyala, server memverifikasi pesanan dengan price1 terbaru; bila harga master tidak bisa diambil, pesanan ditolak (fail-closed).

## Detail
- File/module yg disentuh: worker/funnel.js, shared/price-index.js (view master), shared/order-verify.js (verifier d2), docs/master-price/verifikasi-pesanan.md
- Pendekatan/library dipake: hanya item yang bergantung pada price1 yang diminta; snapshot sumber harga per pesanan; 503 master_unavailable tanpa menyimpan

## Definition of Done (DoD)
- [x] ✅ Code selesai + jalan lokal
- [x] ✅ Unit test (tests/order-master.test.mjs, funnel-local-master.test.js — 25 test + 5 test fail-closed)
- [x] ✅ Code review approved
- [x] ✅ Merge ke branch dev
```

---

## T6 — Pengujian E2E & performa (Phase 5)

| Field | Isi |
|---|---|
| Parent | S1 |
| Estimate | 6 jam |
| Label | testing |
| Status | ✅ Done |
| Assignee | — |

```md
## Task
Uji alur penuh di workerd + halaman v5 asli dan ukur dampak performa.

## Detail
- File/module yg disentuh: docs/master-price/pengujian.md, docs/master-price/e2e/
- Pendekatan/library dipake: skenario harga master tampil, 409 → setujui → 200, webserver mati → 503, keranjang campuran, pilihan terkunci; lonjakan 300 permintaan → 9 kueri ke webserver

## Definition of Done (DoD)
- [x] ✅ Code selesai + jalan lokal
- [x] ✅ Unit test (suite xionco-web 204/204)
- [x] ✅ Code review approved
- [x] ✅ Merge ke branch dev
```

---

## T7 — Endpoint GET /api/public/master-price di xionco-webserver (Phase 6A)

| Field | Isi |
|---|---|
| Parent | S1 |
| Estimate | 8 jam (sisa ±1 jam: verifikasi beta + reload production) |
| Label | backend |
| Status | 🟡 In Progress — sudah di development dan main (21 Des); server beta & production belum diverifikasi |
| Assignee | — |

```md
## Task
Bikin endpoint publik read-only GET /api/public/master-price?ids=… yang mengembalikan no + price1 dari databaseallitem.

## Detail
- File/module yg disentuh: src/routers/publicmasterpricecode.js, src/services/publicMasterPrice.js, src/routers/index.js, .env.example, test/public-master-price*.test.js
- Pendekatan/library dipake: Express 5 + mysql2; kunci header x-master-price-key = PUBLIC_MASTER_PRICE_KEY_<NODE_ENV> (sha256 + timingSafeEqual); rate limit 600/menit (kunci salah 20/menit); timeout query 2,5 dtk; hidden dikecualikan; tanpa mengubah area ITCC

## Definition of Done (DoD)
- [x] ✅ Code selesai + jalan lokal (full app 27/27, kunci .env lokal 200/401)
- [x] ✅ Unit test (19/19 unit + 8/8 MySQL, lulus lagi setelah refactor 43a84f20)
- [x] ✅ Code review approved (review AI 21 Des, PR #590)
- [x] ✅ Merge ke branch dev (03d7ebaf, 43a84f20 → development)
- [ ] 🟡 In Progress — Deploy beta terverifikasi (curl dengan kunci BETA → 200)
- [x] ✅ Merge ke main (19d1dd69, PR #591)
- [ ] ⬜ Todo — pm2 reload higsystem (production) + verifikasi endpoint
```

---

## T8 — Perbaikan deploy VPS testing.xionco.com

| Field | Isi |
|---|---|
| Parent | S1 |
| Estimate | 3 jam |
| Label | devops |
| Status | ✅ Done |
| Assignee | — |

```md
## Task
Perbaiki server VPS testing agar kode verifikasi harga bisa jalan (sebelumnya server gagal start dan semua checkout akan 503).

## Detail
- File/module yg disentuh: deploy/server.mjs, .github/workflows/deploy-testing.yml
- Pendekatan/library dipake: binding ASSETS membaca file dari SITE_ROOT (aturan sama dengan file statis), env rahasia dari <BASE_DIR>/.data/web.env (process.loadEnvFile), workflow ikut menyalin shared/

## Definition of Done (DoD)
- [x] ✅ Code selesai + jalan lokal (simulasi susunan VPS 20/20)
- [x] ✅ Unit test (suite xionco-web 204/204)
- [x] ✅ Code review approved (PR #3)
- [x] ✅ Merge ke branch dev (cdba7dad; deploy run 50760786985 sukses, /data/price-index.json 200, web.env tidak bisa diakses dari luar)
```

---

## T9 — Pemasangan kunci & env per lingkungan

| Field | Isi |
|---|---|
| Parent | S1 |
| Estimate | 2 jam |
| Label | devops |
| Status | 🟡 In Progress — LOCAL & production webserver selesai |
| Assignee | — |

```md
## Task
Pasang kunci endpoint master price dan URL-nya di setiap lingkungan, tanpa menulis secret ke repo.

## Detail
- File/module yg disentuh: .env server webserver (root aplikasi PM2), <TESTING_BASE_DIR>/.data/web.env, secret xionco-web production
- Pendekatan/library dipake: webserver → PUBLIC_MASTER_PRICE_KEY_LOCAL/BETA/PRODUCTION (sesuai NODE_ENV); xionco-web → MASTER_PRICE_URL + MASTER_PRICE_KEY (nilai = kunci lingkungan webserver pasangannya)

## Definition of Done (DoD)
- [x] ✅ LOCAL: kunci di .env laptop, gladi lokal lulus (pesanan uji XC-MXWWYCJOYAZNC4 source: master)
- [x] ✅ Production webserver: PUBLIC_MASTER_PRICE_KEY_PRODUCTION di .env server
- [ ] ⬜ Todo — Beta webserver: PUBLIC_MASTER_PRICE_KEY_BETA di .env root higsystem-beta + pm2 reload higsystem-beta --update-env (cek NODE_ENV = beta)
- [ ] ⬜ Todo — VPS testing: web.env berisi MASTER_PRICE_URL (domain beta) + MASTER_PRICE_KEY (kunci BETA), chmod 600, pm2 restart xionco-web-testing
- [ ] ⬜ Todo — Cek https://testing.xionco.com/api/master-price?ids=69,90 → ok: true (saat ini 503 "harga master belum dikonfigurasi")
- [ ] ⬜ Todo — Production xionco-web: MASTER_PRICE_URL + MASTER_PRICE_KEY (kunci PRODUCTION) di secret/env host production
```

---

## T10 — Aktivasi masterPrice di testing

| Field | Isi |
|---|---|
| Parent | S1 |
| Estimate | 3 jam |
| Label | testing |
| Status | ⛔ Blocked — menunggu T9 |
| Assignee | — |

```md
## Task
Nyalakan features.masterPrice di testing dan uji alur pesanan nyata di testing.xionco.com.

## Detail
- File/module yg disentuh: data/features.json (masterPrice: true) di branch development
- Pendekatan/library dipake: uji checkout dengan data uji (flag mati dulu, lalu flag nyala); cek pesanan tersimpan dengan source: master; uji ubah price1 di beta → tampil ≤ ±20 menit; uji rollback (flag mati)

## Definition of Done (DoD)
- [ ] ⬜ Todo — Checkout uji dengan flag mati tersimpan (tidak 503)
- [ ] ⬜ Todo — Flag nyala, pesanan uji tersimpan dengan source: master
- [ ] ⬜ Todo — Perubahan price1 di beta muncul di testing ≤ ±20 menit
- [ ] ⬜ Todo — Rollback (flag mati) → harga statis kembali
- [ ] ⬜ Todo — Merge ke branch dev
```

---

## T11 — Rilis & aktivasi production + pantau 24 jam

| Field | Isi |
|---|---|
| Parent | S1 |
| Estimate | 4 jam (+ pemantauan pasif 24 jam) |
| Label | devops |
| Status | ⛔ Blocked — menunggu T10 |
| Assignee | — |

```md
## Task
Rilis endpoint webserver dan kode xionco-web ke production, lalu nyalakan masterPrice setelah endpoint terbukti hidup.

## Detail
- File/module yg disentuh: branch main kedua repo, data/features.json
- Pendekatan/library dipake: urutan aman — webserver ke main + pm2 reload higsystem --update-env → secret xionco-web production → deploy xionco-web dengan flag MATI → cek /api/master-price?ids=69,90 ok → baru flag NYALA → pantau Exceeded CPU, 503 master_unavailable, 409 price_changed

## Definition of Done (DoD)
- [ ] ⬜ Todo — Webserver production melayani /api/public/master-price (200 dengan kunci PRODUCTION)
- [ ] ⬜ Todo — xionco-web production ter-deploy dengan flag mati, /api/master-price ok: true
- [ ] ⬜ Todo — Cek batas CPU plan Cloudflare (bila production masih di Cloudflare)
- [ ] ⬜ Todo — Flag masterPrice nyala di production
- [ ] ⬜ Todo — Pantau 24 jam tanpa lonjakan 503 / error CPU
- [ ] ⬜ Todo — Merge ke branch main
```

---

## T12 — Pengamanan kunci yang ter-commit di git

| Field | Isi |
|---|---|
| Parent | S1 |
| Estimate | 2 jam |
| Label | security |
| Status | ⬜ Todo |
| Assignee | — |

```md
## Task
Kunci LOCAL/BETA/PRODUCTION ikut ter-commit di .env dan .env.production (commit 264a497e) dan sudah ter-push; amankan.

## Detail
- File/module yg disentuh: xionco-webserver .env, .env.production, .env server beta & production
- Pendekatan/library dipake: dampak terbatas (kunci hanya membuka price1 read-only yang tampil di website), tapi kunci PRODUCTION sebaiknya diganti dan tidak disimpan di repo

## Definition of Done (DoD)
- [ ] ⬜ Todo — Hapus baris LOCAL/BETA dari .env.production (cukup PRODUCTION, atau tidak sama sekali)
- [ ] ⬜ Todo — Buat kunci PRODUCTION baru (64 hex), pasang di server + secret xionco-web, jangan di-commit
- [ ] ⬜ Todo — Code review approved
- [ ] ⬜ Todo — Merge ke branch dev
```

---

## T13 — Keputusan owner untuk harga yang masih terkunci

| Field | Isi |
|---|---|
| Parent | S1 |
| Estimate | 4 jam (kerja dev setelah keputusan; waktu rapat owner tidak dihitung) |
| Label | business |
| Status | ⬜ Todo — tidak menghalangi aktivasi |
| Assignee | — |

```md
## Task
Owner memutuskan simpul harga yang belum bisa ikut master; selama belum diputuskan, simpul ini tetap memakai harga statis.

## Detail
- File/module yg disentuh: data/products.json (priceLock / priceAdd), data/price-index.json, docs/master-price/reconciliation-report.md
- Pendekatan/library dipake: per kategori BASE_MISMATCH 459, NEEDS 176, MISSING 141, INVALID 1 — pilih ikut price1, tetap statis, atau perbaiki higprodukID; bangun ulang indeks + --check

## Definition of Done (DoD)
- [ ] ⬜ Todo — Daftar keputusan owner per kategori
- [ ] ⬜ Todo — Data katalog & indeks diperbarui sesuai keputusan
- [ ] ⬜ Todo — Unit test (price-rules, price-index) lulus
- [ ] ⬜ Todo — Merge ke branch dev
```
