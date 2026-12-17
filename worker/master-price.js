/* XIONCO — Proxy Master Price HIG (databaseallitem.price1)
   GET /api/master-price?ids=69,70   → { ok: true, prices: { "69": 3978000, … }, at }
   Satu-satunya jalur situs ke harga master. Meneruskan ke xionco-webserver GET /api/public/master-price
   (alamat & kunci hanya di variabel Cloudflare, tidak pernah dikirim ke browser), cache ±10 menit per set ID.

   Variabel (Cloudflare › Workers › xionco-web › Settings › Variables):
     MASTER_PRICE_URL   alamat lengkap endpoint webserver, wajib https (mis. https://<server-hig>/api/public/master-price).
                        Kosong = fitur mati → 503, situs memakai harga statis data/products.json.
     MASTER_PRICE_KEY   (secret, opsional) dikirim sebagai header x-master-price-key bila webserver memintanya.

   Aturan:
   • Hanya GET, hanya parameter ids: 1–100 bilangan bulat positif unik (dinormalkan urut → kunci cache stabil).
   • Respons webserver divalidasi: { ok: true, items: [{ no, price1 }] }; hanya ID yang diminta & harga bulat > 0 yang lolos.
   • Error (timeout, HTTP error, JSON rusak, terlalu besar) → 502/504 no-store dan TIDAK disimpan di cache. */
export const MAX_IDS = 100;
const MAX_ID = 2147483647, TTL = 600, TIMEOUT = 4000, MAX_BODY = 200000;
const CACHE_ORIGIN = 'https://master-price.cache.internal/v1';

/** "69,70,69" → [69, 70]; null bila tidak sah. */
export function parseIds(raw) {
  if (typeof raw !== 'string' || !raw || raw.length > MAX_IDS * 11) return null;
  const parts = raw.split(',');
  if (parts.length > MAX_IDS) return null;
  const set = new Set();
  for (const p of parts) {
    if (!/^[1-9]\d{0,9}$/.test(p)) return null;
    const n = Number(p);
    if (n > MAX_ID) return null;
    set.add(n);
  }
  return [...set].sort((a, b) => a - b);
}

/** Respons webserver → { no: harga } untuk ID yang diminta saja; null bila bentuknya tidak sah. */
export function upstreamPrices(j, ids) {
  if (!j || typeof j !== 'object' || j.ok !== true || !Array.isArray(j.items) || j.items.length > MAX_IDS) return null;
  const want = new Set(ids), out = {};
  for (const it of j.items) {
    if (!it || typeof it !== 'object') return null;
    const no = it.no, p = it.price1;
    if (!Number.isInteger(no) || !want.has(no)) continue;
    if (!Number.isInteger(p) || p <= 0 || p >= 1e12) continue;
    out[no] = p;
  }
  return out;
}

const HDR = { 'content-type': 'application/json; charset=utf-8', 'x-content-type-options': 'nosniff' };
const reply = (o, status, cache) => new Response(JSON.stringify(o), { status, headers: Object.assign({ 'cache-control': cache || 'no-store' }, HDR) });

export async function masterPrice(req, env, ctx, url, deps = {}) {
  if (req.method !== 'GET') return new Response(JSON.stringify({ ok: false, error: 'metode' }), { status: 405, headers: Object.assign({ allow: 'GET', 'cache-control': 'no-store' }, HDR) });
  for (const k of url.searchParams.keys()) if (k !== 'ids') return reply({ ok: false, error: 'parameter' }, 400);
  const ids = parseIds(url.searchParams.get('ids'));
  if (!ids) return reply({ ok: false, error: 'ids: 1–' + MAX_IDS + ' bilangan bulat positif, dipisah koma' }, 400);
  const base = env && env.MASTER_PRICE_URL;
  let up;
  try { up = new URL(base); } catch (e) { up = null; }
  const localDev = up && up.protocol === 'http:' && /^(localhost|127\.0\.0\.1)$/.test(up.hostname);   // hanya untuk uji lokal (tools/serve.js)
  if (!up || (up.protocol !== 'https:' && !localDev) || up.username || up.password) return reply({ ok: false, error: 'harga master belum dikonfigurasi' }, 503);

  const cache = deps.cache !== undefined ? deps.cache : (typeof caches !== 'undefined' ? caches.default : null);
  const key = new Request(CACHE_ORIGIN + '?ids=' + ids.join(','));
  if (cache) {
    const hit = await cache.match(key).catch(() => null);
    if (hit) { const r = new Response(hit.body, hit); r.headers.set('x-master-price-cache', 'HIT'); return r; }
  }

  up.searchParams.set('ids', ids.join(','));
  const headers = { accept: 'application/json' };
  if (env.MASTER_PRICE_KEY) headers['x-master-price-key'] = env.MASTER_PRICE_KEY;
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), deps.timeout || TIMEOUT);
  let res, text;
  try {
    res = await (deps.fetch || fetch)(up.toString(), { headers, signal: ctl.signal, redirect: 'error' });
    text = res.ok ? await res.text() : '';
  } catch (e) {
    return reply({ ok: false, error: ctl.signal.aborted ? 'timeout' : 'server harga tidak terjangkau' }, ctl.signal.aborted ? 504 : 502);
  } finally { clearTimeout(timer); }
  if (!res.ok) return reply({ ok: false, error: 'server harga ' + res.status }, 502);
  if (text.length > MAX_BODY) return reply({ ok: false, error: 'respons terlalu besar' }, 502);
  let j; try { j = JSON.parse(text); } catch (e) { return reply({ ok: false, error: 'respons tidak sah' }, 502); }
  const prices = upstreamPrices(j, ids);
  if (!prices) return reply({ ok: false, error: 'respons tidak sah' }, 502);

  const out = reply({ ok: true, prices, at: new Date().toISOString() }, 200, 'public, max-age=' + TTL);
  if (cache) {
    const put = cache.put(key, out.clone()).catch(() => null);
    if (ctx && ctx.waitUntil) ctx.waitUntil(put); else await put;
  }
  out.headers.set('x-master-price-cache', 'MISS');
  return out;
}
