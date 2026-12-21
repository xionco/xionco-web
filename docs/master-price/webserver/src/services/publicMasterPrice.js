// publicMasterPrice.js — Master Price (databaseallitem.price1) untuk situs publik (READ-ONLY).
//
// Dipakai oleh src/routers/publicmasterpricecode.js (GET /api/public/master-price?ids=69,70).
// NON-ITCC: modul terpisah, tidak memakai / mengubah src/services/itcc/* (itemCatalog.js, suggest.js).
// Hanya SELECT `no`, `price1` dari databaseallitem — tidak ada kolom lain yang dikirim, tidak ada penulisan ke database.
// Item tersembunyi (hidden = 'true') TIDAK dikirim: situs memakai harga statisnya sendiri untuk item itu.
import { queryPromise } from "../config/connection.js";

export const MAX_IDS = 100;
const MAX_ID = 2147483647; // INT databaseallitem.no
const MAX_PRICE = 999999999999; // 12 digit

// Batas waktu database (Phase 6A). Worker xionco-web menunggu 4 detik, jadi server harus menyerah lebih dulu
// dan menjawab 500 — bukan membiarkan worker memutus koneksi.
// - QUERY_TIMEOUT_MS: timeout per query milik mysql2 (opsi `timeout` lewat queryPromise yang sama; connection.js tidak diubah).
// - DEADLINE_MS: batas total, juga menutup waktu menunggu koneksi pool / host database tidak terjangkau
//   (connectTimeout bawaan mysql2 10 detik).
export const QUERY_TIMEOUT_MS = 2500;
export const DEADLINE_MS = 3000;

// Bisa diganti di test (tanpa koneksi MySQL).
export const masterPriceDeps = {
  query: (sql, params) => queryPromise(1, { sql, timeout: QUERY_TIMEOUT_MS }, params),
  deadlineMs: DEADLINE_MS,
};

/** Tolak dengan kode MASTER_PRICE_TIMEOUT bila `p` belum selesai dalam `ms`. */
function withDeadline(p, ms) {
  let t;
  const late = new Promise((_, reject) => {
    t = setTimeout(() => reject(Object.assign(new Error("master price: batas waktu database"), { code: "MASTER_PRICE_TIMEOUT" })), ms);
  });
  return Promise.race([p, late]).finally(() => clearTimeout(t));
}

/** "69,70,69" → [69, 70]; null bila tidak sah (kosong, bukan bilangan bulat positif, > MAX_IDS). */
export function parseIds(raw) {
  if (typeof raw !== "string" || !raw || raw.length > MAX_IDS * 11) return null;
  const parts = raw.split(",");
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

/**
 * price1 bertipe TEXT → bilangan bulat rupiah > 0, atau null.
 * Hanya angka bulat (spasi di tepi diabaikan). Desimal, notasi ilmiah, pemisah ribuan, dan teks lain DITOLAK —
 * tidak dibulatkan, supaya harga yang salah ketik tidak diam-diam menjadi harga jual.
 * (17 Des 2026: 380/383 baris berisi angka bulat, 3 kosong, 0 desimal.)
 */
export function toPrice(v) {
  if (typeof v !== "string" && typeof v !== "number") return null;
  const s = String(v).trim();
  if (!/^\d{1,12}$/.test(s)) return null;
  const n = Number(s);
  return n > 0 && n <= MAX_PRICE ? n : null;
}

/** [{ no, price1 }] untuk ID yang ada, tidak tersembunyi, dan ber-harga sah. ID lain tidak dikembalikan. */
export async function getMasterPrices(ids) {
  if (!Array.isArray(ids) || !ids.length) return [];
  const rows = await withDeadline(
    masterPriceDeps.query(
      `SELECT no, price1 FROM databaseallitem WHERE no IN (${ids.map(() => "?").join(",")}) AND (hidden IS NULL OR hidden <> 'true')`,
      ids,
    ),
    masterPriceDeps.deadlineMs,
  );
  if (!Array.isArray(rows)) throw new Error("hasil query bukan daftar");
  const want = new Set(ids), seen = new Set(), out = [];
  for (const r of rows) {
    const no = Number(r?.no), price1 = toPrice(r?.price1);
    if (!Number.isInteger(no) || !want.has(no) || seen.has(no) || price1 === null) continue;
    seen.add(no);
    out.push({ no, price1 });
  }
  return out.sort((a, b) => a.no - b.no);
}
