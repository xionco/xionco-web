# Tahap C.1 — Production Readiness Audit: Master Price Integration (17-12-2026)

Audit saja: tidak ada perubahan kode production, harga, `pricing.json`, Customize Studio, `/api/order`, worker, D1, konfigurasi
Cloudflare, atau Meta Ads. Satu-satunya tambahan adalah file test bukti audit `tests/readiness-c1.test.mjs`.

**Kode yang diaudit**
- Commit `aa7757e7` di branch `feat/price-integration-webserver`, sudah di-push ke `origin/feat/...`, berisi seluruh Tahap A–C.
- `main` (`a5a3a4f1`) masih memakai alur lama (sebelum Tahap A).
- Status deploy branch ini di Cloudflare tidak bisa dipastikan dari repo.

---

## 1. Ringkasan kesiapan

**Keputusan: READY WITH CONDITIONS.** Tahap D boleh dimulai, tetapi enforcement baru boleh diaktifkan setelah blocker di §8 ditutup.

**Yang sudah kuat**
- Server menghitung ulang setiap pesanan `c1` dari katalog publish dengan formula yang sama dengan browser. Paritas terbukti untuk >1.500 node varian, semua kombinasi kit, semua kombinasi CUBIX, dan 400 keranjang acak.
- Perubahan harga dikembalikan sebagai 409 `price_changed` dengan rincian terbaru. Pembeli harus menyetujuinya; tidak ada kirim ulang otomatis.
- Penulisan pesanan idempoten (`ON CONFLICT DO NOTHING`), dan race dua kiriman identik terbukti aman: satu 200 dan satu 409 `mine`.
- D1 error menghasilkan 500 tanpa Lead, lalu browser mengulang dengan ID yang sama.
- Pesanan lama tidak berubah ketika katalog diperbarui.
- Lead Pixel dan CAPI terkirim sekali dengan `event_id` yang sama, setelah server mengonfirmasi.

**Yang belum aman untuk enforcement**
- Jenis item "belum terverifikasi" masih **dinyatakan sendiri oleh browser** (T2).
- `sel` tidak terikat ke item yang disimpan (T3).
- Payload lama masih diterima tanpa verifikasi (T1).
- Saat katalog gagal dimuat, server fail-open (T4).
- `/api/t` menerima Purchase palsu (T6).
- Biaya CPU cold path (±18–27 ms) melebihi batas paket Free (10 ms), sedangkan paket akun belum diketahui.
- Browser lama di `main` tidak membaca respons server, sehingga menolak payload lama = **pesanan hilang tanpa disadari pembeli**.

**Konteks risiko saat ini**
- Situs v5 masih bertanda prototipe (`_headers`: `X-Robots-Tag: noindex`).
- `XPAY.pay` masih stub (`not-configured`). Belum ada uang yang bergerak lewat checkout ini.
- Pembayaran diselesaikan lewat WhatsApp oleh tim.

## 2. Temuan berdasarkan tingkat risiko

Kolom "Bukti" menunjuk ke test di `tests/readiness-c1.test.mjs` (R) atau test Tahap C (C).

| # | Risiko | Temuan | Bukti |
|---|---|---|---|
| T1 | **Tinggi** | Payload tanpa `ver` (jalur Tahap B) diterima dengan total browser apa pun, termasuk harga 1.000. Total tersimpan apa adanya, dan Lead CAPI memakai nilai itu. Ketidakcocokan hanya tercatat sebagai shadow `mismatch`. | R "TEMUAN T1" |
| T2 | **Tinggi** | Status unverified ditentukan oleh `sel` kiriman browser. Produk katalog bisa diberi harga bebas (termasuk 0) dengan cara: (a) mengklaim `sel.t = 'custom'`, (b) menambah `sel.pc` tanpa perubahan ukuran, atau (c) mengklaim `sel.t = 'quote'` dengan kode sembarang. Server menerimanya sebagai `partial`, dan `total` kolom = angka browser. | R "TEMUAN T2" |
| T3 | **Tinggi** | `sel.pid` tidak dicocokkan dengan `items[].id`, `name`, atau `variant`. Server memverifikasi harga produk murah (Cameo), sementara yang tersimpan untuk tim tertulis Kyrios. Label yang dibaca tim berasal dari browser. | R "TEMUAN T3" |
| T4 | Sedang | Jika `products.json` gagal dimuat, semua item menjadi `unverified` dan pesanan diterima dengan harga browser. `masterPrice` ON berperilaku sama (semua `masterPrice`). Untuk shadow ini disengaja, tetapi untuk enforcement tidak boleh. | R "TEMUAN T4", C order-verify |
| T5 | Sedang | Wilayah ongkir dipilih browser dan tidak dicocokkan dengan kota/alamat (contoh: Jayapura dengan zona Jabodetabek tetap `verified`). `expect.shipping = null` juga sah untuk zona tak dikenal. | R "TEMUAN T5" |
| T6 | **Tinggi** (data iklan) | `/api/t` menerima `Purchase` dan `Lead` dari klien mana pun, termasuk tanpa header Origin (curl), lalu meneruskan `value` browser ke CAPI. Satu-satunya pagar adalah cek Origin, dan itu hanya berlaku bila header dikirim. | R "TEMUAN T6" |
| T7 | **Tinggi** (saat enforcement) | Browser lama (`main`, `a5a3a4f1`) menampilkan "Pesanan tersimpan", menyimpan riwayat, mengosongkan tas, dan menembak Pixel Lead **sebelum** dan **tanpa membaca** respons server. Jika payload lama ditolak, pesanan hilang dari D1 sementara pembeli mengira sudah tersimpan. | baca kode `a5a3a4f1` (`coPlace`, `track.js order()`) |
| T8 | Sedang | Generator ID lama (`XC-` + base36 milidetik, tanpa bagian acak) di `main` bisa bentrok pada milidetik yang sama. Server menjawab 409, tetapi browser lama mengabaikannya, sehingga pesanan kedua hilang diam-diam. Ini risiko yang sudah ada di production sekarang, bukan regresi. | kode `a5a3a4f1` + test ID Tahap C |
| T9 | Sedang | `XPAY.pay(order)` berjalan **sebelum** verifikasi server, dengan total browser. Sekarang aman karena stub, tetapi begitu gateway dipasang, tagihan bisa dibuat dengan harga yang belum diverifikasi. | `v5/js/app.js` `coPlace` |
| T10 | Sedang | Snapshot tidak mencatat versi katalog. `verify.catalog = doc.updated`, sedangkan `products.json` tidak punya `updated`, sehingga nilainya selalu `null`. Harga dasar dan tambahan per item juga tidak disimpan. | R "snapshot" |
| T11 | Sedang | Harga penawaran dihitung ulang oleh server penawaran (`pub/q/CODE/order`, xionco-webserver) dari browser, sebelum `/api/order`. `/api/order` tidak memeriksa `code`/`ref` ke server penawaran. Jika `/api/order` kemudian 409 atau gagal, efek samping `pub/q/.../order` di server penawaran belum diaudit (repo lain). | `coPay` |
| T12 | Rendah–Sedang | Tidak ada rate limit di `/api/order` dan `/api/t`, sehingga D1 bisa dibanjiri tulisan pesanan atau event. | `worker/funnel.js` |
| T13 | Rendah | Batas body `/api/order` 40.000 byte. Pesanan 59 item ≈ 10 KB, jadi keranjang Customize dengan `cfg` besar atau 200 item bisa terkena 413. | ukuran payload |
| T14 | Rendah | Respons 409 `duplikat mine` mengembalikan `ref`, `verify`, `value`, dan `eid`, tetapi hanya jika `id` + `vid` + `ref` + isi item persis sama. Peluang disalahgunakan kecil. | C worker-order-c1 |
| T15 | Rendah | Cache katalog di isolate berlaku 5 menit. Setelah TTL habis, isolate yang hangat membaca dan menyiapkan ulang katalog (±11–15 ms CPU, lihat §4). | `catalogOf` |

**Perilaku yang sudah benar** (dikunci test)
- Promo dihitung ulang server; kode palsu → `{ok:false}`.
- Biaya pasang dan ongkir diambil dari `checkout-rules.js`.
- Qty divalidasi (bilangan bulat 1–999).
- `status` dari browser diabaikan.
- Duplikat ID dipisah dari konflik harga.
- Lead `partial` tanpa `value`.
- Saat katalog di halaman basi (fallback `catalog.js`, atau edit Developer Settings di localStorage), server menjawab 409 yang aman, bukan diterima.

## 3. Jalur checkout yang masih bisa melewati verifikasi

| Jalur | Cara | Dampak saat ini | Penutupan di Tahap D |
|---|---|---|---|
| B1 | POST `/api/order` tanpa `ver` (payload Tahap B) | total bebas, Lead bernilai bebas | Lihat §7 butir 4: jangan ditolak mentah karena T7; tandai `legacy`, tanpa Lead `value`, wajib konfirmasi tim |
| B2 | `sel.t = 'custom'` / `'quote'` untuk produk katalog | item harga bebas, `partial` | Jenis item diturunkan server dari ID: `cz-*` → custom, `q-*` + kode → quote, `cbx-*` → cubix, ID katalog → product/kit |
| B3 | `sel.pc` tanpa perubahan nyata | harga bebas, `partial` (`dims`) | `pc` dengan w=w0, d=d0, metal=metal0 diperlakukan sebagai produk biasa; w0/d0 dari tabel server |
| B4 | `sel.pid` ≠ `items[].id` | harga produk lain dengan label produk mahal | Tolak jika tidak sama; `name`/`variant` yang disimpan untuk tim dibuat server dari katalog |
| B5 | Katalog gagal dimuat atau `masterPrice` ON | semua item unverified | Fail-closed: 503 `verify_unavailable`, browser mengulang; `masterPrice` harus dihitung server (Tahap F) |
| B6 | Zona ongkir murah dengan alamat jauh | ongkir lebih murah | Cocokkan kota/kode pos dengan zona, atau ongkir final dikonfirmasi tim |
| B7 | Penawaran tanpa cek server penawaran | harga penawaran dari browser | Lookup server-ke-server berdasarkan `code` + `ref` (butuh endpoint di xionco-webserver: di luar repo ini) |
| B8 | `XPAY.pay` sebelum verifikasi | belum ada (stub) | Urutan: `/api/order` (server menetapkan total) → buat tagihan dari total dan ID server |

**Tidak bisa dilewati:** angka promo, ongkir per zona, biaya pasang, subtotal, diskon, total, qty, ID (pola server), dan status.

## 4. Hasil audit CPU dan performa

**Batas aktual**

Sumber: dokumentasi Cloudflare, `developers.cloudflare.com/workers/platform/limits/` dan `.../wrangler/configuration/` bagian Limits.

| Item | Free | Paid (Standard) |
|---|---|---|
| CPU per request HTTP | **10 ms** | default **30 s**, maks 5 menit (`limits.cpu_ms`) |
| Memori per isolate | 128 MB | 128 MB |
| Startup (evaluasi global scope) | 1 s | 1 s |
| Subrequest per invocation | 50 | 10.000 |

Catatan dari dokumentasi:
- Menunggu I/O (`fetch`, query database) **tidak** dihitung sebagai CPU.
- `limits` hanya berlaku pada Standard usage model dan tidak ditegakkan di pengembangan lokal.
- Ada "flexibility" untuk pelanggaran yang jarang. Pelanggaran yang konsisten menghasilkan Error 1102 `exceededCpu`.
- Dokumentasi tidak menyebut apakah CPU di `waitUntil()` ikut dihitung.

**Konfigurasi repo:** `wrangler.jsonc` tidak memiliki `limits` maupun `usage_model`. Batasnya ditentukan oleh **paket akun**, yang tidak tercatat di repo. Ini harus dicek di dashboard Cloudflare (Workers & Pages → Plans). Saya tidak mengasumsikannya.

**Pengukuran**
- Lingkungan: Node 22 (V8, mesin yang sama dengan workerd) di mesin pengembang.
- Metode: 5 proses baru (proses baru ≈ isolate dingin), 3 pesanan (1, 5, dan 59 item).
- Angka ini indikatif. Konfirmasi di Cloudflare melalui Workers Observability `cpuTime` pada versi preview.

| Langkah (jalur `/api/order` `c1`) | Dingin (per isolate) | Hangat |
|---|---|---|
| `fetch` `products.json` via ASSETS | I/O, bukan CPU | — |
| `JSON.parse` 1,19 MB (709 KB minified, 204 produk) | 5,9–9,9 ms | 3,7–4,8 ms (saat TTL 5 menit habis) |
| `XOC.prepare` (normalisasi, 187 produk aktif) | 11,1–16,1 ms | 7,6–10,1 ms (saat TTL habis) |
| `validate` + `check` pesanan | 0,7–1,0 ms (request pertama) | p50 0,017 ms · p99 0,24–0,40 ms |
| **Total CPU request pertama per isolate** | **≈ 18–27 ms** | ≈ 0,02 ms; ≈ 11–15 ms setiap 5 menit |
| Evaluasi modul `shared/*` | 8–17 ms di Node (termasuk baca disk); di worker termasuk startup (batas 1 s) | — |

**Memori**
- Katalog siap hitung ≈ 5,1 MB heap; ≈ 6–7,4 MB setelah GC; RSS proses 74 MB (Node).
- Aman terhadap batas 128 MB.
- Satu produk (`eorde`) sendirian berukuran 152 KB dari 709 KB.

**Kesimpulan CPU**
- Jika akun **Free**: request `/api/order` pertama di setiap isolate (dan setiap 5 menit) melebihi 10 ms sebanyak 2–3×. Dengan "flexibility", pelanggaran yang jarang mungkin lolos, tetapi tidak dijamin.
- Jika melanggar, pesanan tidak tersimpan (1102). Browser Tahap C menampilkan "belum tersimpan" dan mengulang dengan ID yang sama, jadi tidak ada pesanan hilang. Browser lama (T7) akan kehilangan pesanan.
- Jalur shadow Tahap B memakai biaya yang sama di dalam `waitUntil`.
- Jika akun **Paid**: biaya ini sangat jauh dari 30 s.

**Rekomendasi optimasi** (tanpa mengubah implementasi sekarang)
1. **Indeks harga ringkas saat build**: id → harga, varian `key`, sub `label` → harga, ditambah penanda kit dan CUBIX.
   - Uji coba: **47 KB, parse 0,63 ms**, dibanding 709 KB dan ±20 ms.
   - Dibuat oleh `tools/` dari `XOC.prepare` (formula tidak berubah), dibundel ke worker atau disajikan sebagai aset.
   - Disertai test paritas indeks ↔ `XOC.prepare` untuk setiap node.
2. Kunci cache dengan **hash katalog** (ditulis saat build), bukan TTL 5 menit. Parse ulang hanya terjadi saat versi berubah.
3. Hash yang sama dipakai sebagai versi katalog di snapshot (menutup T10).
4. Jika akun Paid, tetapkan `limits.cpu_ms` eksplisit (mis. 200) sebagai pagar. Ini perubahan konfigurasi dan butuh persetujuan.
5. Ukur di versi preview Cloudflare sebelum enforcement: `cpuTime` p99 untuk `/api/order` dingin dan hangat.

## 5. Klasifikasi item partial

| Jenis | Bisa dihitung server? | Masih dari browser | Harus dari server | Masuk Tahap D? | Risiko jika dipaksakan |
|---|---|---|---|---|---|
| **Produk katalog + varian (termasuk Elite Fabric / Elite Faux Leather)** | **Ya**, sudah `verified` (`masterPrice` OFF). Elite = varian biasa (mis. Kyrios Elite Fabric 4.228.000, Elite Faux leather 4.993.000). `priceAdd`/`priceFrom`/`auto` hanya dipakai saat `masterPrice` ON. | pilihan (`pid`, `vk`, `sl`), qty | harga, label varian | **Ya** | Rendah. Saat `masterPrice` ON, semua item menjadi `masterPrice` unverified: harga Elite = HIG + `priceAdd` butuh sumber master yang sama di server (Tahap F). |
| **Kit VAZRA** | **Ya** (rel 0/50/100, soket EU/USB 0–10, `kitCur`) | konfigurasi | harga | **Ya** | Rendah. Batas `KIT_MAX` harus tetap sama di kedua sisi (sudah dibagi lewat `XOC`). |
| **CUBIX** | **Ya** (daftar modul → paket 2/3 seater + satuan) | daftar modul; kayu/warna bantal (tidak memengaruhi harga) | harga | **Ya** | Rendah untuk harga. Tata letak modul dan pilihan kayu tidak divalidasi server (risiko produksi, bukan harga). |
| **Varian tak dikenal** (`sel`/`product`/`kit`/`cubix` invalid) | Server tahu item **tidak ada** | — | penolakan | **Ya**, ditolak (409 `item_unavailable`) | Pembeli dengan tas lama (produk dinonaktifkan) terblokir. Butuh pesan "produk tidak lagi tersedia" + hapus dari tas. |
| **Sesuaikan Ukuran** | Belum: `pcPrice = round(base × w/w0 × d/d0 / 100) × 100`. `base` sudah diverifikasi; `w0`/`d0` diukur browser dari bounding box model 3D (`XW.modelInfo`); rentang 0,75–1,35 × w0, 0,85–1,2 × d0; model bermodul memakai `tile.pitch`. | w, d, **w0, d0**, rentang | w0/d0 (tabel dimensi GLB saat build, sesuai keputusan Tahap A), rentang, pembulatan | **Ya, bersyarat**: setelah tabel dimensi + test paritas tersedia | Jika `w0` dipercaya: pembeli mengirim w0 besar → harga turun. Jika ditolak semua: produk ukuran custom tidak bisa dipesan. Model bermodul (channel) wajib diuji khusus. |
| **Ukuran + warna logam** | Belum: tambahan faktor `XC.matPrice('metal.*')` (`f`, `add`) dari `custom-spec.js` (`matDefaults`) + `pricing.json` (`mats`) | metal, metal0, **faktor** | faktor logam dari data server | **Sesudah ukuran** (D akhir atau E) | Formula logam milik Customize Studio. Salinan di server bisa berbeda ketika `pricing.json` diubah, sehingga butuh test paritas otomatis atau memuat `custom-spec.js` apa adanya. |
| **Penawaran** | Dihitung **server penawaran** (xionco-webserver `pub/q/CODE/order` → unit, amount, ref), tidak oleh `/api/order` | price, qty, code, ref | unit & amount via lookup `code`+`ref` server-ke-server | **Tidak**, sampai ada endpoint verifikasi di xionco-webserver (di luar repo ini) | Tanpa lookup: harga browser atau semua penawaran ditolak (pesanan B2B hilang). Efek samping `pub/q/.../order` saat `/api/order` gagal perlu diaudit (T11). |
| **Customize Studio** (`cz-*`) | Secara teknis mungkin: `XC.estimate(cfg)` di `custom-spec.js` tidak bergantung DOM (berjalan di vm test). Workers melarang `eval`, jadi harus dibundel dengan shim `globalThis.window` tanpa mengubah file. Ketergantungan `spec-meja/kabinet/divan.js` ke `estimate` perlu diaudit. | seluruh `cfg` + harga | harga dari `cfg` (setelah `XC.normalize`) + `pricing.json` | **Tidak**, Tahap E | Permukaan `cfg` besar; biaya CPU `estimate` belum diukur; Customize Studio tidak boleh diubah. Jika dipaksakan dengan formula salinan, harga custom berbeda dengan yang tampil di Studio. |
| **Produk dengan tambahan custom** ("Custom dari" produk katalog / `czBase`) | Sama dengan Customize: harga sepenuhnya `XC.estimate(cfg)`; produk asal hanya referensi. Penyesuaian ukuran/logam pada produk katalog = baris "Sesuaikan Ukuran" di atas. | `cfg`, harga | sama dengan Customize | **Tidak**, Tahap E | Sama dengan Customize. Produk asal tidak boleh dipakai sebagai harga. |

## 6. Rancangan snapshot pesanan

**Prinsip:** snapshot ditulis **sekali** saat `INSERT` dan tidak pernah dihitung ulang. Tidak ada migrasi D1: snapshot hidup di `data` (JSON, envelope `v: 4`), sementara kolom `total` = `snapshot.total`. Pembaruan Master Price hanya menyentuh katalog dan tabel master, tidak pernah `funnel_order`.

```jsonc
"server": {
  "status": "pending",                       // kolom status; transisi berikutnya (paid, …) hanya mengubah status + server.payment
  "at": "2026-12-17T06:00:00.000Z",
  "eid": "lea-…",
  "snapshot": {
    "v": 1,
    "at": "2026-12-17T06:00:00.000Z",       // waktu perhitungan
    "calc":    { "verify": "c1", "orderCalc": "A1", "rules": "sha256:…" },   // versi kalkulator + hash checkout-rules
    "catalog": { "hash": "sha256:…", "source": "static" /* | "master" */, "master": null /* { "version", "at" } */ },
    "items": [{
      "i": 0, "kind": "product", "pid": "kyrios", "vk": "Faux-BLACK", "sl": null,
      "label": "Faux leather · Black",       // dibuat server dari katalog, bukan dari browser
      "qty": 2,
      "base": 4668000,                       // harga dasar varian dari katalog
      "adds": [                              // tambahan custom, masing-masing dengan masukan & faktor
        { "t": "dims",  "w": 210, "d": 85, "w0": 195, "d0": 85, "f": 1.0769 },
        { "t": "metal", "from": "brass", "to": "black", "f": 1.05, "add": 0 }
      ],
      "unit": 5027000,                       // harga final per unit
      "line": 10054000,                      // unit × qty
      "status": "verified", "reason": null   // unverified: reason + angka yang disetujui pembeli
    }],
    "promo":    { "code": "XIONCO10", "ok": true, "rule": { "pct": 10, "max": 1500000 }, "base": 10054000, "disc": 1005400 },
    "shipping": { "zone": "jatim", "cost": 750000 },
    "install":  { "on": true, "cost": 250000 },
    "subtotal": 10054000, "discount": 1005400, "total": 10048600,
    "verified": true,                        // false = ada item yang angkanya dari pembeli (partial)
    "accepted": null                         // { "from": <total lama>, "at": … } bila pembeli menyetujui 409 price_changed
  },
  "payment": null                             // Tahap pembayaran: dari callback gateway tervalidasi, tidak dari browser
}
```

**Aturan kekekalan**
1. Hanya `INSERT` yang menulis `snapshot`. Pembaruan status memakai `json_set` pada `server.status`/`server.payment` saja. Sekarang satu-satunya `UPDATE` adalah `shadowOrder`, yang khusus v2 dengan status `queued`.
2. Hash katalog dihitung saat build (rekomendasi §4.2), jadi tidak ada biaya CPU runtime.
3. `/api/ref` dan pembaca lain membaca kolom `total` (= snapshot), tidak menghitung ulang.
4. Envelope lama (v1/v2/v3) dibaca apa adanya. Tidak ada backfill.

Bukti perilaku sekarang: test "snapshot" di `readiness-c1` mengubah harga Kyrios +500.000 setelah pesanan tersimpan. Hasilnya, baris lama identik byte-per-byte, `/api/ref` tetap mengembalikan total lama, dan pesanan baru mendapat 409.

## 7. Rekomendasi implementasi Tahap D

1. **Ruang lingkup enforcement:** hanya produk katalog statis (termasuk Elite), kit VAZRA, dan CUBIX. Ketiganya sudah `verified` dengan paritas penuh.
2. **Ikat `sel` ke item (tutup T2/T3/B2–B4):**
   - Jenis item diturunkan server dari ID dan bentuk entri.
   - `items[].id === sel.pid` untuk product/kit.
   - `pc` tanpa perubahan nyata dinormalkan menjadi produk biasa.
   - Label yang disimpan untuk tim dibuat server dari katalog.
3. **Item yang belum bisa dihitung** (ukuran, logam, penawaran, Customize): jangan ditolak dan jangan dipercaya.
   - Tetap `partial` dengan `snapshot.verified = false` dan wajib konfirmasi harga oleh tim.
   - Tanpa Lead `value`, dan tidak boleh masuk pembayaran otomatis.
   - Ukuran masuk enforcement setelah tabel dimensi GLB dan test paritas tersedia (akhir D).
4. **Payload lama (T1/T7):** jangan ditolak mentah, karena browser lama akan menampilkan sukses palsu.
   - Terima, tandai `legacy` (sudah v2 + shadow), tanpa Lead CAPI `value`, wajib konfirmasi tim.
   - Ukur porsi pesanan v2 vs v3 di D1. JS sudah `max-age=0, must-revalidate`, jadi yang tersisa hanya tab yang terbuka sebelum deploy.
   - Penolakan baru dipertimbangkan setelah porsi v2 ≈ 0 selama periode yang disepakati.
5. **Fail-closed** saat katalog tak terbaca (503 `verify_unavailable`, browser Tahap C sudah mengulang), hanya untuk payload `c1` yang di-enforce.
6. **CPU:** pastikan paket akun. Jika Free, wajib indeks ringkas + cache per hash sebelum enforcement. Ukur `cpuTime` di preview.
7. **Snapshot v4** seperti §6, sekaligus mengisi versi katalog.
8. **Pembayaran (T9):** sebelum gateway mana pun dipasang, ubah urutan menjadi verifikasi server → tagihan dari total/ID server → status `paid` hanya dari callback tervalidasi.
9. **Meta (T6), dengan persetujuan khusus:**
   - Hapus `Purchase` (dan `Lead`, yang tidak pernah dikirim v5 lewat `/api/t`) dari `EVENTS` `/api/t`.
   - `Purchase` hanya dari callback pembayaran server: `event_id = 'pur-' + id`, `value` dari gateway.
   - Pixel Purchase memakai `eventID` yang sama, setelah status dibaca dari server.
10. **Pemantauan sebelum mengaktifkan enforcement:** rasio 409 `price_changed`, porsi `partial`, porsi legacy, error 1102, dan 5xx `/api/order`. Pertimbangkan rate limit Cloudflare (perubahan konfigurasi: butuh persetujuan).
11. **Ongkir (T5):** cocokkan kota/kode pos dengan zona, atau tetapkan ongkir final dikonfirmasi tim untuk zona yang tidak cocok.

## 8. Blocker yang wajib diselesaikan

**Sebelum enforcement diaktifkan:**

| # | Blocker | Penanggung | Status |
|---|---|---|---|
| BL1 | Paket Cloudflare dan batas CPU aktual belum diketahui; cold path ±18–27 ms vs 10 ms (Free) | Pemilik akun (cek dashboard) + Tahap D (indeks ringkas) | Terbuka |
| BL2 | Jenis item unverified dinyatakan sendiri oleh browser (T2/B2/B3) | Tahap D | Terbuka |
| BL3 | `sel` tidak terikat ke item tersimpan (T3/B4) | Tahap D | Terbuka |
| BL4 | Browser lama menganggap sukses tanpa membaca server (T7); strategi legacy harus "terima + tandai", bukan "tolak" | Keputusan pemilik + Tahap D | Terbuka |
| BL5 | Fail-open saat katalog gagal (T4/B5) | Tahap D | Terbuka |
| BL6 | Snapshot tanpa versi katalog dan rincian harga (T10) | Tahap D | Terbuka |

**Sebelum gateway pembayaran atau optimasi iklan berbasis Purchase:**

| # | Blocker | Penanggung | Status |
|---|---|---|---|
| BL7 | `XPAY.pay` sebelum verifikasi server (T9) | Tahap pembayaran | Terbuka (aman selama stub) |
| BL8 | `/api/t` menerima Purchase palsu (T6) | Persetujuan khusus Meta/iklan | Terbuka, tidak diubah |

**Bukan blocker Tahap D** (dikelola sebagai `partial` + konfirmasi tim): Sesuaikan Ukuran, logam, penawaran, Customize Studio, produk "Custom dari", dan `masterPrice` (Tahap F).

## Lampiran — Hasil test

```powershell
node --test "tests/**/*.test.js" "tests/**/*.test.mjs"
```

- **146/146 lulus**: 137 test Tahap A–C + 9 test bukti audit `tests/readiness-c1.test.mjs`, durasi 9,3 s, Node 22.
- Test bertanda "TEMUAN" mendokumentasikan perilaku saat ini. Ketika Tahap D menutup temuannya, test tersebut sengaja harus dibalik menjadi penolakan.
- `data/private/funnel.json` tidak berubah (md5 `7ecb66d7077fe6d11419b44b22a730e6`).
- `data/`, `v5/js/custom-spec.js`, dan `wrangler.jsonc` tidak berubah.
