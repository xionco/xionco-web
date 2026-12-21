# Pengujian Master Price — Phase 5 (18 Des 2026)

Cakupan: unit, integrasi, E2E browser, dan performa untuk sinkronisasi harga ([sinkronisasi.md](sinkronisasi.md), Phase 3)
dan verifikasi pesanan di server ([verifikasi-pesanan.md](verifikasi-pesanan.md), Phase 4).

Semua uji berjalan **lokal**:
- `data/features.json` asli tidak diubah. `masterPrice` hanya dinyalakan di salinan scratch dan di file sementara test.
- Tidak ada deploy dan tidak ada akses ke database produksi.
- Webserver diganti tiruan yang memakai **router dan service asli dari patch**, dengan data snapshot read-only 17 Des.

## 1. Temuan penting: bug Phase 3 yang hanya muncul di runtime Cloudflare

**Gejala.** Di workerd (runtime Cloudflare Workers, lewat `wrangler dev` 4.171), setiap `GET /api/master-price` yang tidak
kena cache menghasilkan **502 "server harga tidak terjangkau"**.

**Penyebab.** `fetch(..., { redirect: 'error' })` melempar TypeError: *"Invalid redirect value… To use "error", enable the
fetch_redirect_error compatibility flag."* Di Node (dipakai semua unit test), `'error'` didukung, sehingga test tetap lulus.

**Dampak bila terdeploy:**
- Harga master **tidak pernah** sampai ke browser. Situs diam-diam memakai harga statis.
- Dengan `masterPrice` nyala, **semua pesanan produk master ditolak 503**.

Tidak pernah terdeploy (tidak ada deploy).

**Perbaikan.** `redirect: 'manual'` di `worker/master-price.js`. Respons 3xx tidak diikuti, sehingga kunci tidak pernah terkirim
ke alamat lain, dan 3xx jatuh ke `!res.ok` → 502 (tidak di-cache). `wrangler.jsonc` tidak diubah (tanpa compatibility flag).

**Bukti:**

| Lingkungan | Hasil |
|---|---|
| workerd | Redirect 302 dari webserver → 502 `server harga 302`; tujuan redirect tidak pernah diminta (`followed: 0`). |
| Node | Hasil sama: 502, 1 permintaan. |
| Unit test | `redirect: 'manual'` dan 301/302/307/308 → 502, tidak di-cache. |

## 2. Unit dan integrasi

| Suite | Hasil |
|---|---|
| `node --test tests/*.test.js tests/*.test.mjs` (xionco-web) | **199/199 lulus** (Phase 4: 192) |
| `node tools/build-price-index.js --check` | Cocok dengan `products.json` |
| Test endpoint webserver (`test/public-master-price.test.js`, salinan webserver + patch) | 13/13 |
| Integrasi lintas repo `webserver/integration/sync-int.mjs` | LULUS (9 kueri DB) |
| Suite penuh webserver | Tidak diulang: file patch identik dengan Phase 3 (dicek `cmp`). Hasil Phase 3: 3400 test, 42 gagal, identik dengan baseline tanpa patch. |

Test baru di Phase 5 (7):
- `tests/order-master.test.mjs` (+2):
  - **Keranjang campuran** (produk, kit VAZRA, CUBIX, POEL Headboard + No-headboard yang dilebur, ukuran custom, penawaran) dengan **semua price1 naik 7%**. Angka server sama persis dengan `app.js` yang memakai harga baru. CUBIX tetap (tidak memakai price1). Item ukuran dan penawaran tetap `unverified`. Snapshot menyimpan tepat price1 yang dibutuhkan.
  - **Browser lama (jalur legacy)** saat fitur nyala: diterima dan ditandai legacy, tanpa permintaan price1, shadow dilewati.
- `tests/funnel-local-master.test.js` (+4, baru): server lokal `node tools/serve.js` dengan fitur nyala.
  - Harga master dipakai, dan cache dipakai bersama halaman katalog.
  - TTL 10 menit dihormati: harga lama berlaku sampai TTL habis, lalu 409.
  - Webserver mati → 503 tanpa simpan.
  - `MASTER_PRICE_CACHE=0` → setiap pesanan membaca price1 terbaru.
  - Fitur dinyalakan lewat env baru `XIONCO_FEATURES_FILE` (khusus test), bukan dengan mengubah `data/features.json`.
- `tests/worker-master-price.test.mjs` (+1): redirect tidak diikuti (lihat §1).

Catatan fixture: entri tas `{ id: 'poel-platform-bed-no-headrest' }` tidak valid, karena produk itu sudah dilebur ke `poel`.
Tas sungguhan memakai `poel` + varian `no-headboard` (tautan lama dialihkan lewat `XCN.MERGED`). Ini bukan bug.

## 3. E2E browser (worker asli di workerd + halaman v5 asli)

**Lingkungan:**
- Salinan situs dengan `masterPrice: true`.
- `wrangler dev` lokal (D1 lokal, cache edge lokal).
- Webserver tiruan (router asli patch) di `127.0.0.1:5390`.
- Browser bawaan Claude.
- Pembayaran tetap stub `not-configured`, tanpa provider.
- Script ada di [`e2e/`](e2e/).

| # | Skenario | Hasil |
|---|---|---|
| E1 | price1 diubah admin sebelum kunjungan (#69 KYRIOS +100.000, #90 NORA +50.000, #17 CAMEO terkunci +77.000) | Halaman: NORA **IDR 1.007.000**, KYRIOS Fabric 4.078.000, Faux 4.768.000 (base + add-on), CAMEO tetap 4.592.000/5.700.000 (terkunci). Status browser: 209 ID, `applied 33`, 3 permintaan berpotongan 100 ID. |
| E2 | Beli NORA → isi form → kirim | **200**, "Order saved" IDR 1.757.000. D1: `verified`, `catalog.source: master`, `d2/xpi2`, `master.prices: {90: 1007000}`, item `src: master`. Pesanan memakai cache edge yang sama: 0 kueri tambahan ke webserver. |
| E3 | Admin mengubah #90 → 1.057.000; edge kosong (kedaluwarsa atau data center lain); halaman masih memegang harga lama | **409** → UI: "Prices have changed…", NORA 1.007.000 → 1.057.000, total 1.757.000 → 1.807.000 → *Approve new prices & place order* → **200**. D1: total 1.807.000, `accepted.from: 1757000`. |
| E4a | Webserver mati + edge kosong, halaman memegang harga master | **503** `master_unavailable` → UI: "Prices cannot be verified right now. Your order has not been sent — please try again shortly." Tidak tersimpan. |
| E4b | Sama, tetapi keranjang hanya CAMEO (terkunci, tanpa price1) | **200**, `source: static`, `master: null`. Produk statis tetap bisa dipesan saat webserver mati. |
| E4c | Pengunjung baru saat webserver mati | Browser jatuh ke harga statis (NORA 957.000, error `HTTP 502`). Pesanan NORA **503**, pesan sama dengan E4a. |
| E5 | Webserver pulih, pembeli E4c mengirim ulang | **409** 957.000 → 1.057.000 → setujui → **200** (1.807.000). |
| — | Koneksi ke worker terputus saat kirim | UI: "Your order has not been saved yet. Check your connection and try again." Tidak ada pesanan ganda. |

Catatan UX untuk keputusan pemilik (E4a/E4c): saat webserver mati, pembeli tetap **melihat** harga statis, tetapi **tidak bisa
memesan** produk yang harganya dari master sampai webserver pulih. Pesannya jelas dan tidak ada pesanan salah harga. Alternatifnya
adalah menerima harga statis sebagai fallback, yang merupakan keputusan bisnis ([verifikasi-pesanan.md](verifikasi-pesanan.md) §8).

### 3.1 Keputusan fail-closed (18 Des 2026, worker state baru, edge kosong)

| Skenario | Hasil |
|---|---|
| Tas NORA + SOMNO Ivory 90 (terkunci), webserver mati | 503 + pesan "Harga belum dapat diverifikasi…"; `xv5_bag2` utuh; riwayat pesanan tidak bertambah; D1 0 baris; `xc_Lead` 0× |
| Selama gangguan admin mengubah NORA 957.000 → 1.100.000, lalu webserver pulih; klik kirim lagi | ID sama `XC-MXSO1FQUM48EVU` → 409; layar konfirmasi NORA 957.000 → 1.100.000, total 21.947.000 → 22.090.000; SOMNO tetap 20.240.000 |
| Setujui harga baru | ID sama → 200; D1: total 22.090.000, `master.prices {90: 1100000}`, `accepted.from 21947000`; tas kosong; `xc_Lead` 1× |
| Worker baru (edge kosong), webserver mati, tas hanya SOMNO Ivory 90 | 200; D1 `catalog.source 'static'`, `master null`. Pesanan tidak meminta `price1` (3 kueri ke webserver berasal dari halaman yang memuat harga tampilan, bukan dari pesanan). |

## 4. Performa dan beban

### 4.1 `/api/order` di workerd lokal

Wall clock dari klien, termasuk proxy wrangler dan D1 lokal, sehingga ini **batas atas**, bukan CPU Cloudflare.
Pesanan 3 item: KYRIOS Faux, NORA, dan kit VAZRA.

| | `masterPrice` mati | `masterPrice` nyala (run 1 / run 2) |
|---|---|---|
| Pesanan pertama setelah start (isolate baru) | 77 ms | 174 / 119 ms (termasuk 1 kueri ke webserver, cache MISS) |
| Pesanan kedua | 15 ms | 21 / 16 ms (0 kueri) |
| 40 pesanan berurutan p50 / p95 | 11,5 / 14,7 ms | 16,7 / 62,1 ms (run 1 bising) · **13,3 / 17,5 ms** |
| 30 pesanan bersamaan (wall) | 262 ms, semua 200 | 473 / 247 ms, semua 200, 0 kueri ke webserver |

Selisih warm sekitar **+2 ms per pesanan**.

CPU kode XIONCO (Node, Phase 4): view master cold 3–6 ms, warm 0,4–1,5 ms. CPU sebenarnya di Cloudflare tetap
harus diukur setelah deploy yang disetujui (Workers › Metrics › CPU time). Risiko paket Free (10 ms) dari Tahap D (BL1) tetap berlaku.

### 4.2 Lonjakan pengunjung saat cache kosong

Kondisi: 100 pengunjung bersamaan (300 permintaan) pada edge kosong.
- **9 kueri ke webserver**: 3 potongan × maksimal 3 MISS bersamaan, karena cache tidak menggabungkan permintaan yang sama.
- 100 pengunjung berikutnya: 0 kueri.
- Batas webserver 600/menit untuk worker jauh dari terlampaui.

Latensi sekitar 1,8 s pada uji ini adalah batas throughput workerd satu proses di mesin lokal, bukan angka Cloudflare.

### 4.3 Webserver lambat

| Tunda webserver | Hasil pesanan |
|---|---|
| 5 detik (> timeout worker 4 detik) | **503 setelah 4,3 detik**. Browser tidak punya timeout sendiri, jadi pembeli melihat pesan "belum dapat diverifikasi". |
| 1,5 detik | 200 dalam 1,56 detik (MISS). Berikutnya HIT 22 ms. |

### 4.4 Browser

- 3 permintaan harga master paralel: ±30–35 ms (lokal, HIT).
- `XMP.apply` untuk 188 produk: ±1,7 ms.
- Sumber harga terlihat di `XVDB.masterPrice()`.

## 5. Yang belum bisa diuji dari sesi ini

- **CPU dan latensi di Cloudflare sungguhan:** butuh deploy, belum disetujui.
- **Webserver dengan MySQL sungguhan:** suite MySQL webserver dilewati tanpa `DU_MYSQL_ITEST=1`. Query di service sudah diuji dengan tiruan, dan bentuk tabel sudah dicek read-only di Phase 1.
- **Cache edge lintas data center:** perilakunya disimulasikan dengan me-restart worker (edge kosong).
- **Purge cache saat admin mengubah harga:** tidak ada di desain (propagasi ±20 menit).

## 6. Menjalankan ulang E2E

1. Pasang patch di salinan webserver (lihat [sinkronisasi.md](sinkronisasi.md) §3).
2. Buat file kunci uji, minimal 32 karakter, di luar repo.
3. Jalankan webserver tiruan: `node docs/master-price/e2e/upstream.mjs <folder-webserver-berpatch> docs/master-price/data/master-price1-2026-12-17.json <file-kunci>`
   - port 5390: endpoint publik;
   - port 5391: kontrol uji, misalnya `?set=90:1057000`, `?down=1`, `?delay=5000`, `?reset=1`.
4. Siapkan salinan situs **di luar repo**:
   - `data/features.json` dengan `"masterPrice": true`;
   - `wrangler.e2e.jsonc` dari `e2e/`;
   - `.dev.vars` berisi `MASTER_PRICE_URL=http://127.0.0.1:5390/api/public/master-price` dan `MASTER_PRICE_KEY=<isi file kunci>`;
   - `.dev.vars` dan `wrangler.e2e.jsonc` ditambahkan ke `.assetsignore`.
5. Jalankan worker: `npx wrangler dev -c wrangler.e2e.jsonc --local --port 8787 --persist-to <folder-state>`.
   - Gunakan folder state baru untuk edge kosong.
   - Pakai `127.0.0.1`, bukan `localhost`, karena `localhost` di workerd mengarah ke IPv6.
   - Pastikan hanya **satu** worker mendengarkan port 8787. Di Windows dua proses bisa sama-sama bind dan permintaan jatuh ke worker lama.
6. Jalankan uji:
   - browser: `http://127.0.0.1:8787/v5/`;
   - performa: `node docs/master-price/e2e/perf.mjs cold|warm|stampede|slow <folder-xionco-web>`.
