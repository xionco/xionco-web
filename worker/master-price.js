/* XIONCO — Proxy Master Price HIG (databaseallitem.price1)
   GET /api/master-price?ids=69,70   → { ok: true, prices: { "69": 3978000, … }, at }
   Satu-satunya jalur situs ke harga master. Meneruskan ke xionco-webserver GET /api/public/master-price
   (alamat & kunci hanya di variabel Cloudflare, tidak pernah dikirim ke browser), cache edge 10 menit per set ID
   (caches.default, per data center). Respons ke browser selalu no-store — browser hanya memakai cache
   localStorage shared/master-price.js (10 menit) → propagasi perubahan price1 paling lama ±20 menit.

   Variabel (Cloudflare › Workers › xionco-web › Settings › Variables):
     MASTER_PRICE_URL   alamat lengkap endpoint webserver, wajib https (mis. https://<server-hig>/api/public/master-price).
                        Kosong = fitur mati → 503, situs memakai harga statis data/products.json.
     MASTER_PRICE_KEY   (secret, WAJIB, ≥ 32 karakter) = PUBLIC_MASTER_PRICE_KEY_<ENV> di webserver; dikirim sebagai
                        header x-master-price-key. Kosong / terlalu pendek → 503 (harga statis).

   Aturan:
   • Hanya GET, hanya parameter ids: 1–100 bilangan bulat positif unik (dinormalkan urut → kunci cache stabil).
   • Respons webserver divalidasi: { ok: true, items: [{ no, price1 }] }; hanya ID yang diminta & harga bulat > 0 yang lolos;
     no ganda / item bukan objek → seluruh respons ditolak (tidak ada harga setengah benar).
     ID yang tidak dikirim webserver (tidak ada, hidden, price1 tidak sah) → situs memakai harga statis simpul itu.
   • Error (timeout, HTTP error, JSON rusak, terlalu besar) → 502/504 no-store dan TIDAK disimpan di cache. */
export const MAX_IDS = 100;
const MAX_ID = 2147483647, TTL = 600, TIMEOUT = 4000, MAX_BODY = 200000;
export const MIN_KEY_LENGTH = 32;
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
  const want = new Set(ids), out = {}, seen = new Set();
  for (const it of j.items) {
    if (!it || typeof it !== 'object' || Array.isArray(it)) return null;
    const no = it.no, p = it.price1;
    if (seen.has(no)) return null;   // no ganda = respons rusak
    seen.add(no);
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
  const secret = env && env.MASTER_PRICE_KEY;
  if (!up || (up.protocol !== 'https:' && !localDev) || up.username || up.password || up.search ||
      typeof secret !== 'string' || secret.length < MIN_KEY_LENGTH) return reply({ ok: false, error: 'harga master belum dikonfigurasi' }, 503);

  const cache = deps.cache !== undefined ? deps.cache : (typeof caches !== 'undefined' ? caches.default : null);
  const key = new Request(CACHE_ORIGIN + '?ids=' + ids.join(','));
  if (cache) {
    const hit = await cache.match(key).catch(() => null);
    if (hit) { const r = new Response(hit.body, hit); r.headers.set('cache-control', 'no-store'); r.headers.set('x-master-price-cache', 'HIT'); return r; }
  }

  up.searchParams.set('ids', ids.join(','));
  const headers = { accept: 'application/json', 'x-master-price-key': secret };
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), deps.timeout || TIMEOUT);
  let res, text;
  try {
    // redirect 'manual': 3xx tidak diikuti (kunci tidak pernah terkirim ke alamat lain) dan jatuh ke !res.ok → 502.
    // Bukan 'error': di Cloudflare Workers 'error' butuh compatibility flag fetch_redirect_error (TypeError tanpa flag —
    // ditemukan uji E2E workerd Phase 5); wrangler.jsonc tidak diubah.
    res = await (deps.fetch || fetch)(up.toString(), { headers, signal: ctl.signal, redirect: 'manual' });
    text = res.ok ? await res.text() : '';
  } catch (e) {
    return reply({ ok: false, error: ctl.signal.aborted ? 'timeout' : 'server harga tidak terjangkau' }, ctl.signal.aborted ? 504 : 502);
  } finally { clearTimeout(timer); }
  if (!res.ok) return reply({ ok: false, error: 'server harga ' + res.status }, 502);
  if (text.length > MAX_BODY) return reply({ ok: false, error: 'respons terlalu besar' }, 502);
  let j; try { j = JSON.parse(text); } catch (e) { return reply({ ok: false, error: 'respons tidak sah' }, 502); }
  const prices = upstreamPrices(j, ids);
  if (!prices) return reply({ ok: false, error: 'respons tidak sah' }, 502);

  const body = { ok: true, prices, at: new Date().toISOString() };   // at = waktu harga diambil dari webserver (umur data)
  if (cache) {
    const put = cache.put(key, reply(body, 200, 'public, max-age=' + TTL)).catch(() => null);   // salinan edge: kedaluwarsa setelah TTL
    if (ctx && ctx.waitUntil) ctx.waitUntil(put); else await put;
  }
  const out = reply(body, 200);   // ke browser: no-store (tidak ada lapisan cache HTTP tambahan)
  out.headers.set('x-master-price-cache', 'MISS');
  return out;
}

/* Phase 4 — harga master untuk verifikasi pesanan di server (worker/funnel.js, tools/funnel.js).
   Memakai masterPrice() di atas dengan potongan ID YANG SAMA dengan browser (shared/master-price.js: semua ID katalog urut,
   100 per permintaan) → kunci cache edge sama → server membaca harga yang sama dengan yang dilihat pembeli di data center itu
   (selama TTL), dan baru mengambil ulang ke webserver bila cache habis.
   all = ID katalog (indeks.m.all), need = ID yang dibutuhkan pesanan. Hasil { ok, prices: { no: price1 } (need saja), at, cache }
   atau { ok: false, reason } — TIDAK pernah menebak: gagal = pesanan dengan produk master ditolak sementara (503). */
export const CHUNK = 100;
export async function masterPricesFor(env, ctx, origin, all, need, deps = {}) {
  const want = [...new Set(need || [])].filter((x) => Number.isInteger(x) && x > 0).sort((a, b) => a - b);
  if (!want.length) return { ok: true, prices: {}, at: null, cache: [] };
  const list = Array.isArray(all) && all.length ? all : want, chunks = [];
  for (let i = 0; i < list.length; i += CHUNK) chunks.push(list.slice(i, i + CHUNK));
  const pick = chunks.filter((c) => c.some((x) => want.includes(x)));
  const stray = want.filter((x) => !list.includes(x));   // ID di luar daftar katalog (seharusnya tidak terjadi) → permintaan sendiri
  for (let i = 0; i < stray.length; i += CHUNK) pick.push(stray.slice(i, i + CHUNK));
  const prices = {}, cache = [];
  let at = null;
  for (const c of pick) {
    const url = new URL(origin + '/api/master-price?ids=' + c.join(','));
    let r, j;
    try { r = await masterPrice(new Request(url), env, ctx, url, deps); j = await r.json(); }
    catch (e) { return { ok: false, reason: 'master_error' }; }
    if (r.status !== 200 || !j || j.ok !== true || !j.prices || typeof j.prices !== 'object') return { ok: false, reason: 'master_' + r.status };
    cache.push(r.headers.get('x-master-price-cache') || 'MISS');
    if (typeof j.at === 'string' && (!at || j.at < at)) at = j.at;   // umur data tertua yang dipakai
    for (const x of c) if (want.includes(x) && Number.isInteger(j.prices[x]) && j.prices[x] > 0) prices[x] = j.prices[x];
  }
  return { ok: true, prices, at, cache };
}
