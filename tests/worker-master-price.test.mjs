/* Test — worker/master-price.js (proxy Cloudflare) & rute /api/master-price di worker/index.js.  Jalankan: node --test tests/ */
import test from 'node:test';
import assert from 'node:assert/strict';
import { masterPrice, parseIds, upstreamPrices, MAX_IDS, MIN_KEY_LENGTH } from '../worker/master-price.js';
import worker from '../worker/index.js';

const UP = 'https://hig.internal.example/api/public/master-price';
const KEY = 'k'.repeat(40);
const ENV = { MASTER_PRICE_URL: UP, MASTER_PRICE_KEY: KEY };
const call = (q, opts = {}) => { const url = new URL('https://xionco.example/api/master-price' + q); return masterPrice(new Request(url, { method: opts.method || 'GET' }), opts.env || ENV, opts.ctx || null, url, opts.deps || {}); };
/** Cache API tiruan (seperti caches.default): menghormati max-age respons yang disimpan; jam bisa diatur (clock.t, detik). */
function memCache(clock = { t: 0 }) {
  const m = new Map();
  return { m, clock,
    match: async (req) => { const e = m.get(req.url); if (!e) return undefined; if (clock.t - e.at >= e.ttl) { m.delete(req.url); return undefined; } return e.res.clone(); },
    put: async (req, res) => { const ma = /max-age=(\d+)/.exec(res.headers.get('cache-control') || ''); if (!ma) throw new TypeError('tanpa max-age tidak di-cache'); m.set(req.url, { res: res.clone(), at: clock.t, ttl: +ma[1] }); } };
}
/** fetch upstream tiruan: handler(url, init) → Response | Error */
function upstream(handler) { const f = async (url, init) => { f.calls.push({ url, init }); const r = await handler(url, init); if (r instanceof Error) throw r; return r; }; f.calls = []; return f; }
const json = (o, status = 200) => new Response(typeof o === 'string' ? o : JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
const OK = (url) => json({ ok: true, items: new URL(url).searchParams.get('ids').split(',').map(Number).map((no) => ({ no, price1: no * 1000 })) });

test('parseIds: 1–100 bilangan bulat positif, unik & urut', () => {
  assert.deepEqual(parseIds('70,69,70'), [69, 70]);
  for (const b of [null, '', '0', '-1', 'a', '1.0', '1,', ',1', '1, 2', '007', '2147483648']) assert.equal(parseIds(b), null, String(b));
  assert.equal(parseIds(Array.from({ length: MAX_IDS + 1 }, (_, i) => i + 1).join(',')), null);
});

test('upstreamPrices: hanya ID yang diminta & harga bulat > 0; bentuk salah → null', () => {
  assert.deepEqual(upstreamPrices({ ok: true, items: [{ no: 69, price1: 3978000 }, { no: 70, price1: 0 }, { no: 999, price1: 5 }, { no: 71, price1: '5' }, { no: 72, price1: 1.5 }] }, [69, 70, 71, 72]), { 69: 3978000 });
  for (const b of [null, {}, { ok: false, items: [] }, { ok: true }, { ok: true, items: {} }, { ok: true, items: [null] }, { ok: true, items: [[1, 2]] }, 'x']) assert.equal(upstreamPrices(b, [1]), null, JSON.stringify(b));
  // no ganda (walau harganya sama) = respons rusak → ditolak seluruhnya, tidak memilih salah satu
  assert.equal(upstreamPrices({ ok: true, items: [{ no: 1, price1: 5 }, { no: 1, price1: 9 }] }, [1]), null);
  assert.equal(upstreamPrices({ ok: true, items: [{ no: 1, price1: 5 }, { no: 1, price1: 5 }] }, [1]), null);
  // ID yang tidak dikirim (hidden / tidak ada / price1 tidak sah di webserver) → tidak ada di peta → harga statis
  assert.deepEqual(upstreamPrices({ ok: true, items: [{ no: 1, price1: 5 }], at: '2026-12-18T00:00:00Z' }, [1, 107]), { 1: 5 });
});

test('validasi permintaan: metode, parameter, ids', async () => {
  for (const m of ['POST', 'PUT', 'DELETE']) assert.equal((await call('?ids=69', { method: m })).status, 405);
  for (const q of ['', '?ids=', '?ids=x', '?ids=69&url=http://evil', '?ids=1;2']) {
    const r = await call(q); assert.equal(r.status, 400, q); assert.equal(r.headers.get('cache-control'), 'no-store');
  }
});

test('belum dikonfigurasi / URL tidak aman → 503 (situs memakai harga statis)', async () => {
  for (const env of [{}, { MASTER_PRICE_URL: '' }, { MASTER_PRICE_URL: 'bukan url' }, { MASTER_PRICE_URL: 'http://hig.example/x' }, { MASTER_PRICE_URL: 'https://u:p@hig.example/x' }, { MASTER_PRICE_URL: 'ftp://hig.example/x' },
    { MASTER_PRICE_URL: UP + '?ids=1' }, { MASTER_PRICE_URL: UP, MASTER_PRICE_KEY: undefined }, { MASTER_PRICE_URL: UP, MASTER_PRICE_KEY: '' }, { MASTER_PRICE_URL: UP, MASTER_PRICE_KEY: 'k'.repeat(MIN_KEY_LENGTH - 1) }].map((e) => ({ MASTER_PRICE_KEY: KEY, ...e }))) {
    const r = await call('?ids=69', { env, deps: { cache: null, fetch: upstream(OK) } });
    assert.equal(r.status, 503, JSON.stringify(env));
  }
  // http hanya untuk uji lokal
  const r = await call('?ids=69', { env: { MASTER_PRICE_URL: 'http://127.0.0.1:5181/api/public/master-price', MASTER_PRICE_KEY: KEY }, deps: { cache: null, fetch: upstream(OK) } });
  assert.equal(r.status, 200);
});

test('sukses: harga diteruskan, ID dinormalkan, kunci dikirim di header, alamat upstream tidak bocor', async () => {
  const f = upstream(OK);
  const r = await call('?ids=70,69,69', { deps: { cache: null, fetch: f } });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('cache-control'), 'no-store', 'browser tidak menambah lapisan cache HTTP');
  const body = await r.text(), j = JSON.parse(body);
  assert.deepEqual(j.prices, { 69: 69000, 70: 70000 });
  assert.equal(f.calls.length, 1);
  assert.equal(new URL(f.calls[0].url).searchParams.get('ids'), '69,70');
  assert.equal(f.calls[0].init.headers['x-master-price-key'], KEY);
  assert.equal(f.calls[0].init.redirect, 'manual', "workerd tanpa flag fetch_redirect_error menolak 'error' (TypeError)");
  assert.ok(!Number.isNaN(Date.parse(j.at)));
  assert.ok(!body.includes('hig.internal') && !body.includes(KEY));
});

test('redirect dari webserver tidak diikuti (kunci tidak bocor ke alamat lain) → 502, tidak di-cache', async () => {
  const cache = memCache();
  for (const status of [301, 302, 307, 308]) {
    const f = upstream(() => new Response('', { status, headers: { location: 'https://lain.example/x' } }));
    const r = await call('?ids=69', { deps: { cache, fetch: f } });
    assert.equal(r.status, 502, String(status));
    assert.equal(f.calls.length, 1);
  }
  assert.equal(cache.m.size, 0);
});

test('cache ±10 menit: MISS lalu HIT tanpa upstream; set ID sama dalam urutan lain = kunci sama', async () => {
  const cache = memCache(), f = upstream(OK), waits = [];
  const ctx = { waitUntil: (p) => waits.push(p) };
  const a = await call('?ids=69,70', { ctx, deps: { cache, fetch: f } }); await Promise.all(waits);
  assert.equal(a.headers.get('x-master-price-cache'), 'MISS');
  const b = await call('?ids=70,69', { ctx, deps: { cache, fetch: f } });
  assert.equal(b.headers.get('x-master-price-cache'), 'HIT');
  assert.equal(b.headers.get('cache-control'), 'no-store');
  assert.deepEqual((await b.json()).prices, { 69: 69000, 70: 70000 });
  assert.equal(f.calls.length, 1);
});

test('cache kedaluwarsa setelah 600 detik → ambil ulang; harga baru dari webserver dipakai', async () => {
  const cache = memCache(), waits = [], ctx = { waitUntil: (p) => waits.push(p) };
  let price = 1000;
  const f = upstream(() => json({ ok: true, items: [{ no: 69, price1: price }] }));
  const get = async () => { const r = await call('?ids=69', { ctx, deps: { cache, fetch: f } }); await Promise.all(waits); return { c: r.headers.get('x-master-price-cache'), p: (await r.json()).prices[69] }; };
  assert.deepEqual(await get(), { c: 'MISS', p: 1000 });
  price = 2000;                                   // admin mengubah price1
  cache.clock.t = 599; assert.deepEqual(await get(), { c: 'HIT', p: 1000 }, 'masih dalam TTL → harga lama');
  cache.clock.t = 600; assert.deepEqual(await get(), { c: 'MISS', p: 2000 }, 'TTL habis → harga baru');
  assert.equal(f.calls.length, 2);
});

test('upstream error / JSON rusak / terlalu besar / timeout / tidak terjangkau → 502/504, tidak di-cache', async () => {
  const cases = [
    [() => json({ ok: false }, 500), 502],
    [() => json('<html>login</html>'), 502],
    [() => json({ ok: true, items: 'x' }), 502],
    [() => json({ ok: true, items: [{ no: 69, price1: 1 }, { no: 69, price1: 2 }] }), 502],
    [() => json({ ok: false, error: 'kunci' }, 401), 502],
    [() => json({ ok: false, error: 'belum dikonfigurasi' }, 503), 502],
    [() => json({ ok: true, items: Array.from({ length: 101 }, (_, i) => ({ no: i + 1, price1: 1 })) }), 502],
    [() => json('{"ok":true,"items":[' + '{"no":1,"price1":1},'.repeat(12000) + '{"no":1,"price1":1}]}'), 502],
    [() => new TypeError('fetch failed'), 502],
    [(url, init) => new Promise((res, rej) => { init.signal.addEventListener('abort', () => rej(new Error('aborted'))); }), 504]
  ];
  for (const [h, code] of cases) {
    const cache = memCache();
    const r = await call('?ids=69', { deps: { cache, fetch: upstream(h), timeout: 30 } });
    assert.equal(r.status, code, String(h));
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.equal(cache.m.size, 0, 'error tidak boleh masuk cache');
    const t = await r.text(); assert.ok(!t.includes('hig.internal'), t);
  }
});

test('worker/index.js: /api/master-price dirutekan; aset statis & /api/prices tidak berubah', async () => {
  const assets = { fetch: async (req) => new Response('ASET ' + new URL(req.url).pathname) };
  const r = await worker.fetch(new Request('https://xionco.example/api/master-price?ids=69'), { ASSETS: assets }, { waitUntil() {} });
  assert.equal(r.status, 503);   // tanpa MASTER_PRICE_URL → mati, situs pakai harga statis
  assert.equal(await (await worker.fetch(new Request('https://xionco.example/v5/index.html'), { ASSETS: assets }, {})).text(), 'ASET /v5/index.html');
  assert.equal((await worker.fetch(new Request('https://xionco.example/api/prices?sub=kursi.sofa'), { ASSETS: assets }, {})).status, 503);   // tanpa D1 (perilaku lama)
});
