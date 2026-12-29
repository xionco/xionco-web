/* XIONCO — server situs untuk VPS (pengganti Cloudflare Worker + D1).
   File statis dari SITE_ROOT. /api/* menjalankan worker/index.js apa adanya, dengan D1 diganti SQLite di DATA_DIR,
   jadi API baru di worker ikut tersedia tanpa mengubah file ini. Tanpa dependency npm (Node >= 24). */
import { createServer } from "node:http";
import { createReadStream, mkdirSync } from "node:fs";
import { stat, realpath, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import worker from "./worker/index.js";

const PORT = Number(process.env.PORT || 3076);
if (!process.env.SITE_ROOT || !process.env.DATA_DIR)
  throw new Error("SITE_ROOT dan DATA_DIR wajib diisi");
const ROOT = path.resolve(process.env.SITE_ROOT);
const DATA_DIR = path.resolve(process.env.DATA_DIR);
try {
  process.loadEnvFile(path.join(DATA_DIR, "web.env"));
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}
/* Hanya satu versi yang aktif: isinya tampil di "/", versi lain ditutup. */
const ACTIVE = process.env.ACTIVE_VERSION || "v10";
const CLOSED = /^(v\d+(-b)?|checkpoints|dist)$/i;

mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(path.join(DATA_DIR, "prices.sqlite"));
/* Sama dengan _headers */
const BASE_HEADERS = {
  "x-robots-tag": "noindex",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
};

const TYPES = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  mjs: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  json: "application/json; charset=utf-8",
  txt: "text/plain; charset=utf-8",
  xml: "application/xml; charset=utf-8",
  webmanifest: "application/manifest+json",
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  ico: "image/x-icon",
  woff: "font/woff",
  woff2: "font/woff2",
  ttf: "font/ttf",
  otf: "font/otf",
  mp4: "video/mp4",
  webm: "video/webm",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  wav: "audio/wav",
  glb: "model/gltf-binary",
  gltf: "model/gltf+json",
  wasm: "application/wasm",
  pdf: "application/pdf",
  apk: "application/vnd.android.package-archive",
};

function send(res, status, body = "", headers = {}) {
  res.writeHead(status, {
    ...BASE_HEADERS,
    "content-type": "text/plain; charset=utf-8",
    ...headers,
  });
  res.end(body);
}
const json = (res, o, status = 200) =>
  send(res, status, JSON.stringify(o), {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });

/* ---------- /api/* (worker/index.js) ---------- */
/* Bagian D1 yang dipakai worker: prepare().bind().all()/first()/run() dan batch() */
const statement = (sql, args = []) => ({
  bind: (...a) => statement(sql, a),
  all: async () => ({ results: db.prepare(sql).all(...args) }),
  first: async () => db.prepare(sql).get(...args) ?? null,
  run: async () => {
    db.prepare(sql).run(...args);
    return { success: true };
  },
});
const env = {
  ...process.env, // META_PIXEL_ID, META_CAPI_TOKEN, ADMIN_KEY dll. — kosong = dummy, sama dengan Cloudflare
  DB: {
    prepare: (sql) => statement(sql),
    batch: async (list) => {
      for (const s of list) await s.run();
    },
  },
  ASSETS: { fetch: (input) => assetFetch(input) },
};
/* Binding ASSETS Cloudflare: file situs dari SITE_ROOT, dicari dengan aturan yang sama dengan file statis di bawah.
   Verifikasi harga pesanan membaca /data/price-index.json, /data/products.json dan /data/features.json lewat jalur ini;
   bila selalu 404, setiap pesanan ditolak 503 (index_missing). */
async function assetFetch(input) {
  const req = input instanceof Request ? input : new Request(input);
  const notFound = () => new Response("Not Found", { status: 404 });
  if (req.method !== "GET" && req.method !== "HEAD")
    return new Response("Method Not Allowed", { status: 405 });
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url).pathname);
  } catch {
    return new Response("Bad Request", { status: 400 });
  }
  const parts = pathname.split("/").filter(Boolean);
  if (
    !parts.length ||
    pathname.includes("\0") ||
    parts.some((p) => p.startsWith(".")) ||
    CLOSED.test(parts[0])
  )
    return notFound();
  const { file, st } = await lookup(parts);
  if (!st?.isFile()) return notFound();
  const real = await realpath(file);
  if (!real.startsWith((await realpath(ROOT)) + path.sep)) return notFound();
  const type =
    TYPES[path.extname(real).slice(1).toLowerCase()] ||
    "application/octet-stream";
  return new Response(req.method === "HEAD" ? null : await readFile(real), {
    headers: { "content-type": type },
  });
}
const ctx = {
  waitUntil: (p) => {
    p.catch((e) => console.error(e));
  },
};

function readBody(req, max) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size <= max) chunks.push(c);
    });
    req.on("end", () => resolve(size > max ? null : Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function api(req, res) {
  const body =
    req.method === "GET" || req.method === "HEAD"
      ? undefined
      : await readBody(req, 128000);
  if (body === null) return json(res, { ok: false, error: "besar" }, 413);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers))
    headers.set(k, Array.isArray(v) ? v.join(", ") : v);
  // IP pengunjung dari nginx (dipakai Conversions API)
  headers.set(
    "cf-connecting-ip",
    String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "")
      .split(",")[0]
      .trim(),
  );
  const host =
    req.headers["x-forwarded-host"] || req.headers.host || "localhost";
  const r = await worker.fetch(
    new Request(`http://${host}${req.url}`, {
      method: req.method,
      headers,
      body,
    }),
    env,
    ctx,
  );
  res.writeHead(r.status, {
    ...BASE_HEADERS,
    ...Object.fromEntries(r.headers),
  });
  res.end(Buffer.from(await r.arrayBuffer()));
}

/* ---------- file statis ---------- */
const info = (p) => stat(p).catch(() => null);

/* Cari di folder versi aktif dulu, lalu di root (assets, shared, data, pricesubmit, ...) */
async function lookup(parts, suffix = "") {
  for (const base of [path.join(ROOT, ACTIVE), ROOT]) {
    const file = path.join(base, ...parts) + suffix;
    const st = await info(file);
    if (st) return { file, st };
  }
  return { file: null, st: null };
}

/* nginx melayani /shared/ langsung dari disk tanpa Cache-Control, sehingga browser boleh memakai salinan lama berjam-jam
   dan bercampur dengan app.js baru (29 Des 2026: "XCN.nameLamp is not a function", halaman kosong). Karena itu setiap
   script/style shared/ di halaman HTML diberi ?v=<hash isi>: isi berubah = alamat baru = pasti diambil ulang. */
const SHARED_TAG = /\b(src|href)="((?:\.\.\/|\/)?shared\/([\w./-]+\.(?:js|css)))"/g;
const hash = (buf) => createHash("sha256").update(buf).digest("hex").slice(0, 12);
async function versionShared(html) {
  const v = {};
  for (const [, , , name] of html.matchAll(SHARED_TAG)) {
    if (name in v || name.includes("..")) continue;
    const buf = await readFile(path.join(ROOT, "shared", name)).catch(() => null);
    v[name] = buf && hash(buf);
  }
  return html.replace(SHARED_TAG, (tag, attr, url, name) =>
    v[name] ? `${attr}="${url}?v=${v[name]}"` : tag,
  );
}

async function serveFile(req, res, url) {
  if (req.method !== "GET" && req.method !== "HEAD")
    return send(res, 405, "Method Not Allowed");
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return send(res, 400, "Bad Request");
  }
  const parts = pathname.split("/").filter(Boolean);
  // file/folder tersembunyi tidak dilayani, kecuali .well-known
  if (
    pathname.includes("\0") ||
    parts.some((p) => p.startsWith(".") && p !== ".well-known")
  )
    return send(res, 404, "Not Found");

  // alamat lama versi aktif (/v5/...) diarahkan ke alamat tanpa awalan versi
  if (parts[0] === ACTIVE) {
    const rest = parts.slice(1).map(encodeURIComponent).join("/");
    return send(res, 307, "", {
      location:
        "/" + rest + (rest && pathname.endsWith("/") ? "/" : "") + url.search,
    });
  }
  if (parts.length && CLOSED.test(parts[0])) return send(res, 404, "Not Found");

  let { file, st } = await lookup(parts);
  if (st?.isDirectory()) {
    if (parts.length && !pathname.endsWith("/")) {
      return send(res, 307, "", {
        location:
          "/" + parts.map(encodeURIComponent).join("/") + "/" + url.search,
      });
    }
    file = path.join(file, "index.html");
    st = await info(file);
  } else if (!st && parts.length && !pathname.endsWith("/")) {
    ({ file, st } = await lookup(parts, ".html"));
  }
  if (!st?.isFile()) return send(res, 404, "Not Found");
  const real = await realpath(file);
  if (!real.startsWith((await realpath(ROOT)) + path.sep))
    return send(res, 404, "Not Found");

  if (/\.html$/i.test(file)) {
    const html = await versionShared(await readFile(file, "utf8"));
    const headers = {
      ...BASE_HEADERS,
      "content-type": TYPES.html,
      "cache-control": "public, max-age=0, must-revalidate",
      etag: `W/"${hash(html)}"`,
    };
    if (req.headers["if-none-match"] === headers.etag) {
      res.writeHead(304, headers);
      return res.end();
    }
    headers["content-length"] = Buffer.byteLength(html);
    res.writeHead(200, headers);
    return res.end(req.method === "HEAD" ? undefined : html);
  }

  const etag = `W/"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
  const headers = {
    ...BASE_HEADERS,
    "content-type":
      TYPES[path.extname(file).slice(1).toLowerCase()] ||
      "application/octet-stream",
    "cache-control": "public, max-age=0, must-revalidate",
    "accept-ranges": "bytes",
    etag,
  };
  if (req.headers["if-none-match"] === etag) {
    res.writeHead(304, headers);
    return res.end();
  }

  let status = 200,
    start = 0,
    end = st.size - 1;
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
  if (range && (range[1] || range[2])) {
    if (range[1]) {
      start = Number(range[1]);
      if (range[2]) end = Math.min(Number(range[2]), end);
    } else start = Math.max(st.size - Number(range[2]), 0);
    if (start > end) {
      res.writeHead(416, {
        ...BASE_HEADERS,
        "content-range": `bytes */${st.size}`,
      });
      return res.end();
    }
    status = 206;
    headers["content-range"] = `bytes ${start}-${end}/${st.size}`;
  }
  headers["content-length"] = st.size ? end - start + 1 : 0;
  res.writeHead(status, headers);
  if (req.method === "HEAD" || !st.size) return res.end();
  createReadStream(file, { start, end })
    .on("error", () => res.destroy())
    .pipe(res);
}

createServer(async (req, res) => {
  try {
    const url = new URL("http://localhost" + req.url);
    if (url.pathname.startsWith("/api/")) return await api(req, res);
    await serveFile(req, res, url);
  } catch (e) {
    console.error(e);
    if (res.headersSent) return res.destroy();
    json(res, { ok: false, error: "server" }, 500);
  }
}).listen(PORT, "127.0.0.1", () =>
  console.log(`xionco-web di 127.0.0.1:${PORT}, root ${ROOT}`),
);
