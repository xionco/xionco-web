/* Test — shared/master-price.js (XMP) & integrasinya di shared/db.js.  Jalankan: node --test tests/ */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const XMP = require('../shared/master-price.js');

const ROOT = path.resolve(__dirname, '..');
const clone = (o) => JSON.parse(JSON.stringify(o));
function memStore(init) { const m = Object.assign({}, init); return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; }, _m: m }; }
/** fetch palsu: handler(url) → { status, body } | Promise; mencatat URL. */
function fakeFetch(handler) {
  const f = (url, init) => {
    f.calls.push(url);
    return Promise.resolve(handler(url, init)).then((r) => {
      if (r instanceof Error) throw r;
      return { ok: r.status >= 200 && r.status < 300, status: r.status, json: () => (typeof r.body === 'string' ? Promise.reject(new Error('json')) : Promise.resolve(r.body)) };
    });
  };
  f.calls = [];
  return f;
}
const idsIn = (url) => new URL(url, 'http://x').searchParams.get('ids').split(',').map(Number);
const okFrom = (table) => (url) => ({ status: 200, body: { ok: true, prices: Object.fromEntries(idsIn(url).filter((i) => table[i]).map((i) => [i, table[i]])) } });

const CATALOG = () => [
  { id: 'kyrios', status: 'aktif', price: 3978000, was: 7625000, higprodukID: 4, variant: 0, variants: [
    { key: 'Fabric-BLACK', price: 3978000, was: 7625000, higprodukID: 69, subs: [] },
    { key: 'Fabric-BLUE', price: 3978000, was: 7625000, higprodukID: 69, subs: [] },
    { key: 'Elite-EC01', price: 4228000, was: 7875000, auto: 'elite', subs: [] }] },
  { id: 'somno', status: 'aktif', price: 2260000, was: 4332000, variant: 0, variants: [
    { key: 'Fabric-MID GREY', price: 2260000, was: 4332000, higprodukID: 116, subs: [
      { label: '90cm', price: 2040000, was: 3910000, higprodukID: 124 },
      { label: '120cm', price: 2260000, was: 4332000, higprodukID: 116, on: true },
      { label: '160cm', price: 2700000, was: 5180000, higprodukID: 118 },
      { label: 'Seperti foto', price: 2260000, auto: 'std' }] }] },
  { id: 'lucid', status: 'aktif', price: 1150000, was: null, higprodukID: 86, variants: [] },
  { id: 'cruiseo', status: 'aktif', price: 19350000, was: 32250000, higprodukID: 4, variants: [] },   // salah petakan di toko (ID lampu)
  { id: 'tanya', status: 'aktif', price: null, higprodukID: 500, variants: [] },
  { id: 'lokal', status: 'aktif', price: 900000, variants: [] }
];
const MASTER = { 4: 516000, 69: 4100000, 86: 1150000, 116: 2400000, 118: 2700000, 124: 2040000, 500: 777000 };

/* ------------------------------------------------------------------ collectIds / apply */
test('collectIds: unik, urut, tanpa varian buatan, tanpa ID produk bervarian, tanpa simpul tanpa harga', () => {
  assert.deepEqual(XMP.collectIds(CATALOG()), [4, 69, 86, 116, 118, 124]);   // 4 dari cruiseo (tanpa varian), bukan dari kyrios; 500 (tanya) tanpa harga statis
  assert.deepEqual(XMP.collectIds([{ higprodukID: true, price: 1 }, { higprodukID: '7', price: 1 }, { higprodukID: 0, price: 1 }, { higprodukID: 1.5, price: 1 }]), [7]);
});

test('apply: price1 jadi harga jual; harga coret tetap; varian buatan & tanpa ID tetap', () => {
  const L = CATALOG(), before = clone(L);
  const st = XMP.apply(L, MASTER);
  const [k, s, lu, cr, ta, lo] = L;
  assert.deepEqual(k.variants.map((v) => v.price), [4100000, 4100000, 4228000]);   // Elite (auto) tidak disentuh
  assert.equal(k.price, 4100000, 'harga listing ikut varian bawaan');
  assert.deepEqual(s.variants[0].subs.map((x) => x.price), [2040000, 2400000, 2700000, 2260000]);
  assert.equal(s.variants[0].price, 2400000);
  assert.equal(s.price, 2400000, 'listing = sub bawaan (on) varian bawaan');
  assert.equal(lu.price, 1150000);
  assert.equal(cr.price, 19350000, 'selisih > 50% = anomali → harga statis dipertahankan');
  assert.equal(ta.price, null, 'produk tanpa harga statis tidak tiba-tiba diberi harga');
  assert.equal(lo.price, 900000);
  // harga coret tidak berubah di mana pun
  const was = (list) => JSON.stringify(list.map((p) => [p.was, (p.variants || []).map((v) => [v.was, (v.subs || []).map((x) => x.was)])]));
  assert.equal(was(L), was(before));
  assert.deepEqual(st.kept, [{ path: 'cruiseo', id: 4, web: 19350000, master: 516000, add: 0 }]);
  assert.equal(st.applied, 4); assert.equal(st.listing, 2);
});

test('apply: tidak pernah menulis 0 / kosong / harga tidak sah', () => {
  const L = CATALOG();
  XMP.apply(L, { 69: 0, 116: '', 124: 'X', 118: -5, 86: null, 4: 1e13 });
  const flat = []; L.forEach((p) => { flat.push(p.price); (p.variants || []).forEach((v) => { flat.push(v.price); (v.subs || []).forEach((x) => flat.push(x.price)); }); });
  assert.deepEqual(flat, (() => { const f = []; CATALOG().forEach((p) => { f.push(p.price); (p.variants || []).forEach((v) => { f.push(v.price); (v.subs || []).forEach((x) => f.push(x.price)); }); }); return f; })());
  assert.equal(XMP.apply(CATALOG(), null).applied, 0);
});

test('apply: produk dengan banyak varian (60 varian × 3 sub) diproses semua, listing konsisten', () => {
  const variants = Array.from({ length: 60 }, (_, i) => ({ key: 'V' + i, price: 1000 + i, higprodukID: 1000 + i, subs: [0, 1, 2].map((j) => ({ label: 'S' + j, price: 2000 + i * 10 + j, higprodukID: 5000 + i * 10 + j, on: j === 1 })) }));
  const p = { id: 'besar', status: 'aktif', price: 2011, variant: 1, variants };
  const prices = {}; variants.forEach((v) => { prices[v.higprodukID] = v.price + 1; v.subs.forEach((s) => { prices[s.higprodukID] = s.price + 1; }); });
  const st = XMP.apply([p], prices);
  assert.equal(st.applied, 60 * 4);
  assert.equal(p.price, 2012, 'listing = sub "on" dari varian bawaan (indeks 1)');
  assert.equal(XMP.defaultOf(p), p.price);
});

/* ------------------------------------------------------------------ load: batch, cache, gagal */
test('load: batch ≤100 ID per permintaan, ID urut & unik', async () => {
  const ids = Array.from({ length: 250 }, (_, i) => i + 1), table = Object.fromEntries(ids.map((i) => [i, i * 1000]));
  const f = fakeFetch(okFrom(table));
  const r = await XMP.load({ ids, endpoint: '/api/master-price', fetch: f, storage: memStore() });
  assert.equal(r.ok, true); assert.equal(r.source, 'network');
  assert.equal(f.calls.length, 3);
  assert.deepEqual(f.calls.map((u) => idsIn(u).length), [100, 100, 50]);
  assert.equal(Object.keys(r.prices).length, 250);
});

test('load: permintaan bersamaan untuk ID yang sama hanya sekali ke jaringan', async () => {
  const f = fakeFetch((url) => new Promise((res) => setTimeout(() => res(okFrom(MASTER)(url)), 20)));
  const a = XMP.load({ ids: [69, 86], endpoint: '/e', fetch: f }), b = XMP.load({ ids: [69, 86], endpoint: '/e', fetch: f });
  const [ra, rb] = await Promise.all([a, b]);
  assert.equal(f.calls.length, 1);
  assert.deepEqual(ra.prices, rb.prices);
});

test('load: cache perangkat 10 menit dipakai tanpa jaringan; kedaluwarsa / beda ID → ambil lagi', async () => {
  const st = memStore(); let t = 1_000_000;
  const f = fakeFetch(okFrom(MASTER));
  const opts = () => ({ ids: [69, 86], endpoint: '/e', fetch: f, storage: st, now: () => t });
  assert.equal((await XMP.load(opts())).source, 'network');
  t += 5 * 60 * 1000;
  const c = await XMP.load(opts());
  assert.equal(c.source, 'cache'); assert.deepEqual(c.prices, { 69: 4100000, 86: 1150000 });
  assert.equal(f.calls.length, 1);
  t += 6 * 60 * 1000;   // > 10 menit
  assert.equal((await XMP.load(opts())).source, 'network');
  assert.equal(f.calls.length, 2);
  assert.equal((await XMP.load(Object.assign(opts(), { ids: [69] }))).source, 'network', 'set ID beda tidak memakai cache');
  st.setItem(XMP.KEY, '{rusak'); assert.equal((await XMP.load(opts())).source, 'network', 'cache rusak diabaikan');
});

test('load: timeout → fallback (harga statis), respons terlambat disimpan untuk pemuatan berikutnya', async () => {
  const st = memStore(), logs = [];
  // batas tunggu halaman 20 ms; permintaan sendiri boleh berjalan sampai 4 × 20 ms → respons 50 ms masih diterima
  const f = fakeFetch((url) => new Promise((res) => setTimeout(() => res(okFrom(MASTER)(url)), 50)));
  const r = await XMP.load({ ids: [69], endpoint: '/e', fetch: f, storage: st, timeout: 20, log: (e) => logs.push(e) });
  assert.equal(r.ok, false); assert.equal(r.prices, null); assert.equal(r.source, 'none');
  assert.match(logs[0], /timeout/);
  await new Promise((res) => setTimeout(res, 120));
  const c = await XMP.load({ ids: [69], endpoint: '/e', fetch: fakeFetch(() => ({ status: 500 })), storage: st });
  assert.equal(c.source, 'cache'); assert.deepEqual(c.prices, { 69: 4100000 });
});

test('load: server mati / HTTP error / JSON rusak / respons tidak sah → fallback, cache tidak ditulis', async () => {
  const cases = [
    () => new Error('Failed to fetch'),
    () => ({ status: 503, body: { ok: false } }),
    () => ({ status: 502, body: { ok: false, error: 'server harga 500' } }),
    () => ({ status: 200, body: '<html>' }),
    () => ({ status: 200, body: { ok: false } }),
    () => ({ status: 200, body: { ok: true, prices: [1, 2] } }),
    () => ({ status: 200, body: null })
  ];
  for (const h of cases) {
    const st = memStore();
    const r = await XMP.load({ ids: [69, 86], endpoint: '/e', fetch: fakeFetch(h), storage: st, log: () => {} });
    assert.equal(r.ok, false, String(h)); assert.equal(r.prices, null);
    assert.equal(st.getItem(XMP.KEY), null, 'error tidak boleh disimpan sebagai cache');
  }
  // semua-atau-tidak: satu batch gagal → tidak ada harga master sama sekali
  const ids = Array.from({ length: 150 }, (_, i) => i + 1);
  const f = fakeFetch((url) => (idsIn(url)[0] === 101 ? { status: 500, body: {} } : okFrom({ 1: 5 })(url)));
  assert.equal((await XMP.load({ ids, endpoint: '/e', fetch: f, log: () => {} })).prices, null);
});

test('load: hanya ID yang diminta & harga sah yang diterima dari respons', async () => {
  const f = fakeFetch(() => ({ status: 200, body: { ok: true, prices: { 69: 4100000, 86: '0', 999: 5, 116: 'abc', 118: '2700000' } } }));
  const r = await XMP.load({ ids: [69, 86, 116, 118], endpoint: '/e', fetch: f });
  assert.deepEqual(r.prices, { 69: 4100000, 118: 2700000 });
});

/* ------------------------------------------------------------------ shared/db.js (sandbox browser) */
function boot({ features, fetchMaster, localProducts }) {
  const products = { app: 'XIONCO', kind: 'products', updated: null, items: CATALOG() };
  const pricing = { app: 'XIONCO', kind: 'pricing', updated: null, pricing: { subs: { 'kursi.sofa': { opts: { 'arm.rolled': { f: 1, add: 600000 } } } } } };
  const files = { 'data/products.json': products, 'data/checks.json': null, 'data/pricing.json': pricing, 'data/features.json': { app: 'XIONCO', kind: 'features', features: features || {} } };
  const masterCalls = [], ls = memStore(localProducts ? { 'xionco.db.products': JSON.stringify(localProducts) } : {}), warns = [];
  const resp = (status, body) => ({ ok: status === 200, status, json: () => Promise.resolve(body) });
  const win = {
    XV: { PRODUCTS: [] }, localStorage: ls, location: { hostname: 'xionco.example', protocol: 'https:' },
    document: { currentScript: { src: 'https://xionco.example/shared/db.js' } },
    console: { warn: (m) => warns.push(m), log() {}, error() {} },
    CustomEvent: function (n, o) { this.type = n; this.detail = o && o.detail; }, dispatchEvent() {}, addEventListener() {},
    setTimeout, clearTimeout, Promise, JSON, Object, Array, Date, Math, URL, Number, String, isFinite,
    XC: { setPricing(p) { win.XC.got = JSON.parse(JSON.stringify(p)); } },
    fetch(url) {
      const u = String(url).replace('https://xionco.example/', '');
      if (u.indexOf('api/master-price') === 0) { masterCalls.push(u); return fetchMaster ? Promise.resolve(fetchMaster(u)).then((r) => (r instanceof Error ? Promise.reject(r) : resp(r.status, r.body))) : Promise.reject(new Error('offline')); }
      return Promise.resolve(u in files && files[u] ? resp(200, JSON.parse(JSON.stringify(files[u]))) : resp(404, null));
    }
  };
  win.window = win; win.self = win;
  const ctx = vm.createContext(win);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'shared/price-calc.js'), 'utf8'), ctx);   // urutan sama dengan v5/index.html
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'shared/master-price.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'shared/db.js'), 'utf8'), ctx);
  return win.XVDB.ready.then(() => ({ win, DB: win.XVDB, masterCalls, warns, pricing }));
}
const byId = (L) => Object.fromEntries(L.map((p) => [p.id, p]));

test('db.js: fitur mati (bawaan) → tidak ada permintaan, harga statis', async () => {
  const { win, masterCalls } = await boot({ features: {} });
  assert.equal(masterCalls.length, 0);
  assert.equal(byId(win.XV.PRODUCTS).kyrios.variants[0].price, 3978000);
  assert.equal(win.XVDB.masterPrice().on, false);
});

test('db.js: fitur nyala → harga master di XV.PRODUCTS (listing/detail/tas/checkout); products() & pricing tetap statis', async () => {
  const { win, DB, masterCalls, pricing } = await boot({ features: { masterPrice: true }, fetchMaster: (u) => okFrom(MASTER)(u) });
  assert.equal(masterCalls.length, 1, 'satu batch untuk seluruh katalog');
  assert.deepEqual(idsIn('/' + masterCalls[0]), [4, 69, 86, 116, 118, 124]);   // 500 tanpa harga statis → tidak diminta
  const P = byId(win.XV.PRODUCTS);
  assert.equal(P.kyrios.price, 4100000); assert.equal(P.kyrios.variants[0].price, 4100000); assert.equal(P.kyrios.was, 7625000);
  assert.equal(P.cruiseo.price, 19350000, 'anomali tetap statis');
  // sumber yang diedit Developer Settings & disimpan ke file tetap harga statis (cadangan)
  assert.equal(byId(DB.products()).kyrios.variants[0].price, 3978000);
  // Customize: tabel harga tidak berubah & tetap dikirim ke XC apa adanya
  assert.deepEqual(DB.pricing(), pricing.pricing);
  assert.deepEqual(win.XC.got, pricing.pricing);
  const m = DB.masterPrice();
  assert.equal(m.ok, true); assert.equal(m.source, 'network'); assert.equal(m.kept.length, 1); assert.equal(m.prices, undefined);
  // pemanggilan ulang (mis. setelah xvdb:change) memberi harga yang sama, tanpa permintaan baru
  assert.equal(byId(DB.activeProducts()).somno.price, 2400000);
  assert.equal(masterCalls.length, 1);
});

test('db.js: API gagal / server mati → situs tetap jalan dengan harga data/products.json, satu peringatan', async () => {
  for (const fm of [null, () => new Error('down'), () => ({ status: 503, body: { ok: false } }), () => ({ status: 200, body: { ok: true, prices: 'x' } })]) {
    const { win, DB, warns } = await boot({ features: { masterPrice: true }, fetchMaster: fm });
    const P = byId(win.XV.PRODUCTS);
    assert.equal(P.kyrios.variants[0].price, 3978000);
    assert.equal(P.lucid.price, 1150000);
    assert.ok(win.XV.PRODUCTS.every((p) => p.price == null || p.price > 0));
    assert.equal(DB.masterPrice().ok, false);
    assert.equal(warns.length, 1);
  }
});
