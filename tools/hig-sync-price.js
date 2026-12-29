#!/usr/bin/env node
/* Samakan harga katalog dengan harga HIG (price1). Keputusan pemilik 29 Des 2026: HIG adalah sumber harga yang benar.

   node tools/hig-sync-price.js            uji kering: tampilkan harga yang akan berubah
   node tools/hig-sync-price.js --write    tulis ke data/products.json & v5/js/catalog.js
   opsi: --master <file snapshot price1>

   • simpul dengan higprodukID          → price = price1 (+ priceAdd opsi terbukti yang sudah ada, tools/price-options.js)
   • varian buatan (Seperti foto/Elite) → dihitung ulang tools/curate.js dari harga dasar yang baru
   • kartu produk bervarian             → ikut harga varian bawaannya
   • ID yang diketahui salah (hig-classify.js WRONG_ID) → harga tidak disentuh, tetap terkunci
   • was (harga coret) tetap, kecuali tidak lagi lebih tinggi dari harga baru → dikosongkan
   Yang tertulis hanyalah harga cadangan & kartu; harga di situs tetap dibaca langsung dari HIG (/api/master-price).
   Urutan: hig-map.js → hig-sync-price.js --write → hig-price-fields.js --write → build-price-index.js */
'use strict';
const fs = require('fs');
const path = require('path');
const XPC = require('../shared/price-calc.js');
const { curate } = require('./curate');
const { allNodes } = require('./hig-components');
const { validPrice, idOf } = require('./hig-ids');
const { readCatalogJs } = require('./hig-map');
const { WRONG_ID } = require('./hig-classify');

const ROOT = path.resolve(__dirname, '..');
const DB = path.join(ROOT, 'data/products.json');
const JS = path.join(ROOT, 'v5/js/catalog.js');

const defOf = (p) => { const v = (p.variants || [])[p.variant > 0 ? p.variant : 0]; if (!v) return null; const S = v.subs || []; return S.find((s) => s.on) || S[0] || v; };
const keyOf = (p, n) => p.id + '|' + (n.v ? n.v.key : '') + '|' + (n.scope === 'sub' ? n.node.label : '');

/** Ubah list di tempat → { changes: [{ product, label, id, from, to }], unmapped: [jalur] }. */
function sync(list, M) {
  const changes = [], unmapped = [];
  const put = (p, label, o, price, was) => {
    if (o.price !== price) { changes.push({ product: p.id, label, id: idOf(o) || null, from: o.price, to: price, auto: !!o.auto }); o.price = price; }
    if (was !== undefined) o.was = was;
    if (o.was && o.was <= o.price) o.was = null;
  };
  const cards = new Map(list.map((p) => { const d = defOf(p); return [p, d && d.price === p.price && !XPC.productIsBase(p) ? true : false]; }));
  list.forEach((p) => allNodes(p).filter((n) => !n.auto && n.node.price).forEach((n) => {
    const w = WRONG_ID[p.id + '|' + n.label];
    if (w && w.id === idOf(n.node)) { unmapped.push(p.id + ' › ' + n.label + ' (ID salah)'); return; }
    const m = validPrice(M[idOf(n.node)]);
    if (!m) { unmapped.push(p.id + ' › ' + n.label); return; }
    put(p, n.label, n.node, m + XPC.addOf(n.node).sum);
  }));
  const copy = JSON.parse(JSON.stringify(list)), cur = new Map();
  curate(copy);
  copy.forEach((p) => allNodes(p).filter((n) => n.auto).forEach((n) => cur.set(keyOf(p, n), n.node)));
  list.forEach((p) => {
    allNodes(p).filter((n) => n.auto).forEach((n) => { const c = cur.get(keyOf(p, n)); if (c) put(p, n.label, n.node, c.price, c.was); });
    const d = defOf(p);
    if (cards.get(p) && d) put(p, '(kartu)', p, d.price);
  });
  return { changes, unmapped };
}

function main() {
  const args = process.argv.slice(2), i = args.indexOf('--master');
  const M = JSON.parse(fs.readFileSync(i >= 0 ? args[i + 1] : path.join(ROOT, 'docs/master-price/data/master-price1-2026-12-17.json'), 'utf8')).price1;
  const db = JSON.parse(fs.readFileSync(DB, 'utf8')), cj = readCatalogJs(JS);
  const a = sync(db.items, M), b = sync(cj.products, M);
  a.changes.filter((c) => !c.auto).forEach((c) => console.log([c.product, c.label, '#' + c.id, c.from + ' → ' + c.to].join(' | ')));
  for (const [n, r] of [['data/products.json', a], ['v5/js/catalog.js', b]]) console.log(n + ': ' + r.changes.length + ' harga berubah · tanpa price1: ' + (r.unmapped.join(', ') || 'tidak ada'));
  if (args.indexOf('--write') < 0) return console.log('Uji kering (tidak menulis). Tambah --write untuk menulis.');
  fs.writeFileSync(DB, JSON.stringify(db, null, 2) + '\n');
  const lines = cj.text.split('\n'), k = lines.findIndex((l) => l.indexOf('XV.PRODUCTS = ') === 0);
  lines[k] = 'XV.PRODUCTS = ' + JSON.stringify(cj.products) + ';';
  fs.writeFileSync(JS, lines.join('\n'));
  console.log('OK  harga ditulis.');
}

if (require.main === module) main();
module.exports = { sync };
