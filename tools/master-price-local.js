/* XIONCO — harga master untuk server lokal (tools/serve.js & tools/funnel.js): modul worker yang SAMA (worker/master-price.js)
   dengan cache memori yang meniru caches.default (menghormati max-age = TTL worker 10 menit), dipakai bersama oleh
   /api/master-price (browser) dan verifikasi /api/order (server) → perilaku & waktu propagasi sama dengan production.
   Env: MASTER_PRICE_URL + MASTER_PRICE_KEY (≥ 32 karakter); kosong → 503 → harga statis. MASTER_PRICE_CACHE=0 → tanpa cache. */
'use strict';
const store = new Map();
const cache = {
  match: async (req) => { const e = store.get(req.url); if (!e) return undefined; if (Date.now() >= e.until) { store.delete(req.url); return undefined; } return e.res.clone(); },
  put: async (req, r) => {
    const ma = /max-age=(\d+)/.exec(r.headers.get('cache-control') || '');
    if (!ma) return;
    if (store.size > 500) store.clear();
    store.set(req.url, { res: r.clone(), until: Date.now() + Number(ma[1]) * 1000 });
  },
};
const deps = () => ({ cache: process.env.MASTER_PRICE_CACHE === '0' ? null : cache });
const mod = () => import('../worker/master-price.js');
/** GET /api/master-price lokal → Response (modul worker apa adanya). */
async function handle(req, url) { const m = await mod(); return m.masterPrice(req, process.env, null, url, deps()); }
/** price1 untuk verifikasi pesanan lokal — sama dengan worker/funnel.js. */
async function pricesFor(origin, all, need) { const m = await mod(); return m.masterPricesFor(process.env, null, origin, all, need, deps()); }
module.exports = { handle, pricesFor, _cache: store };
