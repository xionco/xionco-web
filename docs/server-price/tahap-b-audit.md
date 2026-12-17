# Tahap B — Audit order, status, D1, callback & Meta CAPI (16-12-2026)

Ditulis sebelum kode Tahap B diubah. Dasar: `worker/index.js`, `worker/funnel.js`, `tools/funnel.js`, `tools/serve.js`,
`v5/js/app.js` (`coPlace`, `coCalc`), `v5/js/pay.js` (`XPAY.pay`), `v5/js/track.js` (`XT.order`, `XT.track`), `shared/devkit/links.js`.

## 1. Route & endpoint terkait order

| Route | Lokasi | Fungsi |
|---|---|---|
| `POST /api/order` | `worker/funnel.js:88` (live) · `tools/funnel.js:29` (lokal) | simpan pesanan situs + CAPI `Lead` |
| `POST /api/t` | `worker/funnel.js:80` · `tools/funnel.js:22` | satu event funnel + CAPI event yang sama |
| `GET /api/ref/W-XXXXXX` | `worker/funnel.js:105` | baca event & pesanan per kode ref (header `x-admin-key`) |

Pemanggil: hanya `XT.order(order)` di `v5/js/track.js:63` (dipanggil `coPlace`, `app.js:2943`) — `fetch` keepalive,
**respons tidak dibaca UI** (UI checkout tidak bergantung pada hasil server). Pembaca data order: hanya
`shared/devkit/links.js:129` lewat `/api/ref` (kolom `id, at, total, status, first, last` — **kolom `data` tidak dibaca**).
Repo lain (xionco-webserver, xioncoshop_desktop, mobilexioncocom, api-xioncoshop, BE Xionco Shop, xionco-studio): tidak ada yang membaca `funnel_order`.

## 2. Alur pembuatan / pembaruan / status order

1. `coPlace` (browser) menyusun `order` dari `coCalc()` — harga per item, subtotal, diskon, ongkir, pasang, **total = angka browser**.
2. `XPAY.pay(order)` — provider `null`, **selalu** `{ status: 'pending' }` (`pay.js:41`). Tidak ada payment gateway.
3. Browser menulis `order.status` = `paid` / `failed` / `pending` dari hasil `XPAY.pay` (`app.js:2940`), lalu `XT.order(order)`.
4. Server (`funnel.js:91-93`): `total = Math.round(+o.total)`, **`status = o.status || 'pending'` dari browser**,
   `data = str(JSON.stringify(o), 30000)`.

Tidak ada endpoint lain yang mengubah status. **Tidak ada callback / webhook pembayaran** di worker maupun `tools/`.

### Temuan
- **B1 (tinggi)** — status dari browser: siapa pun bisa POST `status: "paid"` / `"completed"` / bebas (≤20 karakter) dan tersimpan apa adanya.
- **B2 (tinggi)** — `INSERT OR REPLACE` (`funnel.js:92`): POST ulang dengan `id` yang sama **menimpa** pesanan lama (termasuk milik pembeli lain;
  ID = `XC-` + `Date.now()` base36 → bentrok bila dua pesanan pada milidetik yang sama, atau sengaja). Mirror lokal sama (`filter` lalu `push`).
- **B3 (sedang)** — `total` kolom = angka browser, tidak pernah diverifikasi.
- **B4 (rendah)** — `data` dipotong 30.000 karakter **di tengah JSON** → JSON rusak bila pesanan besar (body diizinkan sampai 40.000).
- **B5 (info)** — payload item belum membawa pilihan terstruktur (`sel`): hanya `id`, label varian (teks, sebagian diterjemahkan UI),
  `price`, `adjust` (ukuran, termasuk `w0/d0` dari browser), `custom` (cfg CUBIX / Customize), `quote`. Konfigurasi kit VAZRA hanya ada di label.
  → shadow Tahap B harus menebak varian dari label; Tahap C menambah `sel`.

## 3. Skema D1 (`FUNNEL_SCHEMA`, dibuat otomatis `CREATE TABLE IF NOT EXISTS`)

```
funnel_order (id TEXT PRIMARY KEY, at TEXT NOT NULL DEFAULT now, vid TEXT NOT NULL, ref TEXT NOT NULL,
              total INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'pending',
              first TEXT NOT NULL DEFAULT '', last TEXT NOT NULL DEFAULT '', data TEXT NOT NULL)
index funnel_order_ref (ref)
funnel_event (id INTEGER PK AUTOINCREMENT, ..., data TEXT NOT NULL DEFAULT '')
```
- `id` PRIMARY KEY → cukup untuk insert tanpa menimpa (`ON CONFLICT(id) DO NOTHING`), **tanpa migrasi**.
- Tidak ada kolom untuk hasil server. Semua kolom `NOT NULL` → hasil yang belum dihitung tidak bisa `NULL`.
  **Keputusan (tanpa migrasi):** kolom `data` (TEXT bebas, tidak dibaca siapa pun) menyimpan amplop
  `{ v: 2, client: <order browser apa adanya>, server: { status, at, shadow } }`. Kolom `total` tetap angka browser (nominal yang dilihat pelanggan),
  kolom `status` selalu `pending` dari server. Bila nanti ingin kolom/tabel terpisah → perlu migrasi & persetujuan.

## 4. Callback / webhook pembayaran
Tidak ada. `XPAY.provider = null`, `XPAY.ready()` = false, tidak ada route callback di `worker/index.js` maupun `tools/serve.js`.
Konsekuensi: setelah perbaikan B1, **tidak ada jalur apa pun yang bisa mengubah status menjadi `paid`** — benar untuk keadaan sekarang
(pembayaran dikonfirmasi lewat WhatsApp, di luar sistem). Jalur callback tervalidasi (tanda tangan gateway) harus dibuat bersama integrasi gateway — perlu persetujuan.

## 5. Meta CAPI

| Event | Dikirim dari | `value` | `currency` | `order_id` / `event_id` |
|---|---|---|---|---|
| `Lead` (pesanan) | Pixel browser `track.js:65` + CAPI `funnel.js:95` | **total browser** (`o.total`) | `IDR` | `event_id` = `lea-…` buatan browser (sama di Pixel & CAPI → dedup Meta); `order_id` hanya di dataLayer, tidak ke CAPI |
| Event lain via `/api/t` (`ViewContent`, `AddToCart`, `InitiateCheckout`, …) | Pixel + CAPI `funnel.js:85` | `d.value` **dari browser** | `IDR` | `eid` browser |
| `Purchase` | **tidak ada kode situs yang mengirim** | — | — | — |

### Temuan
- **M1 (tinggi)** — `Purchase` ada di whitelist `EVENTS` `/api/t`. Siapa pun bisa POST `{ ev: 'Purchase', d: { value: 999999999 } }`
  → diteruskan ke CAPI sebagai Purchase (bila `META_PIXEL_ID` & `META_CAPI_TOKEN` diisi). Nilai 100% dari browser.
- **M2 (sedang)** — `Lead` CAPI memakai total browser. Saat ini bukan transaksi terverifikasi (pembayaran belum ada), tetapi nilainya tidak divalidasi.
- **M3 (sedang)** — POST ulang `/api/order` dengan `id` sama mengirim `Lead` CAPI lagi (setelah menimpa pesanan).
- Rekomendasi: (a) keluarkan `Purchase` dari `/api/t`; `Purchase` hanya dikirim server dari callback pembayaran tervalidasi, `value` = total server
  (Tahap E), `event_id` = `pur-<order_id>` agar idempoten; (b) `Lead` memakai total server setelah penegakan (Tahap E);
  (c) kirim CAPI hanya bila insert pesanan berhasil (dikerjakan di Tahap B). (a) dan (b) mengubah data iklan production → **perlu persetujuan**.

## 6. Rencana perubahan Tahap B (tanpa migrasi, tanpa ubah UI, tanpa ubah nominal)
1. `shared/order-shadow.js` (baru) — hitung ulang pesanan dengan `shared/order-calc.js` + `shared/checkout-rules.js`; per item & per komponen
   (subtotal, diskon, ongkir, pasang, total): `client`, `server`, `diff`. Item yang belum bisa dihitung (penawaran, Customize, faktor logam,
   label tidak terpecahkan) ditandai, tidak ditebak. Tidak pernah authoritative.
2. `worker/funnel.js` `/api/order`:
   - status selalu `pending` (status browser diabaikan; tetap terlihat di `data.client.status` untuk audit);
   - `INSERT … ON CONFLICT(id) DO NOTHING RETURNING id` → `409 { error: 'duplikat' }` tanpa menyentuh data lama, tanpa CAPI;
   - `data` = amplop `{ v:2, client, server }`, tanpa pemotongan di tengah JSON (batas body 40.000 tetap);
   - shadow dihitung **setelah** pesanan tersimpan (`ctx.waitUntil`) lalu hanya `server.shadow` yang diperbarui
     (`UPDATE … WHERE id = ? AND data LIKE '%"shadow":{"status":"queued"%'`) — gagal/lambat menghitung tidak pernah menggagalkan pesanan.
     Katalog dibaca dari aset statis yang sama dengan browser (`/data/products.json`, `/data/features.json`).
   - CAPI `Lead` tetap sama (nilai & event_id tidak diubah), hanya dikirim bila insert berhasil.
3. `tools/funnel.js` (mirror lokal) — kontrak sama: status `pending`, 409 duplikat, amplop + shadow.
4. Tidak diubah: UI checkout, `/api/t`, nilai CAPI, skema D1, harga, Customize, `masterPrice`.

## 7. Hasil implementasi (ditambahkan setelah kode Tahap B)
- `worker/funnel.js` & `tools/funnel.js` mengikuti rencana §6. Tambahan: shadow dijalankan **setelah** CAPI `Lead` selesai
  (cold start membaca katalog ±30 ms CPU; bila batas CPU paket Workers tercapai, pesanan & Lead sudah aman, shadow tetap `queued`);
  `content_ids` Lead tidak lagi melempar error untuk `items` yang rusak (sebelumnya pesanan tersimpan lalu respons 500).
- `shared/order-shadow.js` — varian dicocokkan dari label lengkap (grup · varian · sub), lalu akhiran (grup diterjemahkan UI);
  1.524 simpul katalog terpecahkan tanpa ambigu. Kit VAZRA dari label. CUBIX dari `custom.mods`.
- Bundle worker (esbuild, setara wrangler) memuat modul shared CommonJS tanpa `require` saat runtime.
- Verifikasi: 115/115 test (`node --test tests/`); checkout nyata di browser (UI bahasa Inggris, 6 baris campuran,
  promo + zona + pasang) → tersimpan `pending`, shadow `match` di semua item & komponen.
