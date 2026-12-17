/* ==========================================================================
   Laporan perbandingan harga katalog (data/products.json) dengan Master Price HIG (databaseallitem.price1)
   Pakai:  node tools/hig-price-report.js <master.json> [--out laporan.md] [--json hasil.json]
           node tools/hig-price-report.js --live https://<situs>/api/master-price [--out …]
   master.json: { "price1": { "<no>": <harga> } }  atau respons worker { "prices": { "<no>": <harga> } }
   Hanya membaca — tidak mengubah harga mana pun.
   ========================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const { compare } = require('./hig-ids');

const ROOT = path.resolve(__dirname, '..');
const rp = (n) => n == null ? '—' : 'Rp' + Math.round(n).toLocaleString('id-ID');
const arg = (argv, k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };

function idsOf(items) {
  const s = new Set();
  const add = (o) => { const n = Number(o && o.higprodukID); if (Number.isInteger(n) && n > 0) s.add(n); };
  items.forEach((p) => { add(p); (p.variants || []).forEach((v) => { add(v); (v.subs || []).forEach(add); }); });
  return [...s].sort((a, b) => a - b);
}

async function livePrices(endpoint, ids) {
  const out = {};
  for (let i = 0; i < ids.length; i += 100) {
    const r = await fetch(endpoint + '?ids=' + ids.slice(i, i + 100).join(','));
    if (!r.ok) throw new Error('HTTP ' + r.status + ' dari ' + endpoint);
    const j = await r.json();
    if (!j || !j.ok || !j.prices) throw new Error('respons tidak sah');
    Object.assign(out, j.prices);
  }
  return out;
}

function markdown(all, act, meta) {
  const L = [];
  const sum = (t, r) => {
    L.push('### ' + t, '',
      '| Ukuran | Jumlah |', '|---|---:|',
      '| Produk | ' + r.products + ' |',
      '| Produk berhasil dipetakan (≥1 harga ber-higprodukID) | ' + r.productsMapped + ' |',
      '| Produk tanpa mapping (tetap harga statis) | ' + r.productsUnmapped.length + ' |',
      '| Simpul harga (produk + varian + sub-varian asli toko) | ' + r.nodes + ' |',
      '| Simpul terpetakan | ' + r.nodesMapped + ' |',
      '| Simpul tanpa mapping | ' + r.nodesUnmapped + ' |',
      '| Varian buatan situs (Elite / Seperti foto, tidak dipetakan) | ' + r.synthetic + ' |',
      '| Harga sama | ' + r.same + ' |',
      '| Harga berbeda | ' + r.diff.length + ' |',
      '| Terpetakan tapi tanpa harga statis (tidak diganti) | ' + r.noStaticPrice.length + ' |',
      '| ID tidak valid | ' + r.invalidId.length + ' |',
      '| ID tidak ditemukan di master HIG | ' + r.notFound.length + ' |',
      '| price1 tidak valid di master | ' + r.invalidPrice.length + ' |', '');
  };
  L.push('# Perbandingan harga katalog vs Master Price HIG', '', 'Sumber master: ' + meta.source + ' · dibuat ' + meta.at, '');
  sum('Produk aktif (tampil di situs)', act);
  sum('Semua produk (aktif + draft + arsip)', all);
  const table = (t, rows, cols) => { if (!rows.length) return; L.push('### ' + t, '', '| ' + cols.map((c) => c[0]).join(' | ') + ' |', '|' + cols.map(() => '---').join('|') + '|'); rows.forEach((r) => L.push('| ' + cols.map((c) => c[1](r)).join(' | ') + ' |')); L.push(''); };
  table('Harga berbeda (semua produk)', all.diff.slice().sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)),
    [['Jalur', (r) => r.path], ['higprodukID', (r) => r.id], ['Web', (r) => rp(r.web)], ['Master price1', (r) => rp(r.master)], ['Selisih', (r) => (r.delta > 0 ? '+' : '') + rp(r.delta)], ['Harga coret', (r) => rp(r.was)]]);
  table('ID tidak valid', all.invalidId, [['Jalur', (r) => r.path], ['Nilai', (r) => String(r.higprodukID)]]);
  table('ID tidak ditemukan di master HIG', all.notFound, [['Jalur', (r) => r.path], ['higprodukID', (r) => r.id]]);
  table('price1 tidak valid', all.invalidPrice, [['Jalur', (r) => r.path], ['higprodukID', (r) => r.id], ['price1', (r) => String(r.price1)]]);
  table('Terpetakan tanpa harga statis (dibiarkan "Melalui penawaran")', all.noStaticPrice, [['Jalur', (r) => r.path], ['higprodukID', (r) => r.id], ['price1', (r) => rp(r.price1)]]);
  if (all.productsUnmapped.length) L.push('### Produk tanpa mapping', '', all.productsUnmapped.map((x) => '`' + x + '`').join(', '), '');
  return L.join('\n') + '\n';
}

async function main(argv) {
  const db = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/products.json'), 'utf8'));
  const live = arg(argv, '--live');
  let prices, source;
  if (live) { prices = await livePrices(live, idsOf(db.items)); source = live; }
  else {
    const f = argv.find((a) => !a.startsWith('--') && a !== arg(argv, '--out') && a !== arg(argv, '--json'));
    if (!f) { console.log('Pakai: node tools/hig-price-report.js <master.json> | --live <url>'); process.exitCode = 1; return; }
    const m = JSON.parse(fs.readFileSync(f, 'utf8'));
    prices = m.price1 || m.prices || {}; source = path.basename(f) + (m.fetched ? ' (' + m.fetched + ')' : '');
  }
  const all = compare(db.items, prices), act = compare(db.items, prices, { status: 'aktif' });
  const md = markdown(all, act, { source, at: new Date().toISOString().slice(0, 10) });
  const out = arg(argv, '--out'), js = arg(argv, '--json');
  if (out) fs.writeFileSync(out, md); else process.stdout.write(md);
  if (js) fs.writeFileSync(js, JSON.stringify({ all, active: act }, null, 2));
  console.error('aktif: ' + act.productsMapped + '/' + act.products + ' produk terpetakan · sama ' + act.same + ' · beda ' + act.diff.length +
    ' · tidak ditemukan ' + act.notFound.length + ' · ID tidak valid ' + act.invalidId.length);
}

if (require.main === module) main(process.argv.slice(2)).catch((e) => { console.error('GAGAL: ' + e.message); process.exitCode = 1; });
module.exports = { idsOf, markdown };
