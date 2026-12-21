/**
 * @description GET /api/public/master-price (NON-ITCC) lewat HTTP sungguhan (express + server lokal),
 * database diganti fake (tidak ada koneksi MySQL). Memastikan: kunci wajib, hanya no & price1, item hidden
 * tidak dikirim, query berparameter, validasi ids & price1, rate limit tidak bisa diakali X-Forwarded-For,
 * no-store di semua respons, metode selain GET ditolak, tidak ada rute lain, error database tanpa detail.
 * Phase 6A: ID tidak ditemukan, price1 NULL / "0", 100 ID, database tidak tersedia, batas waktu, kontrak respons ketat.
 * Uji MySQL sungguhan: test/public-master-price-mysql.test.js (opt-in MP_MYSQL_ITEST=1).
 */
import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { masterPriceDeps, parseIds, toPrice, getMasterPrices, MAX_IDS, QUERY_TIMEOUT_MS, DEADLINE_MS } from "../src/services/publicMasterPrice.js";
import { createPublicMasterPriceRouter, createLimiter, checkKey, keyFromEnv, MIN_KEY_LENGTH } from "../src/routers/publicmasterpricecode.js";

const KEY = "k".repeat(40);
const ENV = { NODE_ENV: "production", PUBLIC_MASTER_PRICE_KEY_PRODUCTION: KEY };
const H = { "x-master-price-key": KEY };

// baris master palsu — kolom lain (HPP, kode, stok) sengaja ada untuk memastikan tidak ikut terkirim
const ROWS = {
  69: { no: 69, product: "GUISE KYRIOS 3 Seater", price1: "3978000", hidden: "false", code2: "UP", harga_bottom: 1, investor: "rahasia" },
  70: { no: 70, product: "GUISE SET", price1: " 7018000 ", hidden: "false", code2: "UP", harga_bottom: 2 },
  71: { no: 71, product: "HALVED 200", price1: "X", hidden: "false" },
  72: { no: 72, product: "kosong", price1: "", hidden: "false" },
  73: { no: 73, product: "desimal", price1: "1500.6", hidden: "false" },
  107: { no: 107, product: "RHOMBIO HIGH", price1: "5000000", hidden: "true" },
  108: { no: 108, product: "hidden kosong", price1: "100000", hidden: "" },
  159: { no: 159, product: "price1 NULL", price1: null, hidden: "false" },
  685: { no: 685, product: "price1 nol", price1: "0", hidden: "false" },
};
const calls = [];
masterPriceDeps.query = async (sql, params) => {
  calls.push({ sql, params });
  if (!/^SELECT no, price1 FROM databaseallitem WHERE no IN \((\?,)*\?\) AND \(hidden IS NULL OR hidden <> 'true'\)$/.test(sql)) throw new Error("SQL tak terduga: " + sql);
  return params.filter((id) => ROWS[id] && ROWS[id].hidden !== "true").map((id) => ({ ...ROWS[id] }));
};

async function serve(opts, fn) {
  const app = express();
  app.set("trust proxy", true); // sama seperti src/app.js
  app.use("/api/public/master-price", createPublicMasterPriceRouter({ env: ENV, log: () => {}, ...opts }));
  app.use((req, res) => res.status(404).json({ ok: false, error: "404" }));
  const srv = app.listen(0);
  await new Promise((r) => srv.once("listening", r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try { await fn(base); } finally { srv.close(); }
}
const get = (base, q = "?ids=69", headers = H, method = "GET") => fetch(`${base}/api/public/master-price${q}`, { headers, method });

test("parseIds: bilangan bulat positif unik & urut, batas jumlah", () => {
  assert.deepEqual(parseIds("70,69,69"), [69, 70]);
  for (const bad of ["", "0", "-1", "1.5", "a", "1,,2", "1, 2", "01", "2147483648", " 69", undefined, null, ["69"]]) assert.equal(parseIds(bad), null, String(bad));
  assert.equal(parseIds(Array.from({ length: MAX_IDS }, (_, i) => i + 1).join(",")).length, MAX_IDS);
  assert.equal(parseIds(Array.from({ length: MAX_IDS + 1 }, (_, i) => i + 1).join(",")), null);
});

test("toPrice: hanya bilangan bulat > 0; desimal & teks ditolak (tidak dibulatkan)", () => {
  assert.equal(toPrice("3978000"), 3978000);
  assert.equal(toPrice(" 3978000 "), 3978000);
  assert.equal(toPrice(3978000), 3978000);
  for (const bad of ["", "X", "0", "-5", null, undefined, "1e6", "12abc", "1500.6", "1500.0", "1.500.000", "1,500,000", "9999999999999", {}, [], true]) assert.equal(toPrice(bad), null, String(bad));
});

test("getMasterPrices: hanya no & price1, hidden & harga tidak sah dibuang, query berparameter", async () => {
  calls.length = 0;
  const items = await getMasterPrices([69, 70, 71, 72, 73, 107, 108, 999]);
  assert.deepEqual(items, [{ no: 69, price1: 3978000 }, { no: 70, price1: 7018000 }, { no: 108, price1: 100000 }]);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].params, [69, 70, 71, 72, 73, 107, 108, 999]);
  assert.ok(!/\d/.test(calls[0].sql.replace("price1", "")), "nilai ID tidak boleh masuk ke teks SQL");
  assert.deepEqual(await getMasterPrices([]), []);
});

test("getMasterPrices: baris ganda / ID tak diminta diabaikan; hasil bukan daftar → error", async () => {
  const q = masterPriceDeps.query;
  try {
    masterPriceDeps.query = async () => [{ no: 69, price1: "1" }, { no: 69, price1: "2" }, { no: 5, price1: "3" }];
    assert.deepEqual(await getMasterPrices([69]), [{ no: 69, price1: 1 }]);
    masterPriceDeps.query = async () => null;
    await assert.rejects(getMasterPrices([69]));
  } finally { masterPriceDeps.query = q; }
});

test("kunci: nama variabel ikut NODE_ENV; kunci < 32 karakter = mati", () => {
  assert.equal(keyFromEnv({ NODE_ENV: "production", PUBLIC_MASTER_PRICE_KEY_PRODUCTION: "p", PUBLIC_MASTER_PRICE_KEY_LOCAL: "l" }), "p");
  assert.equal(keyFromEnv({ PUBLIC_MASTER_PRICE_KEY_LOCAL: "l" }), "l");
  assert.equal(keyFromEnv({ NODE_ENV: "beta", PUBLIC_MASTER_PRICE_KEY_BETA: "b" }), "b");
  assert.equal(checkKey(KEY, undefined), "off");
  assert.equal(checkKey(KEY, "x".repeat(MIN_KEY_LENGTH - 1)), "off");
  assert.equal(checkKey(KEY, KEY), true);
  assert.equal(checkKey(KEY + "x", KEY), false);
  assert.equal(checkKey("", KEY), false);
  assert.equal(checkKey(undefined, KEY), false);
});

test("HTTP: kunci belum dikonfigurasi → 503 (tidak terbuka untuk umum)", async () => {
  for (const env of [{}, { PUBLIC_MASTER_PRICE_KEY_LOCAL: "pendek" }, { NODE_ENV: "production", PUBLIC_MASTER_PRICE_KEY_LOCAL: KEY }]) {
    await serve({ env }, async (base) => {
      const r = await get(base, "?ids=69", {});
      assert.equal(r.status, 503, JSON.stringify(env));
      assert.equal(r.headers.get("cache-control"), "no-store");
      assert.deepEqual(await r.json(), { ok: false, error: "belum dikonfigurasi" });
    });
  }
});

test("HTTP: tanpa kunci / kunci salah → 401 tanpa data", async () => {
  await serve({}, async (base) => {
    for (const h of [{}, { "x-master-price-key": "salah" }, { "x-master-price-key": KEY.slice(1) }]) {
      const r = await get(base, "?ids=69", h);
      assert.equal(r.status, 401);
      assert.ok(!/price1|3978000/.test(await r.text()));
    }
  });
});

test("HTTP: respons berisi no & price1 saja (+ waktu server), no-store", async () => {
  await serve({}, async (base) => {
    const r = await get(base, "?ids=70,69,107,999");
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("cache-control"), "no-store");
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    const j = await r.json();
    assert.deepEqual(j.items, [{ no: 69, price1: 3978000 }, { no: 70, price1: 7018000 }]);
    assert.deepEqual(Object.keys(j).sort(), ["at", "items", "ok"]);
    assert.ok(!Number.isNaN(Date.parse(j.at)));
    assert.ok(!JSON.stringify(j).match(/product|code2|harga_bottom|investor|hidden|RHOMBIO/));
  });
});

test("HTTP: validasi ids & parameter", async () => {
  await serve({}, async (base) => {
    for (const q of ["", "?ids=", "?ids=abc", "?ids=0", "?ids=1;DROP", "?ids=1&ids=2", "?ids=1&x=2", "?ids=" + Array.from({ length: 101 }, (_, i) => i + 1).join(",")]) {
      const r = await get(base, q);
      assert.equal(r.status, 400, q);
      assert.equal(r.headers.get("cache-control"), "no-store");
    }
  });
});

test("HTTP: hanya GET; tidak ada rute lain di bawahnya", async () => {
  await serve({}, async (base) => {
    for (const m of ["POST", "PUT", "DELETE", "PATCH"]) {
      const r = await get(base, "?ids=69", H, m);
      assert.equal(r.status, 405, m);
      assert.equal(r.headers.get("allow"), "GET");
    }
    assert.equal((await get(base, "/x?ids=69")).status, 404);
    assert.equal((await fetch(`${base}/api/public/master-price/../adminlist`)).status, 404);
  });
});

test("HTTP: database error → 500 tanpa detail internal, tidak ada harga", async () => {
  const q = masterPriceDeps.query, logged = [];
  masterPriceDeps.query = async () => { throw Object.assign(new Error("ER_ACCESS_DENIED_ERROR: user@10.0.0.5 password=x"), { code: "ER_ACCESS_DENIED_ERROR" }); };
  try {
    await serve({ log: (...a) => logged.push(a.join(" ")) }, async (base) => {
      const r = await get(base);
      assert.equal(r.status, 500);
      assert.deepEqual(await r.json(), { ok: false, error: "server" });
      assert.equal(r.headers.get("cache-control"), "no-store");
    });
    assert.ok(logged.length === 1 && !/password|10\.0\.0\.5/.test(logged[0]), "log hanya kode error");
  } finally { masterPriceDeps.query = q; }
});

test("rate limit: kunci salah dihitung per alamat socket — X-Forwarded-For tidak memberi kuota baru", async () => {
  await serve({ limitBad: createLimiter({ limit: 2 }) }, async (base) => {
    const bad = { "x-master-price-key": "salah" };
    assert.equal((await get(base, "?ids=69", bad)).status, 401);
    assert.equal((await get(base, "?ids=69", bad)).status, 401);
    const r = await get(base, "?ids=69", { ...bad, "x-forwarded-for": "203.0.113.9" });
    assert.equal(r.status, 429);
    assert.equal(r.headers.get("retry-after"), "60");
    assert.equal((await get(base)).status, 200, "kunci benar tidak ikut terblokir");
  });
});

test("rate limit: permintaan berkunci dibatasi total; limiter tidak tumbuh tanpa batas", async () => {
  await serve({ limitOk: createLimiter({ limit: 2 }) }, async (base) => {
    assert.equal((await get(base)).status, 200);
    assert.equal((await get(base)).status, 200);
    assert.equal((await get(base, "?ids=69", { ...H, "x-forwarded-for": "198.51.100.1" })).status, 429);
  });
  let t = 0; const lim = createLimiter({ limit: 1, windowMs: 1000, now: () => t, maxKeys: 2 });
  assert.equal(lim("a"), true); assert.equal(lim("a"), false); t = 1000; assert.equal(lim("a"), true);
  assert.equal(lim("b"), true);
  assert.equal(lim("c"), false, "tabel penuh → tolak");
  t = 5000; assert.equal(lim("c"), true, "entri kedaluwarsa dibersihkan");
});

/* ---------------- Phase 6A ---------------- */
const withQuery = async (fn, body) => { const q = masterPriceDeps.query; masterPriceDeps.query = fn; try { await body(); } finally { masterPriceDeps.query = q; } };

test("no tidak ditemukan → 200 dengan items kosong (bukan error); campuran ditemukan & tidak", async () => {
  await serve({}, async (base) => {
    const r = await get(base, "?ids=999,998");
    assert.equal(r.status, 200);
    assert.deepEqual((await r.json()).items, []);
    assert.deepEqual((await (await get(base, "?ids=999,69")).json()).items, [{ no: 69, price1: 3978000 }]);
  });
});

test("price1 NULL / kosong / \"0\" / teks / desimal tidak dikirim (worker memakai harga statis untuk ID itu)", async () => {
  await serve({}, async (base) => {
    const j = await (await get(base, "?ids=71,72,73,159,685,69")).json();
    assert.deepEqual(j.items, [{ no: 69, price1: 3978000 }]);
  });
});

test("banyak ID: 100 ID dalam satu request → satu query berparameter, hasil urut & unik", async () => {
  const ids = Array.from({ length: MAX_IDS }, (_, i) => 1000 + i);
  let n = 0, got;
  await withQuery(async (sql, params) => { n++; got = params; return params.map((no) => ({ no, price1: String(no * 1000) })).reverse(); }, async () => {
    await serve({}, async (base) => {
      const j = await (await get(base, "?ids=" + [...ids].reverse().join(","))).json();
      assert.equal(j.items.length, MAX_IDS);
      assert.deepEqual(j.items.map((x) => x.no), ids);
      assert.equal(j.items[0].price1, 1000000);
    });
  });
  assert.equal(n, 1);
  assert.deepEqual(got, ids);
});

test("database tidak tersedia (ECONNREFUSED / ENOTFOUND / pool tertutup) → 500 tanpa detail", async () => {
  for (const code of ["ECONNREFUSED", "ENOTFOUND", "POOL_CLOSED", "ER_ACCESS_DENIED_ERROR", "ER_NO_SUCH_TABLE"]) {
    const logged = [];
    await withQuery(async () => { throw Object.assign(new Error(`${code}: 10.1.2.3:3306 databaseallitem`), { code }); }, async () => {
      await serve({ log: (...a) => logged.push(a.join(" ")) }, async (base) => {
        const r = await get(base);
        assert.equal(r.status, 500, code);
        assert.deepEqual(await r.json(), { ok: false, error: "server" });
      });
    });
    assert.deepEqual(logged, [`[public-master-price] ${code}`]);
  }
});

test("batas waktu: query yang menggantung diputus oleh deadline → 500 jauh sebelum timeout worker (4 detik)", async () => {
  assert.ok(QUERY_TIMEOUT_MS < DEADLINE_MS && DEADLINE_MS < 4000, "urutan batas: query < deadline < worker");
  assert.equal(masterPriceDeps.deadlineMs, DEADLINE_MS);
  const d = masterPriceDeps.deadlineMs, logged = [];
  masterPriceDeps.deadlineMs = 80;
  try {
    await withQuery(() => new Promise(() => {}), async () => {
      await serve({ log: (...a) => logged.push(a.join(" ")) }, async (base) => {
        const t0 = Date.now(), r = await get(base);
        assert.equal(r.status, 500);
        assert.deepEqual(await r.json(), { ok: false, error: "server" });
        assert.ok(Date.now() - t0 < 1000, "berhenti di deadline");
      });
    });
    // timeout mysql2 (PROTOCOL_SEQUENCE_TIMEOUT) juga jatuh ke 500
    await withQuery(async () => { throw Object.assign(new Error("Query inactivity timeout"), { code: "PROTOCOL_SEQUENCE_TIMEOUT" }); }, async () => {
      await serve({ log: (...a) => logged.push(a.join(" ")) }, async (base) => assert.equal((await get(base)).status, 500));
    });
  } finally { masterPriceDeps.deadlineMs = d; }
  assert.deepEqual(logged, ["[public-master-price] MASTER_PRICE_TIMEOUT", "[public-master-price] PROTOCOL_SEQUENCE_TIMEOUT"]);
});

test("kontrak xionco-web: { ok: true, items: [{ no, price1 }], at } — no & price1 bilangan bulat > 0, urut naik, unik, at ISO UTC", async () => {
  await serve({}, async (base) => {
    const r = await get(base, "?ids=108,70,69");
    assert.equal(r.status, 200);
    assert.match(r.headers.get("content-type"), /^application\/json/);
    const j = await r.json();
    assert.equal(j.ok, true);
    assert.match(j.at, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
    j.items.forEach((x, i) => {
      assert.deepEqual(Object.keys(x), ["no", "price1"]);
      assert.ok(Number.isSafeInteger(x.no) && x.no > 0 && Number.isSafeInteger(x.price1) && x.price1 > 0);
      if (i) assert.ok(x.no > j.items[i - 1].no);
    });
    // galat: selalu { ok: false, error: string } tanpa items
    for (const [q, h] of [["?ids=x", H], ["?ids=69", {}]]) {
      const e = await (await get(base, q, h)).json();
      assert.deepEqual(Object.keys(e).sort(), ["error", "ok"]);
      assert.equal(e.ok, false);
    }
  });
});
