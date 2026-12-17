/**
 * @description GET /api/public/master-price (NON-ITCC) lewat HTTP sungguhan (express + server lokal),
 * database diganti fake (tidak ada koneksi MySQL). Memastikan: hanya no & price1, query berparameter,
 * validasi ids, batas jumlah, rate limit, kunci opsional, metode selain GET ditolak, tidak ada rute lain.
 */
import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { masterPriceDeps, parseIds, toPrice, getMasterPrices, MAX_IDS } from "../src/services/publicMasterPrice.js";
import { createPublicMasterPriceRouter, createLimiter, checkKey } from "../src/routers/publicmasterpricecode.js";

// baris master palsu — kolom lain (HPP, kode, stok) sengaja ada untuk memastikan tidak ikut terkirim
const ROWS = {
  69: { no: 69, product: "GUISE KYRIOS 3 Seater", price1: "3978000", code2: "UP", harga_bottom: 1, investor: "rahasia" },
  70: { no: 70, product: "GUISE SET", price1: "7018000", code2: "UP", harga_bottom: 2 },
  71: { no: 71, product: "HALVED 200", price1: "X", code2: "UP" },
  72: { no: 72, product: "kosong", price1: "", code2: "" },
};
const calls = [];
masterPriceDeps.query = async (sql, params) => {
  calls.push({ sql, params });
  if (!/^SELECT no, price1 FROM databaseallitem WHERE no IN \((\?,)*\?\)$/.test(sql)) throw new Error("SQL tak terduga: " + sql);
  return params.filter((id) => ROWS[id]).map((id) => ({ ...ROWS[id] }));
};

async function serve(opts, fn) {
  const app = express();
  app.set("trust proxy", true);
  app.use("/api/public/master-price", createPublicMasterPriceRouter(opts));
  app.use((req, res) => res.status(404).json({ ok: false, error: "404" }));
  const srv = app.listen(0);
  await new Promise((r) => srv.once("listening", r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try { await fn(base); } finally { srv.close(); }
}

test("parseIds: bilangan bulat positif unik & urut, batas jumlah", () => {
  assert.deepEqual(parseIds("70,69,69"), [69, 70]);
  for (const bad of ["", "0", "-1", "1.5", "a", "1,,2", "1, 2", "01", "2147483648", " 69", undefined, null, ["69"]]) assert.equal(parseIds(bad), null, String(bad));
  assert.equal(parseIds(Array.from({ length: MAX_IDS }, (_, i) => i + 1).join(",")).length, MAX_IDS);
  assert.equal(parseIds(Array.from({ length: MAX_IDS + 1 }, (_, i) => i + 1).join(",")), null);
});

test("toPrice: price1 TEXT → bilangan bulat > 0", () => {
  assert.equal(toPrice("3978000"), 3978000);
  assert.equal(toPrice(" 3978000 "), 3978000);
  assert.equal(toPrice("1500.6"), 1501);
  for (const bad of ["", "X", "0", "-5", null, undefined, "1e6", "12abc"]) assert.equal(toPrice(bad), null, String(bad));
});

test("getMasterPrices: hanya no & price1, harga tidak sah dibuang, query berparameter", async () => {
  calls.length = 0;
  const items = await getMasterPrices([69, 70, 71, 72, 999]);
  assert.deepEqual(items, [{ no: 69, price1: 3978000 }, { no: 70, price1: 7018000 }]);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].params, [69, 70, 71, 72, 999]);
  assert.ok(!/\d/.test(calls[0].sql.replace("price1", "")), "nilai ID tidak boleh masuk ke teks SQL");
});

test("HTTP: respons berisi no & price1 saja, cache publik 5 menit", async () => {
  await serve({}, async (base) => {
    const r = await fetch(`${base}/api/public/master-price?ids=70,69,999`);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("cache-control"), "public, max-age=300");
    const j = await r.json();
    assert.deepEqual(j, { ok: true, items: [{ no: 69, price1: 3978000 }, { no: 70, price1: 7018000 }] });
    assert.ok(!JSON.stringify(j).match(/product|code2|harga_bottom|investor/));
  });
});

test("HTTP: validasi ids & parameter", async () => {
  await serve({}, async (base) => {
    for (const q of ["", "?ids=", "?ids=abc", "?ids=0", "?ids=1;DROP", "?ids=1&ids=2", "?ids=1&x=2", "?ids=" + Array.from({ length: 101 }, (_, i) => i + 1).join(",")]) {
      const r = await fetch(`${base}/api/public/master-price${q}`);
      assert.equal(r.status, 400, q);
      assert.equal(r.headers.get("cache-control"), "no-store");
    }
  });
});

test("HTTP: hanya GET; tidak ada rute lain di bawahnya", async () => {
  await serve({}, async (base) => {
    for (const m of ["POST", "PUT", "DELETE", "PATCH"]) assert.equal((await fetch(`${base}/api/public/master-price?ids=69`, { method: m })).status, 405, m);
    assert.equal((await fetch(`${base}/api/public/master-price/x?ids=69`)).status, 404);
    assert.equal((await fetch(`${base}/api/public/master-price/../adminlist`)).status, 404);
  });
});

test("HTTP: database error → 500 tanpa detail internal", async () => {
  const q = masterPriceDeps.query;
  masterPriceDeps.query = async () => { throw Object.assign(new Error("ER_ACCESS_DENIED_ERROR: user@10.0.0.5"), { code: "ER_ACCESS_DENIED_ERROR" }); };
  const err = console.error; console.error = () => {};
  try {
    await serve({}, async (base) => {
      const r = await fetch(`${base}/api/public/master-price?ids=69`);
      assert.equal(r.status, 500);
      assert.deepEqual(await r.json(), { ok: false, error: "server" });
      assert.equal(r.headers.get("cache-control"), "no-store");
    });
  } finally { masterPriceDeps.query = q; console.error = err; }
});

test("rate limit: per IP, 429 setelah batas", async () => {
  await serve({ limitOpen: createLimiter({ limit: 2 }) }, async (base) => {
    assert.equal((await fetch(`${base}/api/public/master-price?ids=69`)).status, 200);
    assert.equal((await fetch(`${base}/api/public/master-price?ids=69`)).status, 200);
    const r = await fetch(`${base}/api/public/master-price?ids=69`);
    assert.equal(r.status, 429);
    assert.equal(r.headers.get("retry-after"), "60");
    // IP lain (X-Forwarded-For, trust proxy) punya kuota sendiri
    assert.equal((await fetch(`${base}/api/public/master-price?ids=69`, { headers: { "x-forwarded-for": "203.0.113.9" } })).status, 200);
  });
  let t = 0; const lim = createLimiter({ limit: 1, windowMs: 1000, now: () => t });
  assert.equal(lim("a"), true); assert.equal(lim("a"), false); t = 1000; assert.equal(lim("a"), true);
});

test("kunci opsional: bila diisi, header wajib cocok", async () => {
  assert.equal(checkKey("x", ""), null);
  assert.equal(checkKey("abc", "abc"), true);
  assert.equal(checkKey("abd", "abc"), false);
  assert.equal(checkKey("", "abc"), false);
  await serve({ env: { PUBLIC_MASTER_PRICE_KEY: "s3cret" } }, async (base) => {
    assert.equal((await fetch(`${base}/api/public/master-price?ids=69`)).status, 401);
    assert.equal((await fetch(`${base}/api/public/master-price?ids=69`, { headers: { "x-master-price-key": "salah" } })).status, 401);
    assert.equal((await fetch(`${base}/api/public/master-price?ids=69`, { headers: { "x-master-price-key": "s3cret" } })).status, 200);
  });
});
