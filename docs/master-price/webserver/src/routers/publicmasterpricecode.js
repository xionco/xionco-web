// publicmasterpricecode.js — GET /api/public/master-price?ids=69,70 → { ok: true, items: [{ no, price1 }], at }
//
// Endpoint READ-ONLY untuk situs XIONCO: hanya dipanggil Cloudflare Worker xionco-web (/api/master-price),
// yang menyimpan cache ±10 menit. NON-ITCC. Tanpa cookie / sesi; router ini hanya punya GET "/".
//
// Pengaman:
// - Kunci WAJIB: header x-master-price-key = env PUBLIC_MASTER_PRICE_KEY_<LOCAL|BETA|PRODUCTION> (sesuai NODE_ENV,
//   konvensi src/config/env.js; ≥ 32 karakter, dibandingkan timing-safe).
//   Kunci belum diisi / terlalu pendek → 503 (endpoint mati), bukan terbuka untuk umum.
// - ids: 1–100 bilangan bulat positif, dipisah koma; parameter lain ditolak (400).
// - Query berparameter (services/publicMasterPrice.js): hanya no & price1, item hidden tidak dikirim.
// - Batas permintaan: kunci salah dihitung per alamat SOCKET (bukan X-Forwarded-For, yang bisa dipalsukan
//   karena app.set("trust proxy", true)); permintaan berkunci benar dibatasi 600/menit total.
// - Database gagal / tidak terjangkau / lewat batas waktu (3 detik, services/publicMasterPrice.js) → 500 tanpa detail;
//   log hanya kode error (tanpa pesan, SQL, atau kunci). Worker xionco-web memperlakukannya sebagai gagal (fail-closed).
// - Cache-Control: no-store di semua respons — cache hanya di worker (tidak ada cache perantara yang menahan harga lama).
import express from "express";
import crypto from "node:crypto";
import { parseIds, getMasterPrices, MAX_IDS } from "../services/publicMasterPrice.js";

export const MIN_KEY_LENGTH = 32;

/** Batas permintaan sederhana (jendela tetap per kunci). Mengembalikan fungsi key → boleh? */
export function createLimiter({ limit, windowMs = 60_000, now = Date.now, maxKeys = 10_000 }) {
  const hits = new Map();
  return (key) => {
    const t = now();
    let h = hits.get(key);
    if (!h || t - h.start >= windowMs) {
      if (!h && hits.size >= maxKeys) {
        for (const [k, v] of hits) if (t - v.start >= windowMs) hits.delete(k);
        if (hits.size >= maxKeys) return false; // tabel penuh oleh banyak alamat → tolak, jangan tumbuh tanpa batas
      }
      h = { start: t, n: 0 };
      hits.set(key, h);
    }
    h.n += 1;
    return h.n <= limit;
  };
}

/** "off" = kunci belum dikonfigurasi (endpoint mati); true / false = kunci cocok / tidak. */
export function checkKey(got, want) {
  if (typeof want !== "string" || want.length < MIN_KEY_LENGTH) return "off";
  if (typeof got !== "string") return false;
  const a = crypto.createHash("sha256").update(got).digest();
  const b = crypto.createHash("sha256").update(want).digest();
  return crypto.timingSafeEqual(a, b); // hash berpanjangan tetap → tidak membocorkan panjang kunci
}

/** Kunci untuk NODE_ENV saat ini: PUBLIC_MASTER_PRICE_KEY_LOCAL / _BETA / _PRODUCTION (default local). */
export function keyFromEnv(env) {
  const suffix = String(env.NODE_ENV || "local").toUpperCase();
  return env[`PUBLIC_MASTER_PRICE_KEY_${suffix}`];
}

/** Alamat koneksi TCP sebenarnya (tidak dipengaruhi header X-Forwarded-For). */
const socketAddress = (req) => req.socket?.remoteAddress || "?";

export function createPublicMasterPriceRouter({
  env = process.env,
  limitBad = createLimiter({ limit: 20 }),
  limitOk = createLimiter({ limit: 600 }),
  log = (...a) => console.error(...a),
} = {}) {
  const router = express.Router();
  const send = (res, status, body, extra) => {
    res.set("Cache-Control", "no-store");
    res.set("X-Content-Type-Options", "nosniff");
    if (extra) res.set(extra);
    return res.status(status).json(body);
  };

  router.get("/", async (req, res) => {
    const k = checkKey(req.get("x-master-price-key"), keyFromEnv(env));
    if (k === "off") return send(res, 503, { ok: false, error: "belum dikonfigurasi" });
    if (k === false) {
      if (!limitBad(socketAddress(req))) return send(res, 429, { ok: false, error: "terlalu banyak permintaan" }, { "Retry-After": "60" });
      return send(res, 401, { ok: false, error: "kunci" });
    }
    if (!limitOk("worker")) return send(res, 429, { ok: false, error: "terlalu banyak permintaan" }, { "Retry-After": "60" });

    const extra = Object.keys(req.query || {}).filter((q) => q !== "ids");
    const ids = extra.length ? null : parseIds(req.query?.ids);
    if (!ids) return send(res, 400, { ok: false, error: `ids: 1–${MAX_IDS} bilangan bulat positif, dipisah koma` });

    try {
      const items = await getMasterPrices(ids);
      return send(res, 200, { ok: true, items, at: new Date().toISOString() });
    } catch (e) {
      log("[public-master-price]", e?.code || "error");
      return send(res, 500, { ok: false, error: "server" });
    }
  });

  router.all("/", (req, res) => send(res, 405, { ok: false, error: "metode" }, { Allow: "GET" }));
  return router;
}

export default createPublicMasterPriceRouter();
