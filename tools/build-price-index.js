/* XIONCO — buat data/price-index.json dari data/products.json (Tahap D server-side price validation, 17-12-2026)
   Jalankan setiap kali products.json berubah:  node tools/build-price-index.js        (--check = hanya periksa, exit 1 bila basi)
   tools/serve.js menjalankannya otomatis setelah Developer Settings menyimpan katalog. Tanpa indeks yang cocok,
   /api/order menolak sementara pesanan baru (503 verify_unavailable) — tidak ada harga browser sebagai cadangan. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const XPI = require('../shared/price-index.js');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'data', 'products.json');
const OUT = path.join(ROOT, 'data', 'price-index.json');

function srcOf(buf) { const b = XPI.canon(buf); return { sha256: crypto.createHash('sha256').update(b).digest('hex'), bytes: b.length }; }
/** { index, text } dari isi products.json (Buffer) */
function make(buf) {
  const index = XPI.build(JSON.parse(buf.toString('utf8')), srcOf(buf));
  const bad = XPI.check(index);
  if (bad.length) throw new Error('indeks tidak sah: ' + bad.join(', '));
  return { index, text: JSON.stringify(index) + '\n' };
}
/** tulis data/price-index.json (atomik) → { sha256, bytes, items, size } */
function write(src, out) {
  const { index, text } = make(fs.readFileSync(src || SRC));
  const file = out || OUT, tmp = file + '.tmp';
  fs.writeFileSync(tmp, text, 'utf8');
  fs.renameSync(tmp, file);
  return Object.assign({ size: Buffer.byteLength(text) }, index.src);
}
/** apakah indeks yang ada cocok dengan products.json sekarang → { ok, reason } */
function verify(src, out) {
  let text, cur;
  try { text = fs.readFileSync(out || OUT, 'utf8'); } catch (e) { return { ok: false, reason: 'index_missing' }; }
  try { cur = JSON.parse(text); } catch (e) { return { ok: false, reason: 'index_corrupt' }; }
  if (XPI.check(cur).length) return { ok: false, reason: 'index_corrupt' };
  const want = make(fs.readFileSync(src || SRC)).text;
  if (cur.src.sha256 !== JSON.parse(want).src.sha256) return { ok: false, reason: 'index_stale' };
  return JSON.stringify(cur) + '\n' === want ? { ok: true } : { ok: false, reason: 'index_mismatch' };
}

module.exports = { make, write, verify, srcOf, OUT, SRC };

if (require.main === module) {
  if (process.argv.includes('--check')) {
    const r = verify();
    console.log(r.ok ? 'price-index: cocok dengan products.json' : 'price-index: ' + r.reason + ' — jalankan node tools/build-price-index.js');
    process.exit(r.ok ? 0 : 1);
  }
  const r = write();
  console.log('price-index: ' + path.relative(ROOT, OUT) + ' · ' + r.items + ' produk · ' + (r.size / 1024).toFixed(1) + ' KB · sha256 ' + r.sha256.slice(0, 16) + '…');
}
