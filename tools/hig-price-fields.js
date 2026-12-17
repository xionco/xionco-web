#!/usr/bin/env node
/* Tulis komponen harga (priceAdd / priceFrom / priceLock) ke katalog — TANPA mengubah price / was.

   node tools/hig-price-fields.js            uji kering: validasi + simulasi, tidak menulis
   node tools/hig-price-fields.js --write    tulis ke data/products.json & v5/js/catalog.js (hanya bila semua validasi lulus)
   opsi: --master <file>  --report <md>  --json <file>

   Sumber kebenaran:
   • varian asli: tools/hig-components.js (analisis berbukti) + tools/price-options.js (daftar opsi terbukti)
       option  → priceAdd [{ k, add }]  (hanya opsi yang ada di daftar)
       locked  → priceLock: true + priceLockReason (kode XPC.LOCK_REASONS: pattern_x115, invalid_mapping, swapped, typo, missing_mapping, …)
   • varian buatan (Elite / Seperti foto): tools/curate.js dijalankan di memori pada salinan katalog → priceFrom/priceAdd;
       dasar terkunci / tidak cocok → priceLock: true
   Harus lulus sebelum ditulis: XPC.check() 0 kesalahan; Final (price1 snapshot & API gagal) = price sekarang untuk SEMUA simpul;
   price & was identik dengan sebelum. Jalankan ulang setelah tools/import-shop.js + tools/hig-map.js. */
'use strict';
const fs = require('fs');
const path = require('path');
const XPC = require('../shared/price-calc.js');
const { curate } = require('./curate');
const { analyse, allNodes } = require('./hig-components');
const { approved } = require('./price-options');
const { readCatalogJs } = require('./hig-map');

const ROOT = path.resolve(__dirname, '..');
const DB = path.join(ROOT, 'data/products.json');
const JS = path.join(ROOT, 'v5/js/catalog.js');
const FIELDS = ['priceAdd', 'priceFrom', 'priceLock', 'priceLockReason'];
/* Kunci atas keputusan bisnis tercatat (LOCKED_PRICE): 'produk|label simpul' → catatan keputusan. Kosong sampai ada keputusan pemilik. */
const APPROVED_LOCKS = {};
const lock = (node, code) => { node.priceLock = true; node.priceLockReason = code; };
const rp = (n) => (n == null ? '—' : 'Rp' + Math.round(n).toLocaleString('id-ID'));

function strip(list) {
  list.forEach((p) => allNodes(p).forEach((n) => FIELDS.forEach((f) => { delete n.node[f]; })));
}
const keyOf = (p, n) => p.id + '|' + (n.scope === 'product' ? '' : n.v.key) + '|' + (n.scope === 'sub' ? n.node.label : '');

/** price/was semua simpul (untuk pembanding sebelum/sesudah). */
function snapshot(list) {
  const m = new Map();
  list.forEach((p) => {
    m.set(p.id, { price: p.price, was: p.was });
    allNodes(p).forEach((n) => m.set(keyOf(p, n) + '#' + n.ref, { price: n.node.price, was: n.node.was }));
  });
  return m;
}

function annotate(list, M) {
  strip(list);
  const log = { option: [], lockedReal: [], derived: [], lockedDerived: [], unknownOption: [], missingCurate: [] };
  // 1) varian buatan menurut curate.js (salinan, di memori)
  const copy = JSON.parse(JSON.stringify(list));
  curate(copy);
  const cur = new Map();
  copy.forEach((p) => allNodes(p).filter((n) => n.auto).forEach((n) => cur.set(keyOf(p, n), n.node)));
  // 2) varian asli menurut analisis
  const rows = analyse(list, M);
  const byRef = new Map(rows.map((r) => [r.ref, r]));
  for (const p of list) {
    const ns = allNodes(p);
    for (const n of ns.filter((x) => !x.auto)) {
      const r = byRef.get(n.ref);
      if (!r || r.kind === 'base' || r.kind === 'none') continue;
      if (r.kind === 'option') {
        const ok = approved(p.id, r.group, r.baseId, r.add);
        if (ok) { n.node.priceAdd = [{ k: ok.k, add: ok.add }]; log.option.push({ p, n, r, o: ok }); continue; }
        log.unknownOption.push({ p, n, r });
      }
      lock(n.node, APPROVED_LOCKS[p.id + '|' + n.label] ? 'approved' : r.kind === 'option' ? 'unapproved_option' : r.code || 'unexplained'); log.lockedReal.push({ p, n, r });
    }
    // 3) varian buatan
    for (const n of ns.filter((x) => x.auto)) {
      const c = cur.get(keyOf(p, n));
      if (!c || c.price !== n.node.price || !Array.isArray(c.priceFrom)) { lock(n.node, 'derived_rule'); log.missingCurate.push({ p, n }); continue; }
      n.node.priceFrom = c.priceFrom.slice();
      if (c.priceAdd) n.node.priceAdd = c.priceAdd.map((x) => ({ k: x.k, add: x.add }));
    }
    // 4) turunan dari dasar terkunci / tanpa harga → terkunci (rumus tetap dicatat di priceFrom/priceAdd)
    for (let pass = 0; pass < 3; pass++) {
      ns.filter((x) => x.auto && x.node.priceFrom && x.node.priceLock !== true).forEach((n) => {
        const b = XPC.refOf(p, n.node.priceFrom);
        if (!b || b.priceLock === true || !XPC.priceOf(b.price)) lock(n.node, 'base_locked');
      });
    }
    ns.filter((x) => x.auto).forEach((n) => {
      if (n.node.priceLock === true) { if (n.node.priceFrom) log.lockedDerived.push({ p, n }); }
      else log.derived.push({ p, n });
    });
  }
  return { rows, log };
}

/** Validasi wajib: check() bersih, Final = price (master snapshot & gagal), price/was tidak berubah. */
function validate(list, before, M) {
  const errors = [];
  list.forEach((p) => XPC.check(p).forEach((e) => errors.push('check: ' + e)));
  const after = snapshot(list);
  before.forEach((v, k) => {
    const a = after.get(k);
    if (!a) errors.push('hilang: ' + k);
    else if (a.price !== v.price || a.was !== v.was) errors.push('price/was berubah: ' + k);
  });
  const sim = { nodes: 0, withMaster: 0, noMaster: 0, zero: 0, master: 0, derived: 0, locked: 0 };
  list.forEach((p) => {
    for (const [prices, tag] of [[M, 'withMaster'], [null, 'noMaster']]) {
      const c = XPC.compute(p, prices);
      c.finals.forEach((f, node) => {
        if (tag === 'withMaster') sim.nodes++;
        if (node.price && f !== node.price) { sim[tag]++; errors.push(tag + ': ' + p.id + ' ' + (node.label || node.key || '') + ' ' + node.price + ' → ' + f); }
        if (node.price && !f) sim.zero++;
      });
      if (tag === 'withMaster') { sim.master += c.notes.master; sim.derived += c.notes.derived; sim.locked += c.notes.locked; c.notes.errors.forEach((e) => errors.push('compute: ' + e)); }
    }
  });
  return { errors, sim };
}

function report(name, res, val) {
  const L = res.log;
  const g = (arr, f) => { const o = {}; arr.forEach((x) => { const k = f(x); o[k] = (o[k] || 0) + 1; }); return o; };
  return [
    '### ' + name, '',
    '| Hasil | Simpul |', '|---|---:|',
    '| Opsi dipisah (priceAdd, varian asli) | ' + L.option.length + ' |',
    '| Turunan aktif (priceFrom ± priceAdd) | ' + L.derived.length + ' |',
    '| Varian asli terkunci (priceLock) | ' + L.lockedReal.length + ' |',
    '| Turunan terkunci (priceLock, rumus dicatat) | ' + L.lockedDerived.length + ' |',
    '| Turunan terkunci tanpa rumus curate.js | ' + L.missingCurate.length + ' |',
    '| Opsi tidak terdaftar (dikunci) | ' + L.unknownOption.length + ' |', '',
    'Validasi: ' + val.sim.nodes + ' simpul · berubah dengan price1 ' + val.sim.withMaster + ' · berubah saat API gagal ' + val.sim.noMaster +
      ' · nol ' + val.sim.zero + ' · kesalahan ' + val.errors.length + ' · memakai master ' + val.sim.master + ' · turunan ' + val.sim.derived + ' · terkunci ' + val.sim.locked, '',
    'Alasan kunci (asli, priceLockReason): ' + JSON.stringify(g(L.lockedReal, (x) => x.n.node.priceLockReason)), '',
    'Alasan kunci (turunan): ' + JSON.stringify(g(L.lockedDerived.concat(L.missingCurate), (x) => x.n.node.priceLockReason)), '',
  ].join('\n');
}

function detail(res) {
  const L = res.log, out = [];
  out.push('## Varian yang berhasil dipisahkan (opsi)', '', '| Produk | Varian | ID dasar | price1 | priceAdd | Final = price |', '|---|---|---:|---:|---|---:|');
  L.option.forEach(({ p, n, r, o }) => out.push('| ' + p.name + ' `' + p.id + '` | ' + n.label + ' | ' + r.baseId + ' | ' + rp(r.master) + ' | `' + o.k + '` +' + rp(o.add) + ' | ' + rp(n.node.price) + ' |'));
  out.push('', '## Varian turunan aktif (Elite / Seperti foto)', '', '| Produk | Jenis | priceFrom | priceAdd | Simpul |', '|---|---|---|---|---:|');
  const dg = {};
  L.derived.forEach(({ p, n }) => { const k = p.id + '|' + n.auto + '|' + JSON.stringify(n.node.priceFrom) + '|' + JSON.stringify(n.node.priceAdd || null); (dg[k] = dg[k] || { p, n, c: 0 }).c++; });
  Object.values(dg).forEach(({ p, n, c }) => out.push('| ' + p.name + ' `' + p.id + '` | ' + (n.auto === 'std' ? 'Seperti foto' : 'Elite') + ' | `' + JSON.stringify(n.node.priceFrom) + '` | ' + (n.node.priceAdd ? n.node.priceAdd.map((x) => '`' + x.k + '` +' + rp(x.add)).join(', ') : '—') + ' | ' + c + ' |'));
  out.push('', '## Varian asli terkunci (priceLock)', '', '| Produk | Varian | ID | price | price1 | Alasan |', '|---|---|---:|---:|---:|---|');
  L.lockedReal.forEach(({ p, n, r }) => out.push('| ' + p.name + ' `' + p.id + '` | ' + (n.label || '—') + ' | ' + (r.id || '—') + ' | ' + rp(n.node.price) + ' | ' + rp(r.master) + ' | `' + n.node.priceLockReason + '` ' + r.reason + ' |'));
  out.push('', '## Turunan terkunci (dasar terkunci)', '', '| Produk | Simpul |', '|---|---:|');
  const lg = {}; L.lockedDerived.concat(L.missingCurate).forEach(({ p }) => { lg[p.id] = (lg[p.id] || 0) + 1; });
  Object.entries(lg).forEach(([k, v]) => out.push('| `' + k + '` | ' + v + ' |'));
  return out.join('\n');
}

function main() {
  const args = process.argv.slice(2);
  const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : null; };
  const write = args.indexOf('--write') >= 0;
  const mFile = opt('--master') || path.join(ROOT, 'docs/master-price/data/master-price1-2026-12-17.json');
  const rFile = opt('--report'), jFile = opt('--json');
  const M = JSON.parse(fs.readFileSync(mFile, 'utf8')).price1;

  const db = JSON.parse(fs.readFileSync(DB, 'utf8'));
  const cj = readCatalogJs(JS);
  const out = [];
  let bad = 0, firstRes = null;
  for (const [name, list] of [['data/products.json', db.items], ['v5/js/catalog.js', cj.products]]) {
    const before = snapshot(list);
    const res = annotate(list, M);
    const val = validate(list, before, M);
    if (!firstRes) firstRes = res;
    out.push(report(name, res, val));
    if (val.errors.length) { bad += val.errors.length; console.error(name + ': ' + val.errors.length + ' kesalahan\n  ' + val.errors.slice(0, 20).join('\n  ')); }
  }
  const text = '# Hasil pemisahan komponen harga\n\nDibuat `node tools/hig-price-fields.js` · price1: ' + path.basename(mFile) + '\n\n' + out.join('\n') + '\n' + detail(firstRes) + '\n';
  if (rFile) fs.writeFileSync(rFile, text); else console.log(out.join('\n'));
  if (jFile) fs.writeFileSync(jFile, JSON.stringify({ option: firstRes.log.option.map(({ p, n, o }) => ({ product: p.id, node: n.label, k: o.k, add: o.add, baseId: o.baseId })),
    lockedReal: firstRes.log.lockedReal.map(({ p, n, r }) => ({ product: p.id, node: n.label || '', id: r.id, price: n.node.price, price1: r.master, reason: r.reason })) }, null, 1) + '\n');
  if (bad) { console.error('TIDAK DITULIS: ' + bad + ' kesalahan validasi'); process.exitCode = 1; return; }
  if (!write) { console.log('Uji kering lulus (tidak menulis). Tambah --write untuk menulis.'); return; }
  fs.writeFileSync(DB, JSON.stringify(db, null, 2) + '\n');
  const lines = cj.text.split('\n'), i = lines.findIndex((l) => l.indexOf('XV.PRODUCTS = ') === 0);
  lines[i] = 'XV.PRODUCTS = ' + JSON.stringify(cj.products) + ';';
  fs.writeFileSync(JS, lines.join('\n'));
  console.log('OK  priceAdd / priceFrom / priceLock ditulis.');
}

if (require.main === module) main();
module.exports = { annotate, validate, snapshot, strip };
