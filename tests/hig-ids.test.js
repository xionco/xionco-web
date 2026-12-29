/* Unit test — pemetaan higprodukID (tools/hig-ids.js) & validasi harga.  Jalankan: node --test tests/ */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const { idOf, validPrice, variantId, shopIndex, annotate, compare } = require('../tools/hig-ids');
const { sourceRows, readCatalogJs } = require('../tools/hig-map');

const ROOT = path.resolve(__dirname, '..');
const SHOP = [
  { id: 17, namaproduk: 'Kyrios - 3 Seater', higprodukID: 4, listvariant: [   // ID produk sengaja beda (data toko sering begitu)
    { variant: 'Fabric-BLACK', price: '3978000', higprodukID: 69, subvariant: [] },
    { variant: ' Fabric-BLUE ', price: '3978000', higprodukID: 69, subvariant: [] }] },
  { id: 78, namaproduk: 'SOMNO - Platform Bed', listvariant: [
    { variant: 'Fabric-MID GREY', subvariant: [   // varian tanpa harga & ID → ID sub pertama yang dicentang
      { subvariant: '90cm', price: '2040000', higprodukID: 124, checked: false },
      { subvariant: '120cm', price: '2260000', higprodukID: 116, checked: true }] }] },
  { id: 5, namaproduk: 'Ganda', listvariant: [
    { variant: 'A', price: '1', higprodukID: 1 }, { variant: 'A', price: '2', higprodukID: 2 },   // kunci ganda → ambigu
    { variant: 'B', price: '3', higprodukID: 3, subvariant: [{ subvariant: 'x', higprodukID: 7 }, { subvariant: 'x', higprodukID: 8 }] }] },
  { id: 6, namaproduk: 'ID rusak', higprodukID: 'abc', listvariant: [{ variant: 'A', price: '5', higprodukID: -3 }, { variant: 'B', price: '5', higprodukID: 1.5 }] }
];
const items = () => [
  { id: 'kyrios', shopId: 17, name: 'KYRIOS', price: 3978000, was: 7625000, variants: [
    { key: 'Fabric-BLACK', label: 'Black', price: 3978000, was: 7625000, subs: [] },
    { key: 'Fabric-BLUE', label: 'Blue', price: 3978000, was: 7625000, subs: [] },
    { key: 'Elite-EC01', label: 'EC01 Walnut', price: 4228000, auto: 'elite', subs: [] }] },
  { id: 'somno', shopId: 78, price: 2260000, variants: [{ key: 'Fabric-MID GREY', price: 2260000, subs: [{ label: '90cm', price: 2040000 }, { label: '120cm', price: 2260000 }, { label: '200cm', price: 3250000 }] }] },
  { id: 'ganda', shopId: 5, price: 1, variants: [{ key: 'A', price: 1 }, { key: 'B', price: 3, subs: [{ label: 'x', price: 3 }] }] },
  { id: 'rusak', shopId: 6, price: 5, variants: [{ key: 'A', price: 5 }, { key: 'B', price: 5 }] },
  { id: 'capra-deluxe-ottoman', shopId: 17, local: true, price: 2714000, higprodukID: 999, variants: [] },   // turunan lokal: jangan mewarisi ID
  { id: 'lokal', price: 100 },
  { id: 'hilang', shopId: 404, price: 100 }
];

test('idOf: hanya bilangan bulat positif dalam rentang INT', () => {
  assert.equal(idOf({ higprodukID: 69 }), 69);
  assert.equal(idOf({ higprodukID: '69' }), 69);
  for (const v of [0, -1, 1.5, 'abc', null, undefined, 2147483648, '', true]) assert.equal(idOf({ higprodukID: v }), null, String(v));
});

test('variantId: ID mengikuti sumber harga varian', () => {
  assert.equal(variantId(SHOP[0].listvariant[0]), 69);
  assert.equal(variantId(SHOP[1].listvariant[0]), 116);   // tanpa harga → sub dicentang
  assert.equal(variantId({ variant: 'v', price: '10', subvariant: [{ subvariant: 's', higprodukID: 5 }] }), null);   // punya harga sendiri tanpa ID → tidak dipetakan
});

test('annotate: berdasarkan shopId + kunci varian + label sub, bukan nama', () => {
  const L = items(), st = annotate(L, shopIndex(SHOP));
  const [k, s, g, r, ot, lok, hil] = L;
  assert.equal(k.higprodukID, 4);
  assert.deepEqual(k.variants.map((v) => v.higprodukID), [69, 69, undefined]);   // spasi di kunci toko dirapikan; Elite (auto) tidak dipetakan
  assert.equal(s.variants[0].higprodukID, 116);
  assert.deepEqual(s.variants[0].subs.map((x) => x.higprodukID), [124, 116, undefined]);   // 200cm tidak ada di toko
  assert.equal(g.variants[0].higprodukID, undefined, 'kunci ganda = ambigu');
  assert.equal(g.variants[1].higprodukID, 3);
  assert.equal(g.variants[1].subs[0].higprodukID, undefined, 'label sub ganda = ambigu');
  assert.equal(r.higprodukID, undefined); assert.equal(r.variants[0].higprodukID, undefined); assert.equal(r.variants[1].higprodukID, undefined);
  assert.equal(ot.higprodukID, 22, 'produk lokal tidak mewarisi ID induk; memakai ID sendiri dari ID_ADDS');
  assert.equal(lok.higprodukID, undefined); assert.equal(hil.higprodukID, undefined);
  assert.deepEqual(st.missing, ['hilang']);
  assert.equal(st.local, 1); assert.equal(st.noShop, 1); assert.equal(st.synthetic, 1);
});

test('annotate: idempoten & hanya menyentuh higprodukID', () => {
  const idx = shopIndex(SHOP), A = items(); annotate(A, idx);
  const once = JSON.stringify(A); annotate(A, idx);
  assert.equal(JSON.stringify(A), once);
  const strip = (o) => JSON.stringify(o, (k, v) => (k === 'higprodukID' ? undefined : v));
  const B = items(); B.forEach((p) => { delete p.higprodukID; });
  const C = items(); C.forEach((p) => { delete p.higprodukID; }); annotate(C, idx);
  assert.equal(strip(C), strip(B));
});

test('validPrice: price1 TEXT → bilangan bulat > 0, selain itu null (tidak pernah 0)', () => {
  assert.equal(validPrice('3978000'), 3978000);
  assert.equal(validPrice(3978000), 3978000);
  assert.equal(validPrice(' 1500.4 '), 1500);
  for (const v of ['', 'X', '0', 0, -1, null, undefined, NaN, Infinity, '1e6', '12a']) assert.equal(validPrice(v), null, String(v));
});

test('compare: sama / beda / tidak ditemukan / ID & harga tidak sah / tanpa harga statis', () => {
  const L = [
    { id: 'a', status: 'aktif', price: 100, higprodukID: 1 },
    { id: 'b', status: 'aktif', price: 100, was: 150, higprodukID: 2 },
    { id: 'c', status: 'aktif', price: 100, higprodukID: 3 },
    { id: 'd', status: 'aktif', price: 100, higprodukID: 'x' },
    { id: 'e', status: 'aktif', price: 100, higprodukID: 5 },
    { id: 'f', status: 'aktif', price: null, higprodukID: 6 },
    { id: 'g', status: 'draft', price: 100 },
    { id: 'h', status: 'aktif', price: 100, variants: [{ key: 'E', price: 120, auto: 'elite' }] }
  ];
  const r = compare(L, { 1: '100', 2: '120', 5: 'X', 6: '50' });
  assert.equal(r.same, 1);
  assert.deepEqual(r.diff, [{ path: 'b', id: 2, web: 100, master: 120, delta: 20, was: 150 }]);
  assert.deepEqual(r.notFound, [{ path: 'c', id: 3 }]);
  assert.equal(r.invalidId.length, 1);
  assert.deepEqual(r.invalidPrice, [{ path: 'e', id: 5, price1: 'X' }]);
  assert.deepEqual(r.noStaticPrice, [{ path: 'f', id: 6, price1: 50 }]);
  assert.equal(r.synthetic, 1);
  assert.deepEqual(r.productsUnmapped, ['d', 'g', 'h']);   // ID tidak sah = tidak terpetakan
  assert.equal(compare(L, {}, { status: 'draft' }).products, 1);
});

test('katalog repo: higprodukID di data/products.json & v5/js/catalog.js = hasil pemetaan dari sumber toko', () => {
  const idx = shopIndex(sourceRows(ROOT));
  const ids = (list) => JSON.stringify(list.map((p) => [p.id, p.higprodukID, (p.variants || []).map((v) => [v.higprodukID, (v.subs || []).map((s) => s.higprodukID)])]));
  const db = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/products.json'), 'utf8')).items;
  const want = JSON.parse(JSON.stringify(db)); annotate(want, idx);
  assert.equal(ids(db), ids(want), 'jalankan: node tools/hig-map.js');
  const cj = readCatalogJs(path.join(ROOT, 'v5/js/catalog.js')).products;
  const want2 = JSON.parse(JSON.stringify(cj)); annotate(want2, idx);
  assert.equal(ids(cj), ids(want2));
  // tidak ada ID tidak sah di katalog
  db.forEach((p) => [p].concat(p.variants || [], ...(p.variants || []).map((v) => v.subs || [])).forEach((o) => {
    if (o.higprodukID != null) assert.ok(idOf(o), p.id + ': ' + o.higprodukID);
  }));
});
