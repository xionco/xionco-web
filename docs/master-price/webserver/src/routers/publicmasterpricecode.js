// publicmasterpricecode.js — GET /api/public/master-price?ids=69,70 → { ok: true, items: [{ no, price1 }] }
//
// Endpoint publik READ-ONLY untuk situs XIONCO (dipanggil Cloudflare Worker xionco-web, cache ±10 menit).
// NON-ITCC. Tidak memakai cookie / sesi, tidak membuka rute lain: router ini hanya punya GET "/".
//
// Pengaman:
// - ids: 1–100 bilangan bulat positif, dipisah koma; parameter lain ditolak (400).
// - Query berparameter (lihat services/publicMasterPrice.js), hanya kolom no & price1.
// - Rate limit per IP di memori: 60/menit tanpa kunci, 600/menit dengan kunci yang benar.
// - PUBLIC_MASTER_PRICE_KEY (env, opsional): bila diisi, header x-master-price-key WAJIB sama
//   (dibandingkan timing-safe) → endpoint praktis hanya untuk worker. Kosong = terbuka (publik).
import express from "express";
import crypto from "node:crypto";
import { parseIds, getMasterPrices, MAX_IDS } from "../services/publicMasterPrice.js";

/** Batas permintaan sederhana (jendela tetap per kunci). Mengembalikan fungsi key → boleh? */
export function createLimiter({ limit, windowMs = 60_000, now = Date.now, maxKeys = 10_000 }) {
  const hits = new Map();
  return (key) => {
    const t = now();
    let h = hits.get(key);
    if (!h || t - h.start >= windowMs) {
      h = { start: t, n: 0 };
      hits.set(key, h);
      if (hits.size > maxKeys) for (const [k, v] of hits) if (t - v.start >= windowMs) hits.delete(k);
    }
    h.n += 1;
    return h.n <= limit;
  };
}

/** null = tanpa kunci (mode publik); true/false = kunci dikonfigurasi & cocok/tidak. */
export function checkKey(got, want) {
  if (!want) return null;
  const a = Buffer.from(String(got || "")), b = Buffer.from(String(want));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function createPublicMasterPriceRouter({ env = process.env, limitOpen = createLimiter({ limit: 60 }), limitKey = createLimiter({ limit: 600 }) } = {}) {
  const router = express.Router();

  router.get("/", async (req, res) => {
    res.set("Cache-Control", "no-store");
    res.set("X-Content-Type-Options", "nosniff");

    const k = checkKey(req.get("x-master-price-key"), env.PUBLIC_MASTER_PRICE_KEY);
    if (k === false) return res.status(401).json({ ok: false, error: "kunci" });
    if (!(k ? limitKey : limitOpen)(req.ip || "?")) {
      res.set("Retry-After", "60");
      return res.status(429).json({ ok: false, error: "terlalu banyak permintaan" });
    }

    const extra = Object.keys(req.query || {}).filter((q) => q !== "ids");
    const ids = extra.length ? null : parseIds(req.query?.ids);
    if (!ids) return res.status(400).json({ ok: false, error: `ids: 1–${MAX_IDS} bilangan bulat positif, dipisah koma` });

    try {
      const items = await getMasterPrices(ids);
      res.set("Cache-Control", "public, max-age=300");
      return res.json({ ok: true, items });
    } catch (e) {
      console.error("[public-master-price]", e?.code || e?.message || e);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.all("/", (req, res) => res.set("Allow", "GET").status(405).json({ ok: false, error: "metode" }));
  return router;
}

export default createPublicMasterPriceRouter();
