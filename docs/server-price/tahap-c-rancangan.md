# Tahap C — Payload checkout browser ↔ server (17-12-2026)

## Audit awal
- Working tree: pekerjaan Master Price + Tahap sebelumnya yang dulu staged sudah di-commit pemilik (`21b03221`).
  Unstaged: Tahap A/B (`v5/index.html`, `v5/js/app.js`, `v5/js/pay.js`, `worker/funnel.js`, `tools/funnel.js`, `tools/build-preview-v5.js`)
  + `worker/index.js` **diformat ulang oleh pemilik/editor** (kutip ganda, pemecahan baris, komentar header hilang; logika sama) — tidak disentuh Tahap C.
- Node lokal sekarang v22.24 (nvm): `node --test tests/` (folder) tidak didukung → jalankan `node --test "tests/**/*.test.js" "tests/**/*.test.mjs"`.
- `coPlace()` menyusun pesanan dari `coCalc()`; item = `{ id, name, variant (label teks), qty, price, custom, adjust, quote, quoteRef }` — tanpa identitas stabil.
- `XT.order()` menembak **Pixel Lead lebih dulu** (nilai = total browser), lalu POST `/api/order` (fire-and-forget). Respons tidak dibaca.
- `xv5_orders` (riwayat pesanan di profil) & layar "Pesanan tersimpan" muncul **tanpa menunggu server**.
- `/api/order` (Tahap B): 200 `{ ok, id, ref }`, 409 `duplikat` (tanpa membedakan kiriman ulang sendiri vs bentrok ID), 400/403/413.
- ID pesanan `XC-` + `Date.now()` base36 → dua pesanan pada milidetik yang sama bentrok.
- Penawaran: `coPay()` sudah meminta tagihan ke server penawaran (`/api/pub/q/KODE/order`, hanya ada di server lokal) sebelum `coPlace`.

## Payload baru (`ver: 'c1'`)
Setiap item membawa `sel` (identitas stabil, tanpa indeks array):

| Jenis | `sel` |
|---|---|
| produk | `{ t: 'product', pid, vk: <variant.key> \| null, sl: <sub.label> \| null, pil?: <label bantal CUBIX> }` |
| kit VAZRA | `{ t: 'kit', pid: 'vazratrack', kit: { rail: 0\|50\|100, eu: 0–10, usb: 0–10 } }` |
| Sesuaikan ukuran | produk + `pc: { w, d, metal, metal0, w0, d0 }` (`w0/d0` informasi saja — tidak dipercaya) |
| CUBIX | `{ t: 'cubix', mods: ['ac','al',…] }` |
| penawaran | `{ t: 'quote', code, ref }` |
| Customize Studio | `{ t: 'custom' }` |

`expect = { items: [harga per item], subtotal, discount, shipping, install, total }` — angka yang dilihat pembeli.

## Keputusan server (`shared/order-verify.js`, dipakai worker & server lokal)
1. Payload `c1` tidak lengkap / tidak konsisten → **400 `payload`** (bukan disimpan).
2. Per item: harga dihitung ulang dari katalog publish (`/data/products.json`). Yang **belum bisa diverifikasi** ditandai
   `unverified` + alasan (`quote`, `custom`, `dims`, `metal`, `sel`, `product`, `kit`, `cubix`, `catalog`, `masterPrice`) dan
   dibawa dengan angka `expect` **hanya sebagai angka yang disetujui pembeli**, bukan hasil hitung server.
3. `next` = rincian terbaru menurut server (item terverifikasi = harga server; ongkir, pasang, promo = aturan server).
   `expect` ≠ `next` → **409 `price_changed`** dengan `next` + daftar perubahan; tidak disimpan, tanpa event.
4. Sama → disimpan (`ON CONFLICT DO NOTHING`). `verify.status` = `verified` (semua item terhitung server; `calc` = total server)
   atau `partial` (`calc` = null). Kolom `total` = total yang disetujui pembeli (= total server bila `verified`).
5. ID sudah ada → **409 `duplikat`** terpisah dari konflik harga; `mine: true` bila kiriman ulang dari pengunjung & isi yang sama
   (respons pertama hilang) — browser menganggapnya tersimpan; `mine: false` = bentrok ID → browser membuat ID baru (sekali, tanpa
   mengubah harga).
6. Respons sukses: `{ ok, id, ref, verify, value, eid }`; `value` = total server bila `verified`, `null` bila `partial`.
7. Meta: Pixel Lead ditembak browser **setelah** sukses, nilai dari respons; CAPI Lead memakai `event_id` yang sama, nilai yang sama
   (tanpa `value` bila `partial`). Duplikat/409/400 → tanpa event. Tidak ada Purchase.
8. Payload lama (tanpa `ver`) → jalur Tahap B tidak berubah (disimpan + shadow). Penolakan payload lama = Tahap E.

## Browser
- ID pesanan: `XC-` + waktu base36 + 4 karakter acak `crypto.getRandomValues` (12 karakter, lolos pola server lama).
- `coPlace` menunggu server. 409 `price_changed` → panel perubahan harga di ringkasan pesanan; pembeli menekan
  "Setujui harga baru & kirim" → dikirim ulang dengan `expect` = `next`. Tidak ada kirim ulang otomatis untuk perubahan harga.
- Gagal jaringan / server → pesan "Pesanan belum tersimpan", tas tidak dikosongkan, tidak ada layar sukses.
- `xv5_orders`, pengosongan tas & layar "Pesanan tersimpan" hanya setelah server mengonfirmasi.

## Rekomendasi terpisah — `Purchase` lewat `/api/t` (BELUM diubah, perlu persetujuan khusus)

Temuan audit: `/api/t` menerima `Purchase` (ada di `EVENTS`, `worker/funnel.js`) dan meneruskannya ke Conversions API dengan
`value` dari browser. Siapa pun bisa memanggil `/api/t` dengan `Purchase` palsu, sehingga data iklan Meta (ROAS, optimasi konversi)
bisa tercemar. Saat ini v5 sendiri tidak mengirim `Purchase` (pembayaran belum divalidasi server).

Rekomendasi (urut dari paling aman):
1. Hapus `Purchase` dari `EVENTS` agar `/api/t` menolaknya (400). Tidak ada pemanggil di v5, jadi tidak ada alur yang putus.
2. `Purchase` dikirim hanya dari server, di callback pembayaran yang sudah divalidasi (tanda tangan gateway), dengan
   `event_id = 'pur-' + order id` dan `value` = nominal yang dibayar menurut gateway, bukan angka dari browser.
3. Pixel `Purchase` di browser (bila diinginkan) memakai `eventID` yang sama, hanya setelah status pembayaran dibaca dari server.

Perubahan ini menyentuh data iklan production dan callback pembayaran, jadi tidak dikerjakan di Tahap C.
