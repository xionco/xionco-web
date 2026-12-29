/* Lingkungan worker tiruan untuk test: D1 = SQLite sungguhan (node:sqlite) dengan FUNNEL_SCHEMA asli, aset statis = file repo
   (bisa diganti per path), ctx.waitUntil terkumpul, spy Conversions API (fetch ke graph.facebook.com). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { createRequire } from "node:module";
import { FUNNEL_SCHEMA } from "../../worker/funnel.js";
const F = createRequire(import.meta.url)("./order-fixtures.js");

export const ROOT = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
);
export const ORIGIN = "https://xionco.example";

export function d1() {
  const db = new DatabaseSync(":memory:");
  FUNNEL_SCHEMA.forEach((q) => db.exec(q));
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    first: async () => {
      const r = db.prepare(sql).get(...args);
      return r ? { ...r } : null;
    },
    all: async () => ({
      results: db
        .prepare(sql)
        .all(...args)
        .map((r) => ({ ...r })),
    }),
    run: async () => {
      const r = db.prepare(sql).run(...args);
      return { success: true, meta: { changes: Number(r.changes) } };
    },
  });
  return {
    raw: db,
    prepare: (sql) => stmt(sql),
    batch: async (list) => {
      const out = [];
      for (const s of list) out.push(await s.run());
      return out;
    },
  };
}
/** over: { '/data/products.json': () => Response } */
export function assets(over = {}) {
  return {
    fetch: async (req) => {
      const p = new URL(req.url).pathname;
      if (over[p]) return over[p]();

      if (p === "/data/features.json")
        return new Response('{"features":{"masterPrice":false}}', {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      const f = path.join(ROOT, p);
      if (!fs.existsSync(f)) return new Response("tidak ada", { status: 404 });
      return new Response(fs.readFileSync(f), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  };
}
export function ctx() {
  const w = [];
  return { w, waitUntil: (p) => w.push(p), done: () => Promise.all(w) };
}
/** fetch global tiruan: panggilan ke Meta dicatat, sisanya diteruskan ke pass (bila ada) */
export function capiSpy(pass) {
  const calls = [],
    orig = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("graph.facebook.com")) {
      calls.push({ url: String(url), body: JSON.parse(init.body) });
      return new Response("{}", { status: 200 });
    }
    return pass ? pass(url, init) : new Response("{}", { status: 404 });
  };
  return {
    calls,
    leads: () => calls.filter((c) => c.body.data[0].event_name === "Lead"),
    restore: () => {
      globalThis.fetch = orig;
    },
  };
}
export const rowOf = (env, id) => {
  const r = env.DB.raw
    .prepare("SELECT * FROM funnel_order WHERE id = ?")
    .get(id);
  return r ? { ...r, data: JSON.parse(r.data) } : null;
};
export const countOf = (env) =>
  Number(env.DB.raw.prepare("SELECT COUNT(*) n FROM funnel_order").get().n);
/** Tahap D — katalog yang berubah BESERTA indeks harga yang dibangun ulang (deploy normal) → override ASSETS */
export function catalogWith(fn) {
  const c = F.catalogWith(fn);
  return {
    "/data/products.json": () => new Response(c.buf, { status: 200 }),
    "/data/price-index.json": () => new Response(c.text, { status: 200 }),
    _c: c,
  };
}
/** katalog publish yang berubah: fn(items) mengubah salinan data/products.json */
export function productsWith(fn) {
  const doc = JSON.parse(
    fs.readFileSync(path.join(ROOT, "data", "products.json"), "utf8"),
  );
  fn(doc.items);
  const body = JSON.stringify(doc);
  return () =>
    new Response(body, {
      status: 200,
      headers: { "content-type": "application/json" },
    });
}
