/* Integration — Phase 5: server lokal (tools/funnel.js + tools/master-price-local.js, dipakai `node tools/serve.js`) dengan masterPrice nyala.
   Fitur dinyalakan lewat XIONCO_FEATURES_FILE (file sementara) dan webserver tiruan http://127.0.0.1 — data/ tidak disentuh.
   Memeriksa: harga master dipakai server lokal, cache memori bersama browser (/api/master-price) & /api/order menghormati TTL 10 menit,
   price1 berubah → 409 setelah TTL, webserver mati → 503 master_unavailable tanpa simpan. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { EventEmitter } = require('events');

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'xc-funnel-m-'));
const FILE = path.join(TMP, 'funnel.json'), FEAT = path.join(TMP, 'features.json');
fs.writeFileSync(FEAT, JSON.stringify({ features: { masterPrice: true } }));
Object.assign(process.env, { XIONCO_FUNNEL_FILE: FILE, XIONCO_FEATURES_FILE: FEAT, MASTER_PRICE_KEY: 'k'.repeat(40) });
delete process.env.MASTER_PRICE_CACHE;
const funnel = require('../tools/funnel.js');
const local = require('../tools/master-price-local.js');
const H = require('./helpers/app-pricing-harness.js');
const legacy = require('./fixtures/legacy-pricing.js');
const F = require('./helpers/order-fixtures.js');
const XOC = require('../shared/order-calc.js');
const LK = F.lockedCatalog();   // katalog nyata + beberapa harga dikunci (menguji priceLock)
process.env.XIONCO_PRICE_INDEX = path.join(TMP, 'price-index.json'); fs.writeFileSync(process.env.XIONCO_PRICE_INDEX, JSON.stringify(Object.assign({}, LK.index, { src: require('../data/price-index.json').src })));   // src = katalog repo (pemeriksaan index_stale)
const SNAP = require('../docs/master-price/data/master-price1-2026-12-17.json');

const up = { prices: Object.assign({}, SNAP.price1), down: false, calls: 0 };
const srv = http.createServer((req, res) => {
  up.calls++;
  const u = new URL(req.url, 'http://x');
  if (req.headers['x-master-price-key'] !== process.env.MASTER_PRICE_KEY) { res.writeHead(401); return res.end('{"ok":false}'); }
  if (up.down) { res.writeHead(500); return res.end('{"ok":false}'); }
  const items = u.searchParams.get('ids').split(',').map(Number).filter((no) => up.prices[no] && !SNAP.hidden.includes(no)).map((no) => ({ no, price1: up.prices[no] }));
  res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: true, items, at: new Date().toISOString() }));
});
test.before(() => new Promise((r) => srv.listen(0, '127.0.0.1', () => { process.env.MASTER_PRICE_URL = `http://localhost:${srv.address().port}/api/public/master-price`; r(); })));
test.after(() => srv.close());
test.beforeEach(() => { local._cache.clear(); up.prices = Object.assign({}, SNAP.price1); up.down = false; up.calls = 0; });

function call(p, body) {
  return new Promise((resolve) => {
    const req = new EventEmitter(); req.method = 'POST'; req.destroy = () => {};
    funnel.handle(req, {}, p, (res, status, obj) => resolve({ status, json: obj }), () => true);
    process.nextTick(() => { req.emit('data', Buffer.from(JSON.stringify(body))); req.emit('end'); });
  });
}
const db = () => JSON.parse(fs.readFileSync(FILE, 'utf8'));
const ENT = [{ id: 'kyrios', v: 0, s: -1, q: 1 }, { id: 'nora', v: -1, s: -1, q: 2 }];
function browserOrder(prices, ent = ENT) {   // app.js asli di atas katalog dengan price1 diterapkan (shared/db.js)
  const APP = H.app(XOC.prepare(LK.doc, { prices }).byId, { XPAY: legacy().XPAY, XC: F.XC });
  const k = APP.calc(JSON.parse(JSON.stringify(ent)), { zone: 'jatim' });
  const o = { id: APP.orderId(), ver: APP.ORDER_VER, created: 1, account: null,
    items: k.lines.map((l) => ({ id: l.p.id, name: l.p.name, variant: l.c.label, qty: l.q, price: l.c.price, sel: APP.lineSel(l) })),
    subtotal: k.sub, discount: 0, shipping: k.ship, install: k.inst, total: k.total,
    customer: { name: 'Uji', phone: '081234567890', email: 'uji@example.test' }, address: { name: 'Uji', address: 'Jl. Uji 1', city: 'Jakarta', zip: '12345', zone: 'jatim' },
    method: 'va', status: 'pending' };
  o.expect = APP.orderExpect(o);
  return JSON.parse(JSON.stringify(o));
}
const payload = (o) => ({ order: o, vid: 'VABCDEFGH12', ref: 'W-ABC123', eid: 'lea-1' });
const browserLoad = async () => {   // permintaan katalog browser lewat /api/master-price lokal (potongan 100 ID)
  const all = LK.index.m.all;
  for (let i = 0; i < all.length; i += 100) {
    const url = new URL('http://localhost/api/master-price?ids=' + all.slice(i, i + 100).join(','));
    const r = await local.handle(new Request(url), url); assert.equal(r.status, 200);
  }
};

test('lokal + masterPrice: harga master → 200 verified, snapshot sumber master; cache dipakai bersama halaman katalog', async () => {
  await browserLoad();
  const calls = up.calls;
  const o = browserOrder(SNAP.price1), r = await call('/api/order', payload(o));
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.verify, 'verified');
  assert.equal(up.calls, calls, 'server tidak meminta ulang (cache halaman)');
  const sn = db().orders.find((x) => x.id === o.id).data.server.snapshot;
  assert.equal(sn.catalog.source, 'master');
  assert.deepEqual(sn.master.prices, { 69: SNAP.price1[69], 90: SNAP.price1[90] });
});

test('lokal: price1 berubah → harga lama dipakai sampai TTL 10 menit habis, lalu 409 price_changed dengan angka baru', async () => {
  await browserLoad();
  up.prices[90] += 50000;
  const real = Date.now;
  try {
    let o = browserOrder(SNAP.price1);
    assert.equal((await call('/api/order', payload(o))).status, 200, 'masih dalam TTL: harga cache = harga yang dilihat pembeli');
    Date.now = () => real() + 600 * 1000;
    o = browserOrder(SNAP.price1);
    const r = await call('/api/order', payload(o));
    assert.equal(r.status, 409); assert.equal(r.json.error, 'price_changed');
    assert.equal(r.json.next.items[1], up.prices[90]);
    assert.equal((await call('/api/order', payload(browserOrder(up.prices)))).status, 200);
  } finally { Date.now = real; }
});

test('lokal: webserver mati & cache kosong → 503 master_unavailable, tidak disimpan', async () => {
  up.down = true;
  const before = fs.existsSync(FILE) ? db().orders.length : 0;
  const o = browserOrder(SNAP.price1), r = await call('/api/order', payload(o));
  assert.deepEqual(r, { status: 503, json: { ok: false, error: 'verify_unavailable', id: o.id, reason: 'master_unavailable' } });
  assert.equal(fs.existsSync(FILE) ? db().orders.length : 0, before);
});

test('lokal: MASTER_PRICE_CACHE=0 → setiap pesanan membaca price1 terbaru', async () => {
  process.env.MASTER_PRICE_CACHE = '0';
  try {
    assert.equal((await call('/api/order', payload(browserOrder(SNAP.price1)))).status, 200);
    up.prices[69] += 100000;
    const r = await call('/api/order', payload(browserOrder(SNAP.price1)));
    assert.equal(r.status, 409);
    assert.equal(local._cache.size, 0);
  } finally { delete process.env.MASTER_PRICE_CACHE; }
});

test('lokal: webserver mati → pilihan terkunci (SOMNO Ivory 90) tetap 200 tanpa permintaan price1; keranjang campuran dengan produk master → 503', async () => {
  up.down = true;
  const lock = [{ id: 'somno', v: 1, s: 0, q: 1 }];
  const r = await call('/api/order', payload(browserOrder(SNAP.price1, lock)));
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(up.calls, 0);
  const mix = await call('/api/order', payload(browserOrder(SNAP.price1, lock.concat(ENT))));
  assert.deepEqual([mix.status, mix.json.reason], [503, 'master_unavailable']);
});
