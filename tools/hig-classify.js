#!/usr/bin/env node
/* Klasifikasi Base Price (HIG price1) vs harga situs — HANYA laporan, tidak mengubah data.

   node tools/hig-classify.js [master.json] [names.json] [--out file.md] [--json file.json]

   bawaan: docs/master-price/data/master-price1-2026-12-17.json + master-names-2026-12-17.json
   Kategori produk (aktif):
     A  tanpa opsi berharga — harga = 1 simpul per pilihan, tanpa tambahan
     B  ada opsi berharga dari situs/toko — varian dengan ID master sama tapi harga = master + tambahan tetap
     C  harga khusus situs — varian buatan (Elite / Seperti foto), CUBIX (konfigurator modul), item lokal, kit
     D  bermasalah — tidak terpetakan, salah ID, tertukar, salah ketik, atau selisih belum terjelaskan
   Penyebab selisih HANYA dari aturan berbukti di bawah; sisanya NEEDS REVIEW. */
'use strict';
const fs = require('fs');
const path = require('path');
const { validPrice } = require('./hig-ids');

const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'docs/master-price/data');

/* Bukti nama master (databaseallitem.product) yang bertentangan dengan produk situs — dibaca 16 Des 2026.
   Hanya dipakai bila nama master jelas menunjuk barang lain (bukan sekadar beda ukuran).
   Berlaku hanya untuk ID salah itu (id); NORA, CRUISEO & VOID SKY VX1 dikoreksi di tools/hig-ids.js ID_FIXES (17 Des 2026). */
const WRONG_ID = {
  'cruiseo-dining-table|': { id: 4, note: 'ID 4 = "AETHER - CLOUD K100" (lampu), bukan meja makan CRUISEO; padanan #841 "CRUISEO"' },
  'cubixct|Gelap': { id: 41, note: 'ID 41 = "CUBIX Meja Sudut - Gelap"; Coffee Table Gelap = ID 39 (Rp1.288.000)' },
  'nora|': { id: 88, note: 'ID 88 = "NORA - Dining Table", sedangkan produk situs = NORA Dining chair; padanan #90' },
  'side-table-new|Solid Wood': { id: 4, note: 'ID 4 = "AETHER - CLOUD K100" (lampu), bukan side table' },
  'side-table-new|Hpl': { id: 4, note: 'ID 4 = "AETHER - CLOUD K100" (lampu), bukan side table' },
  'void-sky-vx1|': { id: 678, note: 'ID 678 = "VOID - Cloud G1", bukan VOID SKY VX1; padanan #847 "SKY VX1"' },
};
/* Nama master yang menunjuk varian ukuran lain dari seri yang sama — mungkin benar, mungkin salah ukuran. */
const SIZE_DOUBT = {
  'halved-dining-table|': 'ID 71 = "HALVED 200" — situs tidak menyebut ukuran; cek apakah harga situs untuk ukuran lain',
};
/* Kandidat padanan untuk produk tanpa mapping (berdasarkan nama — usulan, belum diterapkan). */
const CANDIDATES = {
  'cubix-series-ottoman-kayu-terang': 'Terang → 31, Gelap → 30 ("CUBIX 1 Seater Ottoman - Terang/Gelap", Rp1.026.375)',
  'cubix-series-3-seaters-ac-al-ac-kayu-terang': 'Terang → 35, Gelap → 34 ("CUBIX 3 Seaters AC AL AC", Rp3.670.800)',
  'cubix-series-2-seater-ac-ac-kayu-terang': 'Terang → 33, Gelap → 32 ("CUBIX 2 Seaters AC AC", Rp2.523.675)',
  'cubix-series-1-seater-al-kayu-terang': 'Terang → 29, Gelap → 28 ("CUBIX 1 Seater AL", Rp1.147.125)',
  'cubix-series-1-seater-ac-kayu-terang': 'Terang → 27, Gelap → 26 ("CUBIX 1 Seater AC", Rp1.267.875)',
  'capra-deluxe-ottoman': '22 ("CAPRA DELUXE - Ottoman", Rp2.714.000 = harga situs)',
  'aether-k40': '6 ("AETHER - HILL K40", Rp356.400) — situs: melalui penawaran',
  'aether-sky': 'belum jelas: AETHER SKY punya beberapa ID (2, 3, 171, 673, 676, 800) — situs: melalui penawaran',
};

const rp = (n) => (n == null ? '—' : (n < 0 ? '−' : '') + 'Rp' + Math.abs(Math.round(n)).toLocaleString('id-ID'));
const pct = (a, b) => (b ? ((a - b) / b) * 100 : 0);

/** Satu digit dihapus dari harga situs menghasilkan harga master → salah ketik (contoh 20240000 → 2040000). */
function extraDigit(web, m) {
  const s = String(web), t = String(m);
  if (s.length !== t.length + 1) return false;
  for (let i = 0; i < s.length; i++) if (s.slice(0, i) + s.slice(i + 1) === t) return true;
  return false;
}

/** Simpul harga situs (bukan buatan) per produk: { key, label, path, node, auto, depth }. */
function nodesOf(p) {
  const out = [];
  const vs = p.variants || [];
  if (!vs.length) out.push({ key: '', label: '', node: p, auto: null });
  vs.forEach((v) => {
    const subs = v.subs || [];
    if (v.price != null || !subs.length) out.push({ key: v.label, label: v.label, group: v.group || '', node: v, auto: v.auto || null });
    subs.forEach((s) => out.push({ key: v.label + '›' + s.label, label: v.label + ' › ' + s.label, group: v.group || '', node: s, auto: s.auto || v.auto || null, parent: v.label }));
  });
  // semua varian buatan (Seperti foto + Elite) → harga produk adalah satu-satunya harga asli
  if (vs.length && !out.some((n) => !n.auto)) out.unshift({ key: '', label: '', node: p, auto: null, top: true });
  return out;
}

function classify(items, M, names) {
  const prodRows = [];
  const diffRows = [];
  const pre = items.map((p) => {
    const ns = nodesOf(p);
    const diffs = [];
    ns.filter((n) => !n.auto && n.node.higprodukID).forEach((n) => {
      const id = n.node.higprodukID, web = n.node.price, m = validPrice(M[id]);
      if (web && m && web !== m) diffs.push({ p, n, id, web, m });
    });
    return { p, ns, diffs };
  });
  // pasangan tertukar (silang persis), juga antar produk (mis. SF3S 142 ↔ 174)
  const all = [].concat(...pre.map((x) => x.diffs));
  const swapped = new Map();
  all.forEach((a) => all.forEach((b) => { if (a !== b && a.web === b.m && b.web === a.m) swapped.set(a, b); }));
  for (const { p, ns, diffs } of pre) {
    const real = ns.filter((n) => !n.auto);
    const synth = ns.filter((n) => n.auto);
    const mapped = real.filter((n) => n.node.higprodukID);
    const flags = [];
    if (synth.some((n) => n.auto === 'elite')) flags.push('Elite');
    if (synth.some((n) => n.auto === 'std')) flags.push('Seperti foto');
    if (p.series === 'cubix' || /^cubix/.test(p.id)) flags.push('CUBIX');
    if (p.local) flags.push('item lokal');
    if (p.id === 'vazratrack') flags.push('kit rel');
    if (p.customizable) flags.push('tombol Customize');

    // tambahan tetap: simpul lain dengan ID sama yang harganya = master → simpul ini = master + tambahan
    const byId = {};
    mapped.forEach((n) => { (byId[n.node.higprodukID] = byId[n.node.higprodukID] || []).push(n); });

    const pRows = [];
    for (const d of diffs) {
      const { n, id, web, m } = d;
      const k = p.id + '|' + (n.parent ? n.parent : n.key);
      const k2 = p.id + '|' + n.key;
      const sameId = byId[id].filter((x) => x !== n);
      const baseSib = sameId.find((x) => x.node.price === m);
      let cause, status, rec, code, custom = 'Tidak';
      const r = m / web, wrong = [WRONG_ID[k], WRONG_ID[k2]].find((w) => w && w.id === id);
      if (wrong) {
        cause = 'Salah mapping ID — ' + wrong.note; code = 'invalid_mapping';
        status = 'TERVERIFIKASI SALAH ID'; rec = 'Perbaiki higprodukID di databaseallitem_web (xionco.shop); harga situs dipertahankan sampai ID benar';
      } else if (SIZE_DOUBT[k] || SIZE_DOUBT[k2]) {
        cause = 'Kemungkinan beda ukuran — ' + (SIZE_DOUBT[k] || SIZE_DOUBT[k2]); code = 'size_doubt';
        status = 'NEEDS REVIEW'; rec = 'Konfirmasi ukuran yang dijual; petakan ke ID ukuran yang benar';
      } else if (swapped.has(d)) {
        const o = swapped.get(d);
        cause = 'Harga tertukar dengan ' + (o.p === p ? '"' + o.n.label + '"' : o.p.name + (o.n.label ? ' › ' + o.n.label : '')) + ' (ID ' + o.id + '): harga situs ini = master ID ' + o.id + ' dan sebaliknya';
        status = 'DIDUKUNG DATA (tertukar)'; code = 'swapped'; rec = 'Tukar kembali harga di sumber yang salah — cek dulu mana yang benar (situs atau HIG)';
      } else if (extraDigit(web, m)) {
        cause = 'Salah ketik harga situs (satu digit berlebih: ' + web + ' vs ' + m + ')';
        status = 'DIDUKUNG DATA (salah ketik)'; code = 'typo'; rec = 'Perbaiki harga di xionco.shop; jangan pakai harga situs ini sebagai fallback';
      } else if (baseSib && web > m) {
        const add = web - m;
        const consistent = diffs.filter((x) => x.id === id && x.web > x.m).every((x) => x.web - x.m === add);
        cause = 'Opsi berharga: ' + (n.group || n.label) + ' = harga dasar ID ' + id + ' + ' + rp(add) + ' (varian "' + baseSib.label + '" = master)' + (consistent ? '' : ' — tambahan tidak seragam');
        status = consistent ? 'DIDUKUNG DATA (opsi)' : 'NEEDS REVIEW'; code = 'unapproved_option'; custom = 'Ya (opsi)';
        rec = 'Base = price1 ID ' + id + '; tambahan ' + rp(add) + ' dipindah ke aturan opsi situs (bukan harga absolut)';
      } else if (Math.abs(r - 1.15) < 0.0006) {
        cause = 'Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk)'; code = 'pattern_x115';
        status = 'NEEDS REVIEW'; rec = 'Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13%';
      } else if (Math.abs(web - m) <= 1000) {
        cause = 'Selisih kecil (≤ Rp1.000) — kemungkinan pembulatan'; code = 'rounding';
        status = 'NEEDS REVIEW'; rec = 'Kemungkinan aman ikut price1; konfirmasi';
      } else if (sameId.length && !baseSib) {
        const sib = sameId.find((x) => diffs.some((y) => y.n === x));
        cause = 'Beberapa varian berbagi ID ' + id + ' dan tidak ada yang = master' + (sib ? ' (beda dengan "' + sib.label + '": ' + rp(web - sib.node.price) + ')' : '');
        status = 'NEEDS REVIEW'; code = 'shared_id'; custom = 'Mungkin (opsi)'; rec = 'Tentukan varian dasar & tambahan opsi; cek harga dasar terhadap price1';
      } else {
        cause = 'Belum terjelaskan (' + (r < 1 ? 'master lebih rendah' : 'master lebih tinggi') + ')'; code = 'unexplained';
        status = 'NEEDS REVIEW'; rec = 'Butuh bukti harga (daftar harga resmi / keputusan pemilik)';
      }
      if (n.top) cause += ' · harga tingkat produk (semua varian = buatan situs) — saat ini TIDAK diterapkan oleh shared/master-price.js';
      const row = { product: p.id, name: p.name, variant: n.label || '—', id, master: m, masterName: names[id] || '', web, diff: web - m, pct: pct(web, m), cause, custom, rec, status, code };
      pRows.push(row);
    }
    diffRows.push(...pRows);

    const unmapped = !mapped.length;
    const bad = unmapped || pRows.some((r) => !/opsi/.test(r.status));
    const hasOpt = pRows.some((r) => /opsi/.test(r.status)) || flags.includes('kit rel');
    const special = flags.some((f) => /Elite|Seperti foto|CUBIX|lokal/.test(f));
    const cat = bad ? 'D' : special ? 'C' : hasOpt ? 'B' : 'A';
    const why = unmapped ? 'tanpa mapping' + (CANDIDATES[p.id] ? ' — kandidat: ' + CANDIDATES[p.id] : '')
      : pRows.filter((r) => !/opsi/.test(r.status)).length ? pRows.filter((r) => !/opsi/.test(r.status)).length + ' selisih bermasalah'
        : '';
    prodRows.push({ id: p.id, name: p.name, type: p.type || '', cat, nodes: real.length, mapped: mapped.length, same: mapped.filter((n) => validPrice(M[n.node.higprodukID]) === n.node.price).length, diff: pRows.length, synth: synth.length, flags, why, price: p.price });
  }
  return { prodRows, diffRows };
}

function md(res, meta) {
  const { prodRows, diffRows } = res;
  const cnt = (f) => prodRows.filter(f).length;
  const st = {};
  diffRows.forEach((r) => { st[r.status] = (st[r.status] || 0) + 1; });
  const L = [];
  L.push('# Klasifikasi Base Price (HIG) vs harga situs', '');
  L.push('Dibuat `node tools/hig-classify.js` · snapshot price1: ' + meta.master + ' · katalog: data/products.json (aktif). Hanya laporan — tidak ada harga yang diubah.', '');
  L.push('## Ringkasan', '');
  L.push('| Kategori | Arti | Produk |', '|---|---|---:|');
  L.push('| A | Tanpa opsi berharga: harga = Base Price HIG per varian | ' + cnt((p) => p.cat === 'A') + ' |');
  L.push('| B | Ada opsi berharga (Base HIG + tambahan tetap situs/toko) | ' + cnt((p) => p.cat === 'B') + ' |');
  L.push('| C | Harga khusus situs (Elite, Seperti foto, CUBIX, item lokal) | ' + cnt((p) => p.cat === 'C') + ' |');
  L.push('| D | Bermasalah (tanpa mapping / salah ID / tertukar / salah ketik / belum terjelaskan) | ' + cnt((p) => p.cat === 'D') + ' |');
  L.push('| | **Total aktif** | **' + prodRows.length + '** |', '');
  L.push('Status 162 selisih:', '', '| Status | Jumlah |', '|---|---:|');
  Object.keys(st).sort().forEach((k) => L.push('| ' + k + ' | ' + st[k] + ' |'));
  L.push('| **Total** | **' + diffRows.length + '** |', '');
  L.push('Catatan: semua produk aktif juga bisa "Sesuaikan ukuran" (harga varian × rasio lebar × rasio dalam × faktor finishing, `pcPrice` di v5/js/app.js) — itu penyesuaian di atas harga varian, tidak masuk kolom di sini.', '');
  L.push('Kategori dipilih berurutan D > C > B > A; produk C bisa juga punya opsi (B) — lihat kolom penanda.', '');

  L.push('## 1. Klasifikasi produk aktif', '');
  L.push('| Kat | Produk | Tipe | Harga simpul | Terpetakan | Sama | Beda | Varian buatan | Penanda | Keterangan |', '|---|---|---|---:|---:|---:|---:|---:|---|---|');
  prodRows.slice().sort((a, b) => a.cat.localeCompare(b.cat) || a.id.localeCompare(b.id)).forEach((p) =>
    L.push('| ' + p.cat + ' | ' + p.name + ' `' + p.id + '` | ' + p.type + ' | ' + p.nodes + ' | ' + p.mapped + ' | ' + p.same + ' | ' + p.diff + ' | ' + p.synth + ' | ' + p.flags.join(', ') + ' | ' + p.why + ' |'));
  L.push('');

  L.push('## 2. Klasifikasi setiap selisih harga (' + diffRows.length + ')', '');
  L.push('Selisih = harga situs − Base Price HIG; % terhadap Base Price HIG.', '');
  L.push('| Produk | Varian | higprodukID (nama master) | Base Price HIG | Harga situs | Selisih | % | Kemungkinan penyebab | Customize | Rekomendasi | Status |', '|---|---|---|---:|---:|---:|---:|---|---|---|---|');
  diffRows.forEach((r) =>
    L.push('| ' + r.name + ' `' + r.product + '` | ' + r.variant + ' | ' + r.id + (r.masterName ? ' (' + r.masterName + ')' : '') + ' | ' + rp(r.master) + ' | ' + rp(r.web) + ' | ' + rp(r.diff) + ' | ' + (r.pct >= 0 ? '+' : '') + r.pct.toFixed(1) + '% | ' + r.cause + ' | ' + r.custom + ' | ' + r.rec + ' | ' + r.status + ' |'));
  L.push('');

  L.push('## 3. Produk aktif tanpa mapping', '');
  L.push('| Produk | Harga situs | Kandidat ID master (usulan, belum diterapkan) |', '|---|---:|---|');
  prodRows.filter((p) => !p.mapped).forEach((p) => L.push('| ' + p.name + ' `' + p.id + '` | ' + rp(p.price) + ' | ' + (CANDIDATES[p.id] || '—') + ' |'));
  L.push('');
  return L.join('\n');
}

function main() {
  const args = process.argv.slice(2);
  const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : null; };
  const out = opt('--out'), json = opt('--json');
  const mFile = args[0] || path.join(DATA, 'master-price1-2026-12-17.json');
  const nFile = args[1] || path.join(DATA, 'master-names-2026-12-17.json');
  const M = JSON.parse(fs.readFileSync(mFile, 'utf8')).price1;
  const names = JSON.parse(fs.readFileSync(nFile, 'utf8')).names;
  const items = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/products.json'), 'utf8')).items.filter((p) => p.status === 'aktif');
  const res = classify(items, M, names);
  const text = md(res, { master: path.basename(mFile) });
  if (out) fs.writeFileSync(out, text + '\n'); else process.stdout.write(text + '\n');
  if (json) fs.writeFileSync(json, JSON.stringify(res, null, 1) + '\n');
}

if (require.main === module) main();
module.exports = { classify, extraDigit, nodesOf, WRONG_ID };
