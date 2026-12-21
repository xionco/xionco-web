#!/usr/bin/env node
/* USULAN pemisahan Base Price (HIG) + komponen tambahan situs — ANALISIS SAJA, tidak mengubah katalog.

   node tools/hig-components.js [--out docs/master-price/komponen-harga.md] [--json docs/master-price/data/komponen-usulan.json]

   Untuk setiap simpul harga produk aktif (asli & buatan) ditentukan sumber harganya:
     base     harga = price1 ID-nya                                  → Final = Base
     option   harga = price1 ID-nya + tambahan seragam (bukti: varian lain ID sama = master) → Final = Base + opsi
     derived  varian buatan (Seperti foto / Elite) = simpul dasar + tambahan tetap curate.js → Final = Final(dasar) + tambahan
     locked   tanpa ID, ID salah, tertukar, salah ketik, selisih belum terbukti (termasuk pola ×1,15) → harga statis, master TIDAK dipakai
   Lalu disimulasikan: Final sesudah pemisahan (master snapshot & master gagal) harus = harga situs sekarang untuk SEMUA simpul. */
'use strict';
const fs = require('fs');
const path = require('path');
const { validPrice } = require('./hig-ids');
const { classify, nodesOf } = require('./hig-classify');

const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'docs/master-price/data');
// konstanta Elite di tools/curate.js (C138) — dipakai hanya untuk MEMVERIFIKASI tambahan yang ditemukan di data
const ELITE_ADDS = new Set([100000, 180000, 250000, 430000, 150000, 325000, 340000, 0]);
const rp = (n) => (n == null ? '—' : (n < 0 ? '−' : '') + 'Rp' + Math.abs(Math.round(n)).toLocaleString('id-ID'));

const minOf = (L) => L.reduce((a, v) => (v.price && (!a.price || v.price < a.price) ? v : a), L[0]);

/** Semua simpul (asli + buatan) dengan referensi objek & induk, urut seperti di katalog. */
function allNodes(p) {
  const out = [];
  const vs = p.variants || [];
  if (!vs.length || !vs.some((v) => !v.auto)) out.push({ ref: p.id, label: '', node: p, auto: null, scope: 'product' });
  vs.forEach((v, vi) => {
    if (v.price != null || !(v.subs || []).length) out.push({ ref: p.id + '›' + vi, label: v.label, node: v, auto: v.auto || null, group: v.group || '', scope: 'variant', v });
    (v.subs || []).forEach((s, si) => out.push({ ref: p.id + '›' + vi + '›' + si, label: v.label + ' › ' + s.label, node: s, auto: s.auto || null, group: v.group || '', scope: 'sub', v, parentAuto: v.auto || null }));
  });
  return out;
}

/** Simpul dasar dari varian buatan, mengikuti aturan tools/curate.js (Elite = minOf kain / kulit sintetis; sub = varian induk / min sub). */
function baseOfSynthetic(p, n) {
  const real = (p.variants || []).filter((v) => !v.auto);
  if (n.scope === 'variant') {
    if (!real.length) return { node: p, ref: p.id };                                   // produk tanpa varian asli → harga produk
    const fx = /faux/i.test(n.group);
    const pool = real.filter((v) => (fx ? /faux/i.test(v.group || '') : !/faux/i.test(v.group || '')));
    const b = minOf(pool.length ? pool : real);
    return { node: b, ref: p.id + '›' + p.variants.indexOf(b) };
  }
  // sub buatan: induknya varian asli
  const realSubs = (n.v.subs || []).filter((s) => !s.auto);
  if (realSubs.length) { const b = minOf(realSubs); return { node: b.price ? b : n.v, ref: b.price ? p.id + '›' + p.variants.indexOf(n.v) + '›' + n.v.subs.indexOf(b) : p.id + '›' + p.variants.indexOf(n.v) }; }
  return { node: n.v, ref: p.id + '›' + p.variants.indexOf(n.v) };
}

function analyse(items, M) {
  const cls = classify(items, M, {});
  const status = new Map(cls.diffRows.map((r) => [r.product + '|' + r.variant, r]));
  const rows = [];
  for (const p of items) {
    const ns = allNodes(p);
    const byRef = new Map();
    const real = nodesOf(p).filter((n) => !n.auto);
    // 1) simpul asli
    for (const n of ns.filter((x) => !x.auto)) {
      const web = n.node.price, id = n.node.higprodukID, m = id ? validPrice(M[id]) : null;
      const st = status.get(p.id + '|' + (n.label || '—'));
      let r;
      if (!web) r = { kind: 'none', reason: 'tanpa harga (melalui penawaran)' };
      else if (!id) r = { kind: 'locked', reason: 'tanpa higprodukID', code: 'missing_mapping' };
      else if (!m) r = { kind: 'locked', reason: 'price1 tidak valid / tidak ada', code: 'invalid_master' };
      else if (web === m) r = { kind: 'base', baseId: id, add: 0 };
      else if (st && /opsi/.test(st.status)) {
        const add = web - m;
        r = { kind: 'option', baseId: id, add, group: n.scope === 'sub' ? n.node.label : (n.group || n.label), reason: st.cause };
      } else r = { kind: 'locked', reason: st ? st.status + ' — ' + st.cause : 'selisih tanpa klasifikasi', code: (st && st.code) || 'unexplained' };
      Object.assign(r, { product: p.id, name: p.name, ref: n.ref, label: n.label || '—', web, master: m, id: id || null });
      byRef.set(n.ref, r); rows.push(r);
    }
    void real;
    // 2) simpul buatan
    for (const n of ns.filter((x) => x.auto)) {
      const b = baseOfSynthetic(p, n), br = byRef.get(b.ref);
      const web = n.node.price, add = web != null && b.node.price != null ? web - b.node.price : null;
      let r;
      if (!br || br.kind === 'none') r = { kind: 'none', reason: 'dasar tanpa harga' };
      else if (n.auto === 'std' && add !== 0) r = { kind: 'locked', reason: 'Seperti foto ≠ harga dasar', code: 'derived_rule' };
      else if (n.auto === 'elite' && !ELITE_ADDS.has(add)) r = { kind: 'locked', reason: 'tambahan Elite ' + rp(add) + ' tidak ada di tabel curate.js', code: 'derived_rule' };
      else if (br.kind === 'locked') r = { kind: 'locked', reason: 'dasar terkunci (' + br.label + ')', code: 'base_locked', from: b.ref, add };
      else r = { kind: 'derived', from: b.ref, fromLabel: br.label, add, rule: n.auto === 'std' ? 'std' : 'elite' };
      Object.assign(r, { product: p.id, name: p.name, ref: n.ref, label: n.label, web, auto: n.auto, baseKind: br && br.kind });
      rows.push(r);
      byRef.set(n.ref, r);
    }
  }
  return rows;
}

/** Final sesudah pemisahan: base/option dari master (atau cadangan statis Base), derived dari dasarnya, locked statis. */
function simulate(rows, M) {
  const by = new Map(rows.map((r) => [r.ref, r]));
  const fin = (r, useMaster, seen = 0) => {
    if (seen > 5) return NaN;
    if (r.kind === 'none') return r.web;
    if (r.kind === 'locked') return r.web;
    if (r.kind === 'base' || r.kind === 'option') {
      const staticBase = r.web - (r.add || 0);
      const m = useMaster ? validPrice(M[r.baseId]) : null;
      return (m || staticBase) + (r.add || 0);
    }
    if (r.kind === 'derived') return fin(by.get(r.from), useMaster, seen + 1) + r.add;
    return NaN;
  };
  return rows.map((r) => ({ ref: r.ref, web: r.web, withMaster: fin(r, true), noMaster: fin(r, false) }));
}

function md(rows, sim, meta) {
  const c = (k, f = () => true) => rows.filter((r) => r.kind === k && f(r)).length;
  const bad = sim.filter((s) => s.web !== s.withMaster || s.web !== s.noMaster);
  const L = [];
  L.push('# Usulan pemisahan Base Price + komponen tambahan', '');
  L.push('Dibuat `node tools/hig-components.js` · price1: ' + meta.master + ' · katalog aktif `data/products.json`. **Usulan — katalog belum diubah.**', '');
  L.push('## Ringkasan simpul harga (188 produk aktif)', '');
  L.push('| Sumber harga sesudah pemisahan | Asli | Buatan situs | Final |', '|---|---:|---:|---|');
  L.push('| `base` — Base = price1 | ' + c('base') + ' | — | = Base |');
  L.push('| `option` — Base = price1 + tambahan opsi (terbukti) | ' + c('option') + ' | — | Base + opsi |');
  L.push('| `derived` — Seperti foto / Elite dari simpul dasar | — | ' + c('derived') + ' | Final dasar + tambahan curate.js |');
  L.push('| `locked` — harga statis, master tidak dipakai | ' + c('locked', (r) => !r.auto) + ' | ' + c('locked', (r) => !!r.auto) + ' | = harga sekarang |');
  L.push('| `none` — tanpa harga (penawaran) | ' + c('none', (r) => !r.auto) + ' | ' + c('none', (r) => !!r.auto) + ' | — |');
  L.push('| **Total** | **' + rows.filter((r) => !r.auto).length + '** | **' + rows.filter((r) => r.auto).length + '** | |', '');
  L.push('**Validasi sebelum/sesudah:** ' + sim.length + ' simpul disimulasikan dua kali (price1 snapshot & API gagal). Beda dari harga sekarang: **' + bad.length + '**.', '');

  // komponen opsi
  const opt = {};
  rows.filter((r) => r.kind === 'option').forEach((r) => { const k = r.product + '|' + r.group + '|' + r.add; (opt[k] = opt[k] || { product: r.product, name: r.name, group: r.group, add: r.add, base: r.baseId, master: r.web - r.add, labels: [] }).labels.push(r.label); });
  L.push('## Komponen opsi (dipisah dari harga varian)', '');
  L.push('| Produk | Grup / opsi | higprodukID dasar | Base (price1) | Tambahan | Final = sekarang | Varian |', '|---|---|---:|---:|---:|---:|---|');
  Object.values(opt).forEach((o) => L.push('| ' + o.name + ' `' + o.product + '` | ' + o.group + ' | ' + o.base + ' | ' + rp(o.master) + ' | ' + rp(o.add) + ' | ' + rp(o.master + o.add) + ' | ' + o.labels.join(', ') + ' |'));
  L.push('');

  // Elite & std
  const el = {};
  rows.filter((r) => r.auto).forEach((r) => { const k = r.product + '|' + r.kind + '|' + r.auto + '|' + r.add + '|' + (r.fromLabel || r.reason || ''); (el[k] = el[k] || { r, n: 0 }).n++; });
  L.push('## Varian buatan (Seperti foto / Elite)', '');
  L.push('| Produk | Jenis | Simpul dasar | Tambahan | Sumber sesudah | Jumlah simpul | Keterangan |', '|---|---|---|---:|---|---:|---|');
  Object.values(el).forEach(({ r, n }) => L.push('| ' + r.name + ' `' + r.product + '` | ' + (r.auto === 'std' ? 'Seperti foto' : 'Elite') + ' | ' + (r.fromLabel || '—') + ' | ' + rp(r.add) + ' | ' + r.kind + ' | ' + n + ' | ' + (r.reason || (r.baseKind === 'option' ? 'dasar = opsi' : '')) + ' |'));
  L.push('');

  // locked asli
  L.push('## Harga terkunci (statis, tidak ikut master)', '');
  L.push('| Produk | Varian | ID | Harga sekarang | price1 | Alasan |', '|---|---|---:|---:|---:|---|');
  rows.filter((r) => r.kind === 'locked' && !r.auto).forEach((r) => L.push('| ' + r.name + ' `' + r.product + '` | ' + r.label + ' | ' + (r.id || '—') + ' | ' + rp(r.web) + ' | ' + rp(r.master) + ' | ' + r.reason + ' |'));
  L.push('');
  if (bad.length) { L.push('## ⚠ Simpul yang berubah', ''); bad.forEach((b) => L.push('- `' + b.ref + '` sekarang ' + rp(b.web) + ' · master ' + rp(b.withMaster) + ' · gagal ' + rp(b.noMaster))); }
  return L.join('\n');
}

function main() {
  const args = process.argv.slice(2);
  const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : null; };
  const out = opt('--out'), json = opt('--json');
  const mFile = args[0] || path.join(DATA, 'master-price1-2026-12-17.json');
  const M = JSON.parse(fs.readFileSync(mFile, 'utf8')).price1;
  const items = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/products.json'), 'utf8')).items.filter((p) => p.status === 'aktif');
  const rows = analyse(items, M);
  const sim = simulate(rows, M);
  const text = md(rows, sim, { master: path.basename(mFile) });
  if (out) fs.writeFileSync(out, text + '\n'); else process.stdout.write(text + '\n');
  if (json) fs.writeFileSync(json, JSON.stringify({ note: 'USULAN — belum diterapkan ke katalog', master: path.basename(mFile), nodes: rows.map((r) => { const o = Object.assign({}, r); delete o.name; return o; }) }, null, 1) + '\n');
  const bad = sim.filter((s) => s.web !== s.withMaster || s.web !== s.noMaster);
  if (bad.length) { console.error('PERUBAHAN HARGA: ' + bad.length); process.exitCode = 1; }
}

if (require.main === module) main();
module.exports = { analyse, simulate, allNodes, baseOfSynthetic };
