/* ==========================================================================
   higprodukID — penghubung katalog situs ke Master Price HIG (databaseallitem.no → price1)
   Fungsi murni (tanpa file / jaringan), dipakai oleh:
     tools/import-shop.js        impor katalog menyimpan higprodukID per produk, varian & sub-varian
     tools/hig-map.js            menambahkan higprodukID ke katalog yang sudah ada (tanpa impor ulang)
     tools/hig-price-report.js   membandingkan harga katalog dengan price1
   Pemetaan SELALU berdasarkan ID: shopId (databaseallitem_web.id) → kunci varian (listvariant.variant)
   → label sub-varian (subvariant.subvariant) → higprodukID. Tidak ada pencocokan nama produk.
   Varian / sub buatan situs (auto: 'std' | 'elite', varian kayu CUBIX, produk lokal) tidak punya
   padanan di master → tidak dipetakan dan tetap memakai harga statis.
   ========================================================================== */
'use strict';

const MAX_ID = 2147483647;   // INT databaseallitem.no
const idOf = (o) => {   // hanya angka atau teks digit (bukan boolean / desimal / kosong)
  const v = o && o.higprodukID;
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\d{1,10}$/.test(v.trim()) ? Number(v) : NaN;
  return Number.isInteger(n) && n > 0 && n <= MAX_ID ? n : null;
};
const num = (v) => { const n = +v; return isFinite(n) && n > 0 ? n : null; };
const txt = (s) => String(s == null ? '' : s).trim();

/* Varian toko: harga = harga varian sendiri, atau (bila kosong) harga sub-varian pertama yang dicentang
   — sama seperti tools/import-shop.js. ID mengikuti sumber harganya. */
function variantId(v) {
  const subs = (v && v.subvariant || []).filter((s) => txt(s && s.subvariant));
  const first = subs.find((s) => s.checked) || subs[0] || {};
  return num(v && v.price) ? idOf(v) : idOf(first);
}

/** Indeks sumber toko: shopId → { top, variants: Map(key → { id, subs: Map(label → id) }), dupKeys }. */
function shopIndex(rows) {
  const out = new Map();
  (rows || []).forEach((r) => {
    if (!r || r.id == null) return;
    const variants = new Map(), dupKeys = new Set();
    (r.listvariant || []).forEach((v) => {
      const key = txt(v && v.variant); if (!key) return;
      if (variants.has(key)) { dupKeys.add(key); return; }
      const subs = new Map(), dupSubs = new Set();
      (v.subvariant || []).forEach((s) => {
        const lab = txt(s && s.subvariant); if (!lab) return;
        if (subs.has(lab)) dupSubs.add(lab); else subs.set(lab, idOf(s));
      });
      dupSubs.forEach((l) => subs.delete(l));   // label ganda = ambigu → tidak dipetakan
      variants.set(key, { id: variantId(v), subs });
    });
    dupKeys.forEach((k) => variants.delete(k));
    out.set(Number(r.id), { top: idOf(r), variants, dupKeys });
  });
  return out;
}

/** Tambahkan higprodukID ke katalog (mengubah items di tempat, idempoten). Hanya field higprodukID yang disentuh. */
function annotate(items, index) {
  const st = { products: 0, mapped: 0, local: 0, noShop: 0, missing: [], nodes: 0, nodesMapped: 0, synthetic: 0 };
  const set = (o, id) => { if (id) o.higprodukID = id; else delete o.higprodukID; return !!id; };
  (items || []).forEach((p) => {
    st.products++;
    delete p.higprodukID;
    (p.variants || []).forEach((v) => { delete v.higprodukID; (v.subs || []).forEach((s) => { delete s.higprodukID; }); });
    if (p.local) { st.local++; return; }                 // produk lokal / turunan (mis. CAPRA Deluxe Ottoman): bukan halaman toko
    if (!p.shopId) { st.noShop++; return; }
    const r = index.get(Number(p.shopId));
    if (!r) { st.missing.push(p.id); return; }
    let any = false;
    st.nodes++; if (set(p, r.top)) { any = true; st.nodesMapped++; }
    (p.variants || []).forEach((v) => {
      if (v.auto) { st.synthetic++; (v.subs || []).forEach(() => st.synthetic++); return; }
      const e = r.variants.get(txt(v.key));
      st.nodes++; if (e && set(v, e.id)) { any = true; st.nodesMapped++; }
      (v.subs || []).forEach((s) => {
        if (s.auto) { st.synthetic++; return; }
        st.nodes++;
        if (e && set(s, e.subs.get(txt(s.label)))) { any = true; st.nodesMapped++; }
      });
    });
    if (any) st.mapped++;
  });
  return st;
}

/* ---------------------------------------------------------------- perbandingan */
/** Harga master yang sah: bilangan bulat positif. price1 di database bertipe TEXT. */
function validPrice(v) {
  if (typeof v === 'number') return Number.isFinite(v) && v > 0 && v < 1e12 ? Math.round(v) : null;
  const s = txt(v);
  if (!/^\d{1,12}(\.\d+)?$/.test(s)) return null;
  const n = Math.round(Number(s));
  return n > 0 ? n : null;
}

/** Simpul harga katalog: produk, varian, sub-varian (dengan jalur untuk laporan). */
function priceNodes(items) {
  const out = [];
  (items || []).forEach((p) => {
    out.push({ path: p.id, product: p, node: p, kind: 'produk' });
    (p.variants || []).forEach((v, i) => {
      out.push({ path: p.id + ' › ' + (v.label || v.key || i), product: p, node: v, kind: v.auto ? 'varian buatan' : 'varian' });
      (v.subs || []).forEach((s, j) => out.push({ path: p.id + ' › ' + (v.label || v.key || i) + ' › ' + (s.label || j), product: p, node: s, kind: s.auto ? 'sub buatan' : 'sub-varian' }));
    });
  });
  return out;
}

/**
 * Bandingkan harga katalog dengan price1.
 * prices: { [no]: price1 } (nilai mentah dari master; divalidasi di sini).
 * Hasil: ringkasan per produk & per simpul harga + daftar perbedaan.
 */
function compare(items, prices, opts) {
  const only = (opts && opts.status) || null;
  const list = (items || []).filter((p) => !only || p.status === only);
  const r = {
    products: list.length, productsMapped: 0, productsUnmapped: [],
    nodes: 0, nodesMapped: 0, nodesUnmapped: 0, same: 0, diff: [], noStaticPrice: [], invalidId: [], notFound: [], invalidPrice: [], synthetic: 0
  };
  list.forEach((p) => {
    let mapped = false;
    priceNodes([p]).forEach((n) => {
      const o = n.node;
      if (/buatan/.test(n.kind)) { r.synthetic++; return; }
      r.nodes++;
      if (o.higprodukID == null) { r.nodesUnmapped++; return; }
      const id = idOf(o);
      if (!id) { r.invalidId.push({ path: n.path, higprodukID: o.higprodukID }); return; }
      mapped = true; r.nodesMapped++;
      if (!Object.prototype.hasOwnProperty.call(prices, id)) { r.notFound.push({ path: n.path, id }); return; }
      const m = validPrice(prices[id]);
      if (m == null) { r.invalidPrice.push({ path: n.path, id, price1: prices[id] }); return; }
      const s = num(o.price);
      if (s == null) { r.noStaticPrice.push({ path: n.path, id, price1: m }); return; }
      if (s === m) r.same++;
      else r.diff.push({ path: n.path, id, web: s, master: m, delta: m - s, was: num(o.was) });
    });
    if (mapped) r.productsMapped++; else r.productsUnmapped.push(p.id);
  });
  return r;
}

module.exports = { MAX_ID, idOf, num, validPrice, variantId, shopIndex, annotate, priceNodes, compare };
