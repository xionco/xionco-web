# Tahap D — Final Review: CPU Budget & Integritas Price Index

17 Desember 2026 · branch `feat/price-integration-webserver` (HEAD `aa7757e7` + working tree Tahap D) · `main` = `a5a3a4f1` (tidak berubah)
Audit saja: tidak ada perubahan konfigurasi, implementasi, commit, push, deploy, atau migrasi D1.

---

## 1. Audit CPU

### 1.1 Konfigurasi Cloudflare yang terlihat dari repo

| Hal | Temuan | Sumber |
|---|---|---|
| Worker | `xionco-web`, `main: worker/index.js`, `compatibility_date: 2025-09-01` | `wrangler.jsonc` |
| Aset statis | seluruh repo (`directory: ./`) dikurangi `.assetsignore` (tools, tests, docs, worker, data/private, …). `data/price-index.json` & `data/products.json` ikut ditayangkan | `wrangler.jsonc`, `.assetsignore` |
| Batas CPU | tidak ada `limits.cpu_ms`, tidak ada `usage_model` → default paket akun | `wrangler.jsonc` |
| Observability | tidak ada blok `observability` (Workers Logs per-invocation belum aktif dari repo) | `wrangler.jsonc` |
| Deploy | Workers Builds di dashboard Cloudflare dengan deploy command `npx wrangler deploy` (komentar di wrangler.jsonc). Tidak ada GitHub Actions / CI lain di repo | `wrangler.jsonc`, tidak ada `.github/` |
| **Paket akun (Free/Paid)** | **TIDAK DIKETAHUI** — tidak ada akses Cloudflare dari sesi ini | — |

Dokumentasi Cloudflare (dibaca 17-12-2026):
- CPU per HTTP request: Free **10 ms**, Paid hingga 5 menit (default 30 detik). Menunggu I/O tidak dihitung.
- Startup (evaluasi global scope) batas terpisah 1 detik (error 10021). Tidak disebut apakah ikut dihitung ke CPU request.
- Melewati batas → Error 1102 "Worker exceeded resource limits". Ada "built-in flexibility" untuk pelanggaran yang jarang, tanpa angka.
- `waitUntil()`: diperpanjang hingga 30 detik wall time setelah respons. **Apakah CPU di `waitUntil` ikut batas CPU request: TIDAK DISEBUT** di halaman limits maupun context.

### 1.2 Pengukuran — dua runtime, satu mesin

Mesin: Intel Core i3-10105 (Comet Lake, **tanpa instruksi SHA-NI**). CPU edge Cloudflare berbeda. Angka di bawah **bukan** angka Cloudflare.

**A. workerd lokal** (`wrangler dev` 4.171 / workerd 1.20261201.1, konfigurasi terpisah di scratchpad; wall clock dari luar karena `Date.now()` di workerd dibekukan antar I/O; 5 proses baru per baris; min / median / maks ms):

| Operasi (di workerd) | warm per operasi | cold (sekali, isolate baru) |
|---|---|---|
| sha256 `products.json` (1,19 MB) | **5,04 / 5,19 / 5,63** | 4,5 / 6,8 / 7,8 |
| parse `price-index.json` (108 KB) | 0,58 / 0,60 / 0,84 | ±1 (bising) |
| `XPI.check` (validasi bentuk indeks) | 0,71 / 0,89 / 0,94 | 1,1 / 3,2 / 43,7 (1 pencilan) |
| verifikasi pesanan 3 item (`validate` + `check`) | 0,03 / 0,04 / 0,08 | ±0,3 (bising) |
| snapshot | 0,03 / 0,05 / 0,09 | ±1 (bising) |
| *pembanding Tahap C:* parse katalog penuh | 6,45 / 7,12 / 9,55 | 5,1 / 10,1 / 14,0 |

Handler `/api/order` utuh di workerd (wall clock; termasuk proxy wrangler, I/O aset 1,3 MB & D1 lokal — **batas atas**, bukan CPU):

| | ping pertama (400) | pesanan pertama | pesanan warm p50 | ping warm p50 |
|---|---|---|---|---|
| c1 (browser baru) | 34,8 / 44,0 / 47,4 | 29,7 / 34,5 / 38,0 | 10,1 / 10,3 / 11,4 | 7,6 / 7,6 / 11,2 |
| legacy (browser lama) | 34,8 / 42,0 / 78,1 | 46,6 / 60,0 / 71,5 | 13,8 / 15,9 / 18,6 | 7,0 / 8,2 / 9,0 |

**B. Node 22** (`tools/bench-order-cpu.js`, 9 proses baru): c1 cold 13,0 / 15,0 / 16,5 ms; warm 0,49 / 0,55 / 0,76 ms. Bagian kode XIONCO saat cold ±6–9 ms; sha256 di Node 2,7–3,0 ms.

### 1.3 Kesimpulan CPU

1. **sha256 katalog adalah biaya terbesar** jalur browser baru. Di workerd mesin ini ±5,2 ms per kali, hampir 2× Node. Dibayar sekali per isolate per jam (cache `IX_TTL` 1 jam), bukan per request.
2. Estimasi CPU request pertama c1 di isolate baru (workerd, mesin ini): sha 5–8 + parse ≈1 + check ≈1–3 + verifikasi/snapshot ≈1 + kode handler & D1 ≈ **9–14 ms**. **Di paket Free (10 ms) ini berisiko** melewati batas pada cold isolate. Request warm: kode kita < 0,2 ms.
3. Di CPU edge dengan akselerasi SHA, sha256 kemungkinan lebih murah. **Ini belum diverifikasi dan tidak boleh diasumsikan.**
4. **Jalur legacy lebih berat dari c1.** Sebelum respons ada muat indeks + sha (versi katalog). Setelah respons ada shadow Tahap B yang mem-parse katalog penuh (±7–10 ms parse + ±17 ms `XOC.prepare` di Node) di `waitUntil`. Kalau CPU `waitUntil` ikut dihitung (tidak didokumentasikan), pesanan legacy cold ±25–45 ms CPU. **Di paket Free ini hampir pasti melewati 10 ms.** Karena shadow berjalan setelah pesanan tersimpan & Lead terkirim, kegagalan CPU di sana tidak menghilangkan pesanan, tapi bisa tercatat sebagai `exceededCpu`.
5. Paket Paid (default 30 detik): seluruh angka di atas jauh di bawah batas.

### 1.4 Pengujian manual yang harus dilakukan di Cloudflare (tidak bisa dari sesi ini)

1. **Paket**: dashboard → *Workers & Pages* → *Plans* (Workers Free / Paid). Bila Paid: *xionco-web* → *Settings* → periksa CPU limit (default 30 s).
2. **Build settings**: *xionco-web* → *Settings* → *Build*: catat build command, deploy command, branch production, dan apakah preview build aktif.
3. **CPU nyata** (setelah deploy yang disetujui): *xionco-web* → *Metrics* → *CPU Time per execution* (kuantil) dan *Errors* → *Invocation Statuses* → cari **Exceeded CPU Time Limits**. Pantau 24 jam pertama, pisahkan sebelum/sesudah.
4. **Per invocation** (perlu `observability.enabled` di wrangler — perubahan konfigurasi, butuh persetujuan): Workers Logs → invocation log `cpuTime` untuk `POST /api/order`, bandingkan c1 vs legacy, dan request pertama setelah deploy (cold) vs berikutnya.
5. **Peringatan uji**: versi preview memakai binding yang sama → pesanan uji masuk ke **D1 production** (`funnel_order`). Uji beban hanya di Worker staging terpisah dengan D1 terpisah (butuh persetujuan), atau tandai & hapus pesanan uji sesuai prosedur yang disetujui.

---

## 2. Seluruh jalur penulis `data/products.json`

| # | Jalur | Menulis katalog? | Membangun ulang indeks? |
|---|---|---|---|
| 1 | `tools/serve.js` `PUT /api/db/products` (Developer Settings, termasuk pulihkan riwayat lewat `shared/db.js`) | ya (atomik + backup) | **ya, otomatis** (`priceIndex.write()`); bila gagal: katalog tetap tersimpan, indeks basi, respons berisi `index.error` + `console.error` |
| 2 | `tools/import-shop.js` | ya (menimpa penuh + `v5/js/catalog.js`) | **tidak** |
| 3 | `tools/hig-map.js` | ya (+ `v5/js/catalog.js`) | **tidak** |
| 4 | `tools/hig-price-fields.js --write` | ya (+ `v5/js/catalog.js`) | **tidak** |
| 5 | `tools/curate.js` | ya | **tidak** |
| 6 | Edit manual / git (`pull`, `merge`, `rebase`, `cherry-pick`, `checkout` file, edit di GitHub web, sinkron dari `upstream`) | ya | **tidak** |
| 7 | `tools/build-price-index.js` | tidak (menulis `data/price-index.json` saja, atomik) | — |
| — | Hanya membaca: `ai3d.js`, `shop-images.js`, `glb/*`, `spec/*`, `render/*`, `reviews/build.mjs`, `hig-classify.js`, `hig-components.js` (usulan saja), `hig-price-report.js`, `price-options.js` (modul data), `gitver.js` (menulis ke `data/history/`, bukan katalog) | tidak | — |
| — | `xionco-webserver` | tidak ditemukan referensi ke `xionco-web/data/products.json` | — |

---

## 3. Risiko indeks basi

- **Dampak bila basi di production**: browser baru → 503 `index_stale` untuk SEMUA pesanan (checkout berhenti, tanpa harga salah). Browser lama tetap diterima (`catalog: {sha256: null, error: 'index_stale'}`). Terlihat di log Workers (`console.error`).
- **Pemicu paling mungkin**: jalur 2–6 di tabel §2, lalu deploy tanpa `node tools/build-price-index.js`.
- **Pengaman yang SUDAH ada**:
  - (a) `serve.js` membangun ulang otomatis;
  - (b) `tests/price-index.test.js` gagal bila indeks basi, tapi hanya bila test dijalankan; tidak ada CI yang menjalankannya;
  - (c) cek sha256 saat runtime (fail-closed 503).
- **Pengaman yang BELUM ada**: gerbang deploy. Saat ini tidak ada yang mencegah deploy dengan indeks basi.
- **Ketergantungan CPU**: pengaman (c) adalah biaya CPU terbesar (§1.3). Kalau suatu saat sha runtime dihapus demi paket Free, gerbang deploy menjadi **satu-satunya** pengaman. Pemeriksaan panjang byte saja tidak cukup, karena perubahan harga sering tidak mengubah panjang file (4668000 → 4768000).

---

## 4. Rekomendasi build & CI

**Bukti yang sudah dikumpulkan:**
- `node tools/build-price-index.js --check` keluar dengan **exit 1** bila indeks hilang, rusak, basi, atau tidak identik, dan exit 0 bila cocok. Hanya modul bawaan Node; berjalan < 1 detik.
- Uji lokal wrangler 4.171 `deploy --dry-run` dengan konfigurasi scratch:
  - `build.command` yang gagal → **wrangler exit 1, berhenti sebelum upload**;
  - yang sukses → lanjut.
- Dokumentasi Cloudflare:
  - "Workers Builds does not use the Wrangler custom build command (build.command) as its CI build command";
  - `wrangler deploy` sendiri menjalankan `build.command` → di Workers Builds `build.command` tetap berjalan, tapi di dalam langkah deploy, bukan sebagai langkah build CI;
  - pengaturan Workers Builds disimpan di dashboard, bukan di repo;
  - halaman dokumentasi tidak menyatakan eksplisit bahwa build command gagal menghentikan deploy.

**Prinsip**: pipeline deploy **memeriksa** (`--check`), tidak **membangun ulang diam-diam**. Membangun ulang di pipeline membuat indeks yang ditayangkan berbeda dari yang di-review di repo, dan menyembunyikan lupa rebuild.

**Rekomendasi (berlapis, butuh persetujuan sebelum diterapkan):**

| Lapis | Mekanisme | Kelebihan | Kekurangan |
|---|---|---|---|
| L1 — gerbang deploy utama | Workers Builds → *Settings* → *Build* → **Build command**: `node tools/build-price-index.js --check` | langkah build CI resmi; gagal → deploy tidak jalan (perlu dikonfirmasi sekali dengan uji indeks basi di branch non-production) | pengaturan di dashboard, tidak ter-versi di repo |
| L2 — gerbang di repo | `wrangler.jsonc` → `"build": { "command": "node tools/build-price-index.js --check" }` | ter-versi; berlaku untuk deploy manual & deploy Workers Builds (terbukti menghentikan `wrangler deploy`) | ikut berjalan di `wrangler dev`; berjalan dua kali bila L1 juga dipasang (aman, cepat); dokumentasi menyebut Workers Builds "does not honor" Custom Builds sebagai build CI → jangan dijadikan satu-satunya gerbang |
| L3 — gerbang merge | GitHub Actions `node --test …` + `--check` pada PR ke `main`, dijadikan *required status check* | mencegah indeks basi masuk `main` (sumber deploy) & menjalankan seluruh test | belum ada workflow; perlu branch protection |
| L4 — sumber | penulis katalog #2–#5 memanggil `build-price-index.write()` setelah menulis (seperti `serve.js`) | memperkecil peluang lupa | perubahan kode tool; tidak menutup jalur git/manual |
| L5 — runtime | tetap cek sha256 di Worker (fail-closed 503) | pengaman terakhir | biaya CPU ±5 ms cold (§1.3) |

**Jawaban atas pertanyaan "`build.command` atau CI?"**: pakai keduanya, dengan **L1 (Workers Builds build command) sebagai gerbang utama dan L2 sebagai pelengkap** yang ter-versi. Bila harus memilih satu, pilih L1 + L3. `build.command` saja tidak cukup karena dokumentasi Cloudflare menyatakan Workers Builds tidak memakainya sebagai build CI, walaupun dalam praktik `wrangler deploy` menjalankannya. Isi build command harus `--check`, bukan rebuild.

**Keputusan CPU yang terkait** (bergantung paket):
- **Paid**: pertahankan L5.
- **Free**: L5 dan shadow legacy berisiko melewati 10 ms pada cold isolate. Opsi:
  - (i) upgrade ke Paid;
  - (ii) pindahkan jaminan kesegaran sepenuhnya ke L1–L3 lalu hapus sha runtime (versi katalog = `src.sha256` dari indeks yang sudah tervalidasi saat build);
  - (iii) matikan shadow legacy.
  
  Ketiganya perubahan yang butuh persetujuan.

---

## 5. Regresi & test

| Pemeriksaan | Hasil |
|---|---|
| `masterPrice` | tidak ada di `data/features.json` → OFF; bila nyala, server → 503 (diuji) |
| Browser baru diverifikasi server | ya — `tests/worker-order-c1.test.mjs`, E2E Tahap D (v4, verified, sha katalog) |
| Browser lama diterima sebagai legacy & unverified | ya — test memakai `track.js` asli `main`; E2E `/gv/a5a3a4f1…/v5/` |
| Indeks gagal/basi → 503 browser baru | ya — hilang, JSON rusak, bentuk rusak, basi, katalog tak terbaca, masterPrice (worker & lokal) |
| Tanpa fallback harga browser | ya — tidak ada jalur simpan c1 tanpa indeks; tes T4 (harga browser 1.000 + katalog gagal → 503, tidak tersimpan) |
| Snapshot lama tidak berubah | ya — baris D1 identik byte-per-byte setelah katalog & indeks diganti (2 test) |
| `products.json`, `pricing.json`, `features.json`, `wrangler.jsonc`, `worker/index.js` (`/api/t`), `track.js` | tidak berubah terhadap HEAD (`git diff --quiet`) |
| Customize Studio (`custom-spec.js`) & pembayaran (`pay.js`) | tidak berubah di Tahap D. Catatan: `pay.js` berubah di commit Tahap C (`aa7757e7`, sudah di branch) — data promo/zona/pasang dipindah ke `shared/checkout-rules.js`; diverifikasi identik dengan `main` (zona, biaya pasang, promo, ±1.230 perbandingan `promo()` → 0 beda; `pay()` stub sama persis) |
| `node tools/build-price-index.js --check` | cocok |
| Seluruh test (`node --test "tests/**/*.test.js" "tests/**/*.test.mjs"`) | **166 lulus, 0 gagal** |
| `data/private/funnel.json` | md5 tidak berubah (`7ecb66d7…`) |
| `main` | `a5a3a4f1` (tidak berubah); tidak ada file di-stage |

---

## 6. File yang berubah dalam audit ini
- `docs/server-price/tahap-d-final-review.md` (dokumen ini, baru). Tidak ada perubahan kode atau konfigurasi.
- Skrip ukur workerd hanya di scratchpad, tidak masuk repo.

## 7. Blocker yang masih terbuka
1. **BL1 (CPU)** — paket Cloudflare belum diketahui. Di paket Free, c1 cold (±9–14 ms di workerd mesin ini) dan legacy cold berisiko Error 1102. Perlu §1.4 langkah 1–3.
2. **Gerbang deploy indeks** — belum ada. Saat ini indeks basi bisa ter-deploy dan menghentikan checkout browser baru (503). Perlu keputusan §4 (L1 minimal).

Bukan blocker (risiko yang sudah tercatat di Tahap D): penulis katalog #2–#5 tanpa rebuild, nilai Lead CAPI legacy masih dari browser, ukuran/logam/penawaran/Customize belum diverifikasi server, zona ongkir belum dicocokkan kota, Purchase `/api/t`.

## 8. Keputusan
**READY FOR REVIEW** — kode Tahap D aman untuk di-review dan tidak mengubah perilaku production (enforcement OFF, browser lama tetap diterima, tanpa fallback harga browser, snapshot lama utuh, 166/166 test).
**HOLD untuk deploy / enforcement** sampai dua blocker di §7 ditutup: paket Cloudflare dikonfirmasi, dan gerbang deploy indeks (L1, idealnya + L2/L3) disetujui dan dipasang.
