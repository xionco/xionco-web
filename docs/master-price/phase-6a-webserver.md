# Phase 6A — Endpoint Master Price di xionco-webserver (18 Des 2026)

**Status: implementasi dan pengujian selesai. Patch DITERAPKAN ke working tree xionco-webserver (18 Des 2026) atas instruksi
eksplisit pengguna ("Terapkan langsung"), meskipun `AGENTS.md` meminta patch-style. Belum di-commit, belum di-push, belum di-deploy.**

Penerapan ke repo asli (branch `development`, HEAD `af530c64`, sebelumnya 0 perubahan):
- `git apply docs/master-price/webserver/master-price-endpoint.patch`: 2 file diubah (+10 baris), 4 file baru. Akhir baris CRLF,
  sama dengan file lain di repo.
- Di repo asli: `test/public-master-price.test.js` 19/19, `MP_MYSQL_ITEST=1 … public-master-price-mysql.test.js` 8/8
  (schema uji terhapus), suite penuh 3414 test / 42 gagal — **tidak ada kegagalan baru** (semua ada di baseline).
- Jalur ITCC dan shared code ITCC: 0 perubahan.
- `.env` / `.env.production` **tidak** diisi kunci: endpoint menjawab 503 "belum dikonfigurasi" sampai
  `PUBLIC_MASTER_PRICE_KEY_<ENV>` diisi.

Catatan riwayat — sebelum instruksi itu:

- `AGENTS.md` repo itu melarang AI agent mengubah file secara langsung: perubahan diberikan sebagai patch dan diterapkan setelah konfirmasi manual. Karena itu repo asli tidak diubah (`git status` 0, HEAD `af530c64`, branch `development`).
- Implementasi dan semua uji dijalankan di **salinan terisolasi** (`git archive HEAD`, `node_modules` repo asli dipakai baca-saja).
- Hasilnya satu patch: [`webserver/master-price-endpoint.patch`](webserver/master-price-endpoint.patch). `git apply --check` di repo asli: bersih.
- Tidak ada commit, push, deploy, perubahan harga, migrasi, atau aktivasi `masterPrice`. Production hanya dibaca (SELECT / SHOW).

```text
ITCC Scope Check:
- Task scope: NON-ITCC
- ITCC files modified: NO
- ITCC behavior modified: NO
- ITCC tests modified: NO
- Unrelated ITCC changes: NO
```

Jalur ITCC (AGENTS.md §10) dan shared code ITCC (`checkRole.js`, `authToken.js`, `connection.js`, `public/js/z*`) tidak berubah: 0 baris.

## 1. Audit arsitektur xionco-webserver

**Stack:** Express 5, ESM, mysql2 (pool), `node --test`.

**Routing:** `src/routers/index.js → registerRoutes(app)`. Router `/api` umum dipasang sesudah rute pelamar. Belum ada rute `/api/public/*`, jadi tidak ada konflik. Patch memasang `/api/public/master-price` **sebelum** router `/api` lain.

**Middleware global (`src/app.js`, sesuai urutan):**

| Middleware | Pengaruh ke endpoint |
|---|---|
| `trust proxy true` | Patch memakai alamat socket untuk batas permintaan, bukan `X-Forwarded-For` |
| `cors()` | Global, `*`. Tetap aman karena endpoint wajib kunci, dan kunci tidak ada di frontend |
| helmet CSP / `securityHeaders` | Tidak memengaruhi respons JSON |
| `pagarPeranInvestor` | Hanya halaman HTML |
| `gerbangLoginTulis` | Hanya penulisan; endpoint ini GET |
| `maintenanceGuard` | READ_ONLY: GET lolos. LOCKDOWN: jalur `/api` → **503 JSON, bukan redirect 302** |
| `readOnlyRoleGuard` | Hanya penulisan |

Dua catatan pada tabel di atas:
- Pada mode LOCKDOWN, worker menerima 503 dan menjalankan fail-closed. Tidak ada redirect yang bisa membawa kunci ke alamat lain.
- Middleware LOCALS memanggil `verifyAuthCookie` di setiap permintaan. Ini aman untuk permintaan tanpa cookie.

**Database:**
- `src/config/connection.js` menyediakan `queryPromise(1, …)` → pool db1 (`connectionLimit 50`).
- **Tidak ada timeout query**, dan `connectTimeout` mysql2 bawaan 10 detik.
- Fungsi itu meneruskan objek `{ sql, timeout }` apa adanya ke mysql2. Jadi timeout bisa dipasang di service baru tanpa mengubah `connection.js`, yang termasuk shared code.

**Autentikasi:**
- Pola layanan-ke-layanan yang sudah ada adalah kunci per environment di header, dibandingkan dengan `timingSafeEqual`. Contohnya `x-rekrutmen-key` = `REKRUTMEN_KANDIDAT_KEY_<ENV>`.
- Patch mengikuti pola yang sama: `x-master-price-key` = `PUBLIC_MASTER_PRICE_KEY_<LOCAL|BETA|PRODUCTION>`.

**Rate limit:** tidak ada library rate limit di repo. Patch memakai limiter kecil di memori.

**Patch dibanding repo aktual:**
- `src/routers/index.js` dan `.env.example` masih identik dengan basis patch (blob `4a0a6e3`, `3adc0a6`).
- Patch terpasang bersih di salinan.

**Temuan di luar scope (tidak diubah, dilaporkan):**
1. `src/config/connection.js` mencetak `DB_PASS` ke console setiap kali modul dimuat. Password ikut masuk ke log server, dan ke output test yang memuat modul itu.
2. `db/schema-parts/higsystem/databaseallitem.sql` tertinggal dari production: tidak punya kolom `hidden` dan `harga_*`. Uji MySQL memakai struktur production (`SHOW CREATE TABLE`).
3. ESLint tidak bisa jalan: paket `globals` yang diimpor `eslint.config.mjs` tidak ada di `node_modules`.
4. Suite repo sudah punya 44 test gagal sebelum perubahan apa pun, yaitu baseline salinan `af530c64`. Penyebabnya terkait environment dan waktu, misalnya pembanding git HEAD dan uji flash-sales.
5. Data production per 18 Des 2026:
   - `no` 685, 687, 688 ber-`price1 = "0"` dan tidak hidden;
   - 159–161 ber-`price1 NULL` dan hidden.
   - Endpoint tidak mengirim baris-baris ini, dan katalog XIONCO tidak memakainya.

## 2. File yang berubah (di patch; repo asli belum diubah)

| File | Status | Isi |
|---|---|---|
| `src/routers/publicmasterpricecode.js` | baru | Router GET; kunci, validasi, rate limit, `no-store`, 405 |
| `src/services/publicMasterPrice.js` | baru | Query berparameter `no, price1`; validasi `price1`; **timeout baru Phase 6A** |
| `src/routers/index.js` | +3 baris | Import dan mount `/api/public/master-price` sebelum `/api` |
| `.env.example` | +7 baris | `PUBLIC_MASTER_PRICE_KEY_LOCAL/BETA/PRODUCTION` dibiarkan kosong |
| `test/public-master-price.test.js` | baru | 19 unit/HTTP test (13 lama + 6 Phase 6A) |
| `test/public-master-price-mysql.test.js` | baru | 8 integration test MySQL sungguhan, opt-in `MP_MYSQL_ITEST=1` |

Total: 6 file, +701 baris, tanpa baris yang dihapus. File per bagian tetap tersedia di `docs/master-price/webserver/` untuk review.

Perubahan dibanding patch Phase 3:
- **Timeout database** (Tahap 3 #6). Ada dua lapis:
  - `QUERY_TIMEOUT_MS = 2500` (opsi `timeout` mysql2);
  - `DEADLINE_MS = 3000` (`Promise.race`), yang juga menutup waktu menunggu koneksi pool dan host database yang tidak terjangkau.
  - Keduanya lebih kecil dari timeout worker (4000 ms), jadi server selalu menjawab lebih dulu.
- **Kontrak tidak berubah:** semua kegagalan database tetap menjadi `500 { ok:false, error:"server" }`.

## 3. Kontrak API aktual

`GET /api/public/master-price?ids=69,70,…`, dengan header `x-master-price-key: <kunci>`.

| Status | Body | Kapan |
|---|---|---|
| 200 | `{ ok: true, items: [{ no, price1 }], at }` | `items` urut naik dan unik; hanya ID yang ada, tidak hidden, dan ber-`price1` bilangan bulat 1…999.999.999.999. `at` = ISO UTC. ID tidak ditemukan **tidak** dikirim (bukan error). |
| 400 | `{ ok:false, error }` | `ids` bukan 1–100 bilangan bulat positif dipisah koma, `ids` ganda, atau ada parameter lain |
| 401 | `{ ok:false, error:"kunci" }` | Kunci tidak ada atau salah |
| 405 | `{ ok:false, error:"metode" }` + `Allow: GET` | Metode selain GET |
| 429 | `{ ok:false, error }` + `Retry-After: 60` | Kunci salah > 20/menit per socket, atau kunci benar > 600/menit total |
| 503 | `{ ok:false, error:"belum dikonfigurasi" }` | Kunci server kosong atau < 32 karakter (endpoint mati, tidak terbuka untuk umum) |
| 500 | `{ ok:false, error:"server" }` | Database error, tidak tersedia, atau lewat batas waktu |

- Semua respons memakai `Cache-Control: no-store` dan `X-Content-Type-Options: nosniff`.
- `price1` disimpan sebagai TEXT. Hanya angka bulat yang diterima (spasi di tepi diabaikan). Desimal, pemisah ribuan, notasi ilmiah, `"0"`, kosong, dan NULL **ditolak**, bukan dibulatkan.
- Tidak ada kolom harga lain yang dipakai sebagai cadangan.
- Worker xionco-web membaca kontrak ini lewat `worker/master-price.js`. Test kontrak ada di kedua repo, dan `sync-int.mjs` lulus.

## 4. Autentikasi dan keamanan

- **Kunci:** wajib, ≥ 32 karakter, satu per environment. Dibandingkan timing-safe (hash SHA-256 → `timingSafeEqual`, panjang kunci tidak bocor). Kunci kosong → endpoint mati (503).
- **Kunci tidak ada di frontend.** Kunci hanya disimpan sebagai secret di worker Cloudflare (`MASTER_PRICE_KEY`) dan di env server. Tidak ada kunci di repo.
- **Log:**
  - hanya `[public-master-price] <kode error>`;
  - tanpa pesan error, SQL, alamat database, atau kunci;
  - sudah diuji, termasuk pesan error tiruan yang memuat `password=` dan alamat IP.
- **Tidak bisa membaca data lain:**
  - SQL tetap `SELECT no, price1 FROM databaseallitem WHERE no IN (?,…) AND (hidden IS NULL OR hidden <> 'true')`;
  - nilai ID hanya lewat parameter;
  - `ids` divalidasi sebelum query;
  - parameter lain ditolak (400);
  - tidak ada rute di bawah `/api/public/master-price/`.
- **Tidak menulis.** `CHECKSUM TABLE` sebelum dan sesudah semua permintaan sama, termasuk upaya injeksi (MySQL test).
- **Timeout dan kegagalan:** 2,5 / 3 detik → 500. Pool pulih sesudah timeout (diuji).
- **Redirect:**
  - Endpoint tidak pernah me-redirect, termasuk pada mode maintenance (LOCKDOWN → 503 JSON).
  - Worker memakai `redirect: 'manual'`, sehingga respons 3xx menjadi gagal dan kunci tidak terkirim ke alamat lain (Phase 5).
- **Batas permintaan:**
  - Kunci salah dihitung per alamat socket, sehingga `X-Forwarded-For` tidak bisa dipakai untuk mendapat kuota baru.
  - Di belakang reverse proxy, semua socket berasal dari proxy, sehingga batas kunci salah menjadi praktis global.
  - Itu tidak memblokir worker, karena kunci benar memakai limiter terpisah.

## 5. Hasil unit test dan integration test

| Suite | Hasil |
|---|---|
| `test/public-master-price.test.js` (salinan berpatch) | **19/19 lulus** |
| Uji mutasi: deadline dicabut | Test batas waktu **gagal**, terbukti menangkap regresi. Kode dipulihkan. |
| Suite penuh salinan berpatch | 3409 test: 3115 lulus, 42 gagal, 251 skip. **Semua 42 kegagalan sudah ada di baseline** (44). Selisihnya 2 test berbasis waktu yang di baseline gagal dan kini lulus. **Tidak ada kegagalan baru.** |
| `sync-int.mjs` (webserver berpatch → worker → katalog nyata) | **INTEGRASI LULUS** (9 kueri DB) |
| xionco-web | Tidak ada perubahan kode di Phase 6A. Suite tetap 204/204 (Phase sebelumnya). |

Cakupan wajib Tahap 4 → test:

| Kasus | Unit/HTTP | MySQL |
|---|---|---|
| `no` ditemukan / tidak ditemukan | ✓ | ✓ |
| `price1` sah / kosong / NULL / `"0"` / teks / desimal / ribuan | ✓ | ✓ |
| 100 ID (101 ditolak) | ✓ | ✓ |
| Input tidak sah dan injeksi | ✓ | ✓ (tabel utuh) |
| Tanpa kunci / kunci salah | ✓ | ✓ |
| Database tidak tersedia | ✓ (ECONNREFUSED, ENOTFOUND, POOL_CLOSED) | ✓ (host tidak dikenal dan tidak terjangkau) |
| Query timeout | ✓ (deadline + `PROTOCOL_SEQUENCE_TIMEOUT`) | ✓ (`LOCK TABLES … WRITE`) |
| Database mengembalikan error | ✓ | ✓ (`ER_NO_SUCH_TABLE`) |
| Kontrak respons xionco-web | ✓ (bentuk ketat) | ✓ |

## 6. Bukti pengujian MySQL

- **Server:** MySQL lokal (XAMPP, **MariaDB 10.4.32**). Production adalah **MySQL 8.4.10 (Percona)**: query-nya `SELECT … IN` sederhana, tetapi uji di 8.4 belum dilakukan, lihat blocker.
- **Isolasi:**
  - schema sementara `mp_itest_<waktu>`, dibuat dari kredensial `*_LOCAL`;
  - hanya pool db1 yang diarahkan ke schema itu;
  - schema **dihapus** di akhir (dicek: 0 schema uji tersisa);
  - tanpa migrasi.
- **Struktur tabel:** sama dengan production (`SHOW CREATE TABLE`, read-only). Baris berisi data sintetis yang meniru kasus nyata.
- **Hasil:** `MP_MYSQL_ITEST=1 node --test test/public-master-price-mysql.test.js` → **8/8 lulus**.

| Test | Durasi |
|---|---|
| ditemukan / tidak / hidden / `price1` tidak sah, tanpa penulisan | 545 ms (termasuk koneksi pertama) |
| 100 ID | 11 ms |
| injeksi dan input tidak sah, tabel utuh | 27 ms |
| tanpa kunci | 6 ms |
| `price1` diubah → langsung terbaca; hidden → hilang | 38 ms |
| tabel dikunci → 500 setelah **2,5 detik** (< 4 detik worker), pool pulih | 2.528 ms |
| tabel hilang → 500 `ER_NO_SUCH_TABLE`, pulih | 85 ms |
| host database tidak dikenal / tidak terjangkau → 500 < 4 detik | 10.038 ms* |

\* Respons 500 datang sebelum 4 detik (diasersi). Sisa waktunya adalah test yang menunggu percobaan koneksi mysql2 yang tertinggal (10 detik) selesai sebagai penolakan biasa. Ini membuktikan bahwa percobaan koneksi itu **tidak** menjadi `uncaughtException` yang bisa mematikan proses.

- Tanpa `MP_MYSQL_ITEST=1`, kedelapan test di-skip, sama seperti pola `DU_MYSQL_ITEST`.

## 7. Verifikasi integrasi dengan XIONCO web

**Lingkungan:**
- Endpoint **asli** (router + service + pool mysql2) di atas MySQL lokal, port 5390, NODE_ENV local.
- Worker XIONCO di workerd (`wrangler dev`, `masterPrice` hanya nyala di salinan uji).
- Halaman v5 asli di browser.
- Harness: [`e2e/webserver-mysql.mjs`](e2e/webserver-mysql.mjs).

**Data:**
- Struktur production, dengan baris `no` / `price1` / `hidden` dari snapshot 17 Des. Snapshot itu **identik dengan production 18 Des untuk ke-210 ID katalog**: `COUNT` 210 dan `SUM(CRC32(no:price1:hidden))` = 417876491058 di production maupun di snapshot.
- Ditambah baris kasus tepi production.
- Production tidak disentuh.

| # | Skenario | Hasil |
|---|---|---|
| 1 | Worker ↔ endpoint | `/api/master-price` untuk 210 ID → 209 harga. **0 beda** dengan production; 107 (hidden) tidak dikirim. |
| 2 | Harga per `higprodukID` | Seluruh harga halaman (187 produk, varian, dan sub-varian) cocok dengan hitungan Node dari data production (SHA-256 sama). Statistik halaman: `source network`, 209 ID, 342 simpul sama. |
| 3 | `price1` diubah di MySQL (NORA no 90: 957.000 → 1.100.000), edge kosong | Checkout yang dibuka sebelum perubahan → **409** dengan konfirmasi NORA 1.100.000, total 21.947.000 → 22.090.000, SOMNO Ivory 90 (terkunci) tetap → setujui → **200**, ID sama. D1: `master.prices {90: 1100000}`. Halaman yang dimuat ulang menampilkan 1.100.000 setelah cache browser kedaluwarsa. |
| 4 | Endpoint mati (port ditutup) | Tas NORA + SOMNO Ivory 90 → **503** dalam 2,2 detik, pesan "belum dapat diverifikasi", tas utuh, tanpa Lead |
| 5 | Endpoint hidup, database menggantung (tabel dikunci) | Kirim ulang ID sama → endpoint **500 setelah 2,5 detik** → worker **503**; tas utuh; log hanya `PROTOCOL_SEQUENCE_TIMEOUT` |
| 6 | Database pulih | Kirim ulang ID sama → **200** dalam 61 ms; tas kosong; 1 Lead |
| 7 | Endpoint mati, edge kosong, tas hanya SOMNO Ivory 90 (terkunci) | **200** dalam 65 ms; D1 `catalog.source static`, `master null` |

Penghitung endpoint selama E2E: 10 permintaan (200 ×8, 401 ×1 untuk cek tanpa kunci, 500 ×1 untuk timeout). Log tidak memuat kunci maupun password (dicek). Schema `mp_e2e_*` dihapus.

**Catatan propagasi:** sesudah `price1` berubah, ada dua lapis cache, dan keduanya berbasis TTL, bukan real-time:
- Verifikasi pesanan memakai harga baru setelah cache edge worker kedaluwarsa (≤ 10 menit).
- Tampilan halaman mengikuti setelah cache browser (`xionco.mp`) juga kedaluwarsa.

Total ±20 menit, sesuai desain Phase 3. Selama jeda itu, pembeli yang membuka halaman lama mendapat konfirmasi 409, bukan harga yang salah.

## 8. Blocker yang tersisa

1. ~~Menerapkan patch ke repo xionco-webserver~~ → **diterapkan ke working tree 18 Des 2026** (belum di-commit).
   Sisa: review tim webserver, lalu commit dan push dengan persetujuan terpisah.
2. **Uji di MySQL 8.4** (versi production), misalnya di server beta. Uji lokal memakai MariaDB 10.4.
3. **Kunci:**
   - `PUBLIC_MASTER_PRICE_KEY_PRODUCTION` (dan `_BETA`) di env server;
   - `MASTER_PRICE_URL` (https) dan secret `MASTER_PRICE_KEY` di Cloudflare, dengan nilai sama, ≥ 32 karakter;
   - tidak ditulis ke repo.
4. **Deploy webserver**, lalu cek endpoint dari worker beta / production dengan `masterPrice` masih mati.
5. Blocker Phase 6 lain tetap berlaku ([laporan-akhir.md](laporan-akhir.md) §4):
   - keputusan pemilik atas kunci teknis Phase 2;
   - paket Cloudflare / CPU;
   - gate deploy `--check`;
   - persetujuan commit, deploy, dan aktivasi.
6. Disarankan, di luar scope: hentikan pencetakan `DB_PASS` di `connection.js`, dan perbarui `db/schema-parts/higsystem/databaseallitem.sql`. Ini keputusan tim webserver.

## 9. Rekomendasi

- **READY FOR REVIEW** untuk patch endpoint dan test-nya:
  - tidak ada kegagalan baru di suite repo;
  - integrasi dengan worker XIONCO terbukti di atas MySQL sungguhan dengan data production.
- **Terpasang di working tree** xionco-webserver (belum di-commit). Commit, push, dan deploy menunggu persetujuan terpisah.
- **Aktivasi `masterPrice`: BLOCKED** sampai blocker 2–5 selesai.

## 10. Review AI di repo asli (21 Des 2026, lokal)

Atas permintaan pengguna, review dilakukan oleh AI, bukan tim webserver. Kode di working tree xionco-webserver dibaca ulang dan dicocokkan dengan kriteria Tahap 2–4. Hasilnya: **sesuai, tanpa temuan yang memblokir.**

Pengujian lokal:
- `test/public-master-price.test.js`: 19/19 lulus.
- `MP_MYSQL_ITEST=1 … public-master-price-mysql.test.js`: 8/8 lulus.
- **Uji lewat `src/app.js` penuh**, dengan semua middleware global:
  - tanpa `server.js`, sehingga tidak ada scheduler, worker, socket, WhatsApp, atau Meta Ads yang ikut berjalan;
  - kunci acak hanya ada di proses uji, tidak ditulis ke `.env`;
  - database: db1 lokal `xioncodatabases`, yang untuk 210 ID katalog identik dengan production (`SUM(CRC32)` 417876491058).
  - Hasilnya **27/27 lulus**:
    - 210 ID → 209 harga, sama persis dengan `price1` di DB (107 hidden dilewati);
    - tanpa kunci atau kunci salah → 401;
    - 10 variasi input tidak sah (termasuk injeksi, 101 ID, `ids` ganda/array, parameter tambahan) → 400;
    - ID tidak ada, hidden, atau ber-`price1` kosong/"0" tidak dikirim;
    - `no-store`, `nosniff`, tanpa `Set-Cookie`, tanpa `X-Powered-By`;
    - jalur di bawah endpoint → 404;
    - kunci tidak muncul di log aplikasi.

Catatan review (tidak memblokir):
1. Lewat aplikasi penuh, POST/PUT/DELETE/PATCH tanpa login dijawab **401 `UNAUTHENTICATED`** oleh `gerbangLoginTulis`, bukan 405 dari router. Ini tetap aman (tanpa harga). Kontrak 405 hanya terlihat untuk sesi yang sudah login.
2. Endpoint memakai pool db1 bersama (`connectionLimit 50`). Dampaknya ke aplikasi lain dibatasi oleh timeout 2,5 detik dan batas 600 permintaan/menit.
3. Di belakang reverse proxy, batas kunci salah (20/menit per socket) menjadi praktis global. Ini tidak memengaruhi worker, karena kunci benar memakai limiter sendiri.
4. Morgan (non-production) mencatat URL lengkap termasuk `ids`. Ini bukan data rahasia, dan kunci tidak tercatat.
5. Belum diuji: MySQL 8.4 (lokal MariaDB 10.4) dan mode maintenance LOCKDOWN secara langsung (diperiksa dari kode: `/api` → 503 JSON).
6. Di luar scope: `connection.js` mencetak `DB_PASS` saat start. Disarankan diperbaiki terpisah.
