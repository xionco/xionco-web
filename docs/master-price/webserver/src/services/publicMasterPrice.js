// publicMasterPrice.js — Master Price (databaseallitem.price1) untuk situs publik (READ-ONLY).
//
// Dipakai oleh src/routers/publicmasterpricecode.js (GET /api/public/master-price?ids=69,70).
// NON-ITCC: modul terpisah, tidak memakai / mengubah src/services/itcc/* (itemCatalog.js, suggest.js).
// Hanya SELECT `no`, `price1` dari databaseallitem — tidak ada kolom lain yang dibaca atau dikirim,
// tidak ada penulisan ke database.
import { queryPromise } from "../config/connection.js";

export const MAX_IDS = 100;
const MAX_ID = 2147483647; // INT databaseallitem.no

// Bisa diganti di test (tanpa koneksi MySQL).
export const masterPriceDeps = { query: (sql, params) => queryPromise(1, sql, params) };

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

/** price1 bertipe TEXT → bilangan bulat > 0, atau null bila isinya bukan angka (mis. "", "X"). */
export function toPrice(v) {
  const s = String(v ?? "").trim();
  if (!/^\d{1,12}(\.\d+)?$/.test(s)) return null;
  const n = Math.round(Number(s));
  return n > 0 ? n : null;
}

/** [{ no, price1 }] untuk ID yang ada & ber-harga sah. ID yang tidak ada di master tidak dikembalikan. */
export async function getMasterPrices(ids) {
  if (!Array.isArray(ids) || !ids.length) return [];
  const rows = await masterPriceDeps.query(
    `SELECT no, price1 FROM databaseallitem WHERE no IN (${ids.map(() => "?").join(",")})`,
    ids,
  );
  return rows
    .map((r) => ({ no: Number(r.no), price1: toPrice(r.price1) }))
    .filter((r) => Number.isInteger(r.no) && r.price1 !== null);
}
