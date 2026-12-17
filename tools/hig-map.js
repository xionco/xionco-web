/* ==========================================================================
   Tambahkan higprodukID (HIG databaseallitem.no) ke katalog yang SUDAH ADA — tanpa impor ulang.
   Pakai:  node tools/hig-map.js            → tulis data/products.json & v5/js/catalog.js
           node tools/hig-map.js --check    → hanya tampilkan ringkasan (tidak menulis)
   Sumber ID: data/source/xionco-shop-live.json (node tools/fetch-shop.js), cadangan data/source/xionco-shop.json.
   Hanya field higprodukID yang ditambah / diperbarui; harga, nama, varian & kolom lain tidak diubah.
   (tools/import-shop.js menimpa koreksi manual di data/products.json, jadi jangan dipakai hanya untuk ID.)
   ========================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { shopIndex, annotate } = require('./hig-ids');

const ROOT = path.resolve(__dirname, '..');
const DB = path.join(ROOT, 'data/products.json');
const JS = path.join(ROOT, 'v5/js/catalog.js');

/** Baris toko dengan listvariant & higprodukID terbaru (data live didahulukan, sama seperti import-shop.js). */
function sourceRows(root) {
  const src = JSON.parse(fs.readFileSync(path.join(root, 'data/source/xionco-shop.json'), 'utf8')).rows;
  let live = {};
  try { live = JSON.parse(fs.readFileSync(path.join(root, 'data/source/xionco-shop-live.json'), 'utf8')).rows || {}; } catch (e) { /* tanpa data live */ }
  return src.map((r) => {
    const L = live[r.id];
    return L ? Object.assign({}, r, { listvariant: L.listvariant, higprodukID: L.higprodukID }) : r;
  });
}

/** Katalog bawaan v5/js/catalog.js: baris "XV.PRODUCTS = [...];" (satu baris, dibuat import-shop.js). */
function readCatalogJs(file) {
  const text = fs.readFileSync(file, 'utf8');
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(text, ctx);   // window = global (XV.x dipakai tanpa window.)
  return { text, products: JSON.parse(JSON.stringify(ctx.XV.PRODUCTS || [])) };
}
function writeCatalogJs(file, text, products) {
  const lines = text.split('\n');
  const i = lines.findIndex((l) => l.indexOf('XV.PRODUCTS = ') === 0);
  if (i < 0) throw new Error('baris XV.PRODUCTS tidak ditemukan di ' + file);
  lines[i] = 'XV.PRODUCTS = ' + JSON.stringify(products) + ';';
  fs.writeFileSync(file, lines.join('\n'));
}

function run(argv) {
  const check = argv.indexOf('--check') >= 0;
  const index = shopIndex(sourceRows(ROOT));
  const db = JSON.parse(fs.readFileSync(DB, 'utf8'));
  const a = annotate(db.items, index);
  const cj = readCatalogJs(JS);
  const b = annotate(cj.products, index);
  const show = (name, s) => console.log(name.padEnd(22) + s.mapped + '/' + s.products + ' produk terpetakan · ' + s.nodesMapped + '/' + s.nodes +
    ' simpul harga · ' + s.synthetic + ' varian buatan · ' + s.local + ' lokal · ' + s.noShop + ' tanpa shopId' + (s.missing.length ? ' · tidak ada di sumber: ' + s.missing.join(', ') : ''));
  show('data/products.json', a);
  show('v5/js/catalog.js', b);
  if (check) return;
  fs.writeFileSync(DB, JSON.stringify(db, null, 2) + '\n');
  writeCatalogJs(JS, cj.text, cj.products);
  console.log('OK  higprodukID ditulis.');
}

if (require.main === module) run(process.argv.slice(2));
module.exports = { sourceRows, readCatalogJs };
