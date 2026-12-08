/* XIONCO — server situs untuk VPS (pengganti Cloudflare Worker + D1).
   File statis dari SITE_ROOT, /api/prices disimpan di SQLite di DATA_DIR.
   Kontrak API sama dengan worker/index.js. Tanpa dependency npm (Node >= 24). */
import { createServer } from 'node:http';
import { createReadStream, mkdirSync } from 'node:fs';
import { stat, realpath } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const PORT = Number(process.env.PORT || 3076);
if (!process.env.SITE_ROOT || !process.env.DATA_DIR) throw new Error('SITE_ROOT dan DATA_DIR wajib diisi');
const ROOT = path.resolve(process.env.SITE_ROOT);
const DATA_DIR = path.resolve(process.env.DATA_DIR);
/* Hanya satu versi yang aktif: isinya tampil di "/", versi lain ditutup. */
const ACTIVE = process.env.ACTIVE_VERSION || 'v5';
const CLOSED = /^(v\d+(-b)?|checkpoints|dist)$/i;

mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(path.join(DATA_DIR, 'prices.sqlite'));
db.exec(`
  CREATE TABLE IF NOT EXISTS price_submit (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    sub TEXT NOT NULL, grp TEXT NOT NULL, opt TEXT NOT NULL, ctx TEXT NOT NULL DEFAULT '',
    price INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '', name TEXT NOT NULL DEFAULT '',
    label TEXT NOT NULL DEFAULT '', site INTEGER
  );
  CREATE INDEX IF NOT EXISTS price_submit_key ON price_submit (sub, grp, opt, ctx);
`);

/* Sama dengan _headers */
const BASE_HEADERS = {
  'x-robots-tag': 'noindex',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin'
};

const TYPES = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', txt: 'text/plain; charset=utf-8',
  xml: 'application/xml; charset=utf-8', webmanifest: 'application/manifest+json', svg: 'image/svg+xml',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif',
  ico: 'image/x-icon', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf',
  mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav',
  glb: 'model/gltf-binary', gltf: 'model/gltf+json', wasm: 'application/wasm', pdf: 'application/pdf',
  apk: 'application/vnd.android.package-archive'
};

function send(res, status, body = '', headers = {}) {
  res.writeHead(status, { ...BASE_HEADERS, 'content-type': 'text/plain; charset=utf-8', ...headers });
  res.end(body);
}
const json = (res, o, status = 200) =>
  send(res, status, JSON.stringify(o), { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });

/* ---------- /api/prices ---------- */
const ID = /^[A-Za-z0-9_.:-]{1,60}$/;
const str = (v, n) => String(v == null ? '' : v).slice(0, n);

function readBody(req, max) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => { size += c.length; if (size <= max) chunks.push(c); });
    req.on('end', () => resolve(size > max ? null : Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  try { return new URL(origin).host === host; } catch { return false; }
}

async function prices(req, res, url) {
  if (req.method === 'GET') {
    if (url.searchParams.get('all')) {
      return json(res, { ok: true, rows: db.prepare('SELECT * FROM price_submit ORDER BY id LIMIT 20000').all() });
    }
    const sub = url.searchParams.get('sub') || '';
    if (!ID.test(sub)) return json(res, { ok: false, error: 'sub' }, 400);
    const rows = db.prepare('SELECT * FROM price_submit WHERE id IN (SELECT MAX(id) FROM price_submit WHERE sub = ? GROUP BY grp, opt, ctx)').all(sub);
    return json(res, { ok: true, rows });
  }
  if (req.method === 'POST') {
    if (!sameOrigin(req)) return json(res, { ok: false, error: 'origin' }, 403);
    const text = await readBody(req, 32000);
    if (text === null || text.length > 8000) return json(res, { ok: false, error: 'besar' }, 413);
    let b; try { b = JSON.parse(text); } catch { return json(res, { ok: false, error: 'json' }, 400); }
    const price = Number(b.price);
    if (![b.sub, b.grp, b.opt].every((v) => ID.test(String(v || ''))) || (b.ctx && !ID.test(String(b.ctx)))) return json(res, { ok: false, error: 'kunci' }, 400);
    if (!Number.isInteger(price) || Math.abs(price) > 1e10) return json(res, { ok: false, error: 'harga' }, 400);
    const site = Number.isFinite(Number(b.site)) && b.site !== null && b.site !== '' ? Math.round(Number(b.site)) : null;
    const row = db.prepare('INSERT INTO price_submit (sub, grp, opt, ctx, price, note, name, label, site) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *')
      .get(String(b.sub), String(b.grp), String(b.opt), str(b.ctx, 60), price, str(b.note, 2000), str(b.name, 60), str(b.label, 200), site);
    return json(res, { ok: true, row });
  }
  return json(res, { ok: false, error: 'metode' }, 405);
}

/* ---------- file statis ---------- */
const info = (p) => stat(p).catch(() => null);

/* Cari di folder versi aktif dulu, lalu di root (assets, shared, data, pricesubmit, ...) */
async function lookup(parts, suffix = '') {
  for (const base of [path.join(ROOT, ACTIVE), ROOT]) {
    const file = path.join(base, ...parts) + suffix;
    const st = await info(file);
    if (st) return { file, st };
  }
  return { file: null, st: null };
}

async function serveFile(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method Not Allowed');
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { return send(res, 400, 'Bad Request'); }
  const parts = pathname.split('/').filter(Boolean);
  // file/folder tersembunyi tidak dilayani, kecuali .well-known
  if (pathname.includes('\0') || parts.some((p) => p.startsWith('.') && p !== '.well-known')) return send(res, 404, 'Not Found');

  // alamat lama versi aktif (/v5/...) diarahkan ke alamat tanpa awalan versi
  if (parts[0] === ACTIVE) {
    const rest = parts.slice(1).map(encodeURIComponent).join('/');
    return send(res, 307, '', { location: '/' + rest + (rest && pathname.endsWith('/') ? '/' : '') + url.search });
  }
  if (parts.length && CLOSED.test(parts[0])) return send(res, 404, 'Not Found');

  let { file, st } = await lookup(parts);
  if (st?.isDirectory()) {
    if (parts.length && !pathname.endsWith('/')) {
      return send(res, 307, '', { location: '/' + parts.map(encodeURIComponent).join('/') + '/' + url.search });
    }
    file = path.join(file, 'index.html');
    st = await info(file);
  } else if (!st && parts.length && !pathname.endsWith('/')) {
    ({ file, st } = await lookup(parts, '.html'));
  }
  if (!st?.isFile()) return send(res, 404, 'Not Found');
  const real = await realpath(file);
  if (!real.startsWith((await realpath(ROOT)) + path.sep)) return send(res, 404, 'Not Found');

  const etag = `W/"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
  const headers = {
    ...BASE_HEADERS,
    'content-type': TYPES[path.extname(file).slice(1).toLowerCase()] || 'application/octet-stream',
    'cache-control': 'public, max-age=0, must-revalidate',
    'accept-ranges': 'bytes',
    etag
  };
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }

  let status = 200, start = 0, end = st.size - 1;
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (range && (range[1] || range[2])) {
    if (range[1]) { start = Number(range[1]); if (range[2]) end = Math.min(Number(range[2]), end); }
    else start = Math.max(st.size - Number(range[2]), 0);
    if (start > end) { res.writeHead(416, { ...BASE_HEADERS, 'content-range': `bytes */${st.size}` }); return res.end(); }
    status = 206;
    headers['content-range'] = `bytes ${start}-${end}/${st.size}`;
  }
  headers['content-length'] = st.size ? end - start + 1 : 0;
  res.writeHead(status, headers);
  if (req.method === 'HEAD' || !st.size) return res.end();
  createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
}

createServer(async (req, res) => {
  try {
    const url = new URL('http://localhost' + req.url);
    if (url.pathname === '/api/prices') return await prices(req, res, url);
    await serveFile(req, res, url);
  } catch (e) {
    console.error(e);
    if (res.headersSent) return res.destroy();
    json(res, { ok: false, error: 'server' }, 500);
  }
}).listen(PORT, '127.0.0.1', () => console.log(`xionco-web di 127.0.0.1:${PORT}, root ${ROOT}`));
