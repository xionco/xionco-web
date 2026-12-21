# Sinkronisasi otomatis Master Price (Phase 3, 18 Des 2026)

Lanjutan dari [reconciliation-report.md](reconciliation-report.md) (Phase 1) dan [aturan-harga.md](aturan-harga.md) (Phase 2).

**Status: kode siap dan teruji, belum aktif.** Patch webserver belum diterapkan, `MASTER_PRICE_URL` dan kunci belum diisi,
dan `masterPrice` tetap mati. Tidak ada commit, push, deploy, atau perubahan konfigurasi production. Harga yang
dilihat pengunjung tidak berubah.

## 1. Alur

```
Admin ubah price1                    xionco-webserver                       Cloudflare Worker xionco-web          Browser (v5)
/editdatabase/higproduk  ──►  databaseallitem.price1 (db1)
                              GET /api/public/master-price?ids=…  ◄──  GET /api/master-price?ids=…  ◄──  shared/master-price.js
                              • kunci wajib (header)                     • cache edge 10 mnt per set ID           • cache localStorage 10 mnt
                              • no, price1 saja; hidden tidak dikirim    • validasi respons ketat                 • batch ≤ 100 ID, timeout 2,5 dtk
                              • no-store                                 • error tidak di-cache, no-store ke     • gagal → harga statis
                                                                           browser                                • shared/price-calc.js (aturan Phase 2)
```

Setelah browser menerima harga, `XPC.applyProduct` menghitung harga akhir per aturan: `base` = price1,
`addon` = price1 + priceAdd, `derived` = Final dasar + priceAdd, `locked`/`static` = harga statis. Listing, detail,
tas, dan checkout memakai katalog yang sama (`XVDB.activeProducts()`).

## 2. Waktu propagasi (bukan real-time)

Mekanismenya **TTL cache, bukan push**. Belum ada jalur dari webserver untuk membersihkan cache Cloudflare.

| Lapisan | Lama | Catatan |
|---|---|---|
| Webserver | 0 | Selalu membaca database, `Cache-Control: no-store` |
| Worker (`caches.default`) | ≤ 10 menit | Per data center Cloudflare dan per set ID (situs meminta 3 set: 210 ID / 100) |
| Browser (`localStorage xionco.mp`) | ≤ 10 menit | Respons worker ke browser sekarang `no-store`, jadi tidak ada lapisan cache HTTP ketiga |
| **Terburuk** | **± 20 menit** | Pengunjung yang memuat halaman tepat sebelum cache worker habis |

Simulasi integrasi (§4) menunjukkan:
- Harga baru belum terlihat pada t = 5 menit (cache perangkat) dan t = 9 menit 59 detik (cache worker).
- Pengunjung yang memuat halaman pada t = 9 menit 59 detik baru melihat harga baru pada t = 20 menit.

Konsekuensi:
- Selama ≤ 20 menit, pengunjung berbeda bisa melihat harga lama atau baru.
- Tiga set ID di-cache terpisah, jadi produk berbeda bisa berganti harga pada waktu yang sedikit berbeda.
- Perubahan price1 lebih dari 50% dari harga statis ditahan oleh pengaman (`kept`) dan tetap memakai harga statis
  sampai `products.json` disamakan.
- Item yang disembunyikan (`hidden = 'true'`, misalnya #107 RHOMBIO HIGH) tidak dikirim, jadi simpulnya memakai harga statis.

## 3. Perubahan Phase 3

### xionco-webserver — patch di [`webserver/`](webserver/), **belum diterapkan**

Repo xionco-webserver tidak saya ubah. `AGENTS.md` di sana meminta perubahan dalam bentuk patch untuk ditinjau manual.

| File | Isi |
|---|---|
| `src/services/publicMasterPrice.js` | Hanya `no, price1`; `AND (hidden IS NULL OR hidden <> 'true')`; `toPrice` menerima bilangan bulat saja (desimal / teks ditolak, tidak dibulatkan; 17 Des: 380/383 bulat, 3 kosong, 0 desimal); baris ganda diabaikan; hasil bukan daftar → error |
| `src/routers/publicmasterpricecode.js` | Kunci **wajib** `PUBLIC_MASTER_PRICE_KEY_<LOCAL\|BETA\|PRODUCTION>` (≥ 32 karakter, konvensi `src/config/env.js`); kosong → 503, salah → 401. Kunci salah dibatasi per alamat socket (bukan `X-Forwarded-For`, yang bisa dipalsukan karena `trust proxy: true`). Permintaan berkunci dibatasi 600/menit. Semua respons `no-store`. Log error hanya kode. |
| `routers-index.patch` | Rute `/api/public/master-price` sebelum router `/api` lain |
| `env-example.patch` | Dokumentasi tiga variabel kunci di `.env.example` |
| `test/public-master-price.test.js` | 13 test |
| `integration/sync-int.mjs` | Uji integrasi lintas repo (§4) |

Cara menerapkan (dari root xionco-webserver, setelah review):

```
cp <xionco-web>/docs/master-price/webserver/src/services/publicMasterPrice.js      src/services/
cp <xionco-web>/docs/master-price/webserver/src/routers/publicmasterpricecode.js   src/routers/
cp <xionco-web>/docs/master-price/webserver/test/public-master-price.test.js       test/
git apply <xionco-web>/docs/master-price/webserver/routers-index.patch
git apply <xionco-web>/docs/master-price/webserver/env-example.patch
npm test
```

Lalu isi `PUBLIC_MASTER_PRICE_KEY_PRODUCTION` (`openssl rand -hex 32`) di `.env` server, **bukan** di repo.

### xionco-web

| File | Perubahan |
|---|---|
| `worker/master-price.js` | Phase 5: `redirect: 'manual'` (sebelumnya `'error'`, yang di Cloudflare Workers tanpa flag `fetch_redirect_error` melempar TypeError → semua permintaan 502; ditemukan uji E2E workerd, lihat [pengujian.md](pengujian.md) §1). `MASTER_PRICE_KEY` wajib (≥ 32 karakter, selain itu 503); `MASTER_PRICE_URL` tidak boleh berisi query; `no` ganda / item bukan objek → seluruh respons ditolak (502); respons ke browser `no-store`, salinan edge `max-age=600`; HIT juga `no-store` |
| `tools/serve.js` | Cache memori yang meniru `caches.default` (TTL sama) → perilaku lokal = production; `MASTER_PRICE_CACHE=0` untuk uji tanpa cache |
| `tests/worker-master-price.test.mjs` | Kunci wajib, `no` ganda, 401/503 upstream, `no-store`, cache kedaluwarsa (599 dtk HIT harga lama → 600 dtk MISS harga baru) |

### Price index (`data/price-index.json`)

- Indeks ini hanya katalog **statis** untuk verifikasi pesanan di server (Tahap D). Belum ada indeks Master Price yang
  disimpan; harga master diambil langsung lewat worker dengan TTL.
- Pencegahan indeks basi sudah ada:
  - Worker menolak pesanan (`index_stale`, 503) bila sha256 `products.json` ≠ indeks.
  - `node tools/build-price-index.js --check` keluar dengan kode 1.
  - `tests/price-index.test.js` gagal.
  - `tools/serve.js` membangun ulang indeks setelah Developer Settings menyimpan katalog.
- Menjadikan `--check` sebagai gate build Cloudflare memerlukan perubahan perintah build di dashboard / `wrangler.jsonc`.
  Itu konfigurasi production, jadi masih menunggu keputusan Anda.

## 4. Hasil uji

| Uji | Hasil |
|---|---|
| xionco-web `node --test tests/*.test.js tests/*.test.mjs` | **178/178 lulus** |
| Endpoint webserver (`test/public-master-price.test.js`, di salinan webserver yang dipasangi patch) | **13/13 lulus** |
| Seluruh test webserver: tanpa patch vs dengan patch | 3.387 → 3.400 test; gagal 42 → 42, **daftar identik** (kegagalan lama: flash-sale API, ITCC SQL, Form Add Item; tidak terkait) |
| `src/routers/index.js` dimuat dengan patch | OK |
| `git apply --check` kedua patch ke `development` (af530c64) | Bersih |
| Integrasi lintas repo (`sync-int.mjs`: webserver patch → worker → klien → 188 produk aktif nyata, DB tiruan dari snapshot 17 Des) | **Lulus** |

Rincian uji integrasi:
- **Awal.** 210 ID diminta dan 209 diterima (#107 hidden tidak dikirim). 0 harga berubah, 0 anomali.
- **Perubahan `price1`.** #90 NORA +50.000, #69 KYRIOS +100.000, dan #17 (terkunci, CAMEO) +77.000.
  - Pada 20 menit, 34 simpul berubah: base, add-on, turunan Elite / Seperti foto, dan listing.
  - Selisihnya hanya +100.000 dan +50.000.
  - Simpul terkunci tidak berubah, dan `was` tidak berubah.
- **Kegagalan.** Kunci worker salah (401), database webserver mati (500), webserver tidak terjangkau, dan
  `MASTER_PRICE_URL` kosong → semuanya memakai harga statis, dengan 0 perubahan dan tidak pernah 0.

Belum diuji:
- Cloudflare sungguhan: `caches.default` hanya aktif di domain kustom, dan CPU / latensi worker.
- Webserver di server sungguhan dengan MySQL dan reverse proxy-nya.
- E2E browser dan pengukuran performa (Phase 5).

## 5. Blocker sebelum aktivasi (Phase 6)

1. **Verifikasi pesanan di server dengan Master Price** — selesai di kode (Phase 4, [verifikasi-pesanan.md](verifikasi-pesanan.md)), belum aktif. Catatan lama:
   - Bila `masterPrice` dinyalakan sekarang, `/api/order` menolak semua pesanan baru (503 `verify_unavailable`), sesuai desain Tahap D.
   - Phase 4 harus menghitung ulang harga dengan aturan yang sama di worker dan menyimpan snapshot harga.
2. **Patch webserver** perlu direview, diterapkan, dan di-deploy oleh tim webserver.
3. **Kunci dan alamat:**
   - `PUBLIC_MASTER_PRICE_KEY_PRODUCTION` di `.env` server.
   - `MASTER_PRICE_URL` (https) dan secret `MASTER_PRICE_KEY` di Cloudflare › Workers › xionco-web, dengan nilai yang sama.
4. **Keputusan pemilik** atas kunci teknis Phase 2 ([aturan-harga.md](aturan-harga.md) §2, terutama SOMNO Ivory dan ×1,15).
5. **Gate deploy** `--check` dan **paket Cloudflare** (CPU), yang masih menunggu keputusan.
6. **Propagasi ± 20 menit:** apakah dapat diterima, atau perlu purge cache dari webserver (butuh token API Cloudflare, scope baru).

## 6. Temuan di luar scope (tidak diubah)

- `xionco-webserver/src/config/connection.js` mencetak `DB_PASS` ke log saat start (sudah dicatat 16 Des).
- File `.env` dan `.env.production` di xionco-webserver **ter-track di git** (`git ls-files`), sehingga kredensial database
  ada di riwayat repo. Disarankan dikeluarkan dari git dan kredensialnya dirotasi; keputusan ini ada di tim webserver.
