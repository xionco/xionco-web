/**
 * @description GET /api/public/master-price (NON-ITCC) — MySQL INTEGRATION TEST SUNGGUHAN (bukan fake DB).
 *
 * OPT-IN: hanya jalan bila MP_MYSQL_ITEST=1 (pola sama dengan DU_MYSQL_ITEST di delivery-unit-mysql.test.js).
 * Membuat schema SEMENTARA `mp_itest_<waktu>` di MySQL lokal (kredensial *_LOCAL dari .env, atau file di MP_ENV_FILE),
 * mengarahkan pool db1 aplikasi ke schema itu, lalu menghapusnya di akhir. Schema lain (lokal maupun production)
 * tidak disentuh; tidak ada migrasi.
 *
 * Tabel `databaseallitem` dibuat dari struktur PRODUCTION (SHOW CREATE TABLE, 18 Des 2026, MySQL 8.4) — bukan dari
 * db/schema-parts/higsystem/databaseallitem.sql, karena file itu belum memuat kolom `hidden` yang dipakai endpoint.
 * Isi baris = data uji sintetis yang meniru kasus nyata production (price1 NULL / "0" / hidden).
 *
 * Membuktikan lewat HTTP + router + service + queryPromise/pool asli: no ditemukan / tidak, price1 sah / tidak,
 * 100 ID, input tidak sah & injeksi, tanpa kunci, perubahan price1 langsung terbaca (tanpa cache server),
 * endpoint tidak menulis (CHECKSUM TABLE), batas waktu (LOCK TABLES), tabel hilang (error database),
 * database tidak tersedia (host tidak terjangkau / tidak dikenal), pool pulih sesudah timeout.
 */
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ENABLED = process.env.MP_MYSQL_ITEST === "1";
const SKIP = ENABLED ? false : "MySQL integration opt-in: jalankan dengan MP_MYSQL_ITEST=1 (schema sementara di MySQL lokal)";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCHEMA = `mp_itest_${Date.now()}`;
const KEY = "i".repeat(48);
const H = { "x-master-price-key": KEY };

// Struktur production databaseallitem (db1), 18 Des 2026 — hanya DDL, tanpa data.
const DDL = `CREATE TABLE databaseallitem (
  no int NOT NULL AUTO_INCREMENT,
  product text CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci,
  price1 text COLLATE utf8mb4_general_ci,
  harga_marketplace bigint DEFAULT NULL, harga_offline bigint DEFAULT NULL, harga_original bigint DEFAULT NULL, harga_bottom bigint DEFAULT NULL,
  kategori varchar(60) COLLATE utf8mb4_general_ci DEFAULT NULL, kategori_sub varchar(60) COLLATE utf8mb4_general_ci DEFAULT NULL,
  sku text CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci, sku_lama text COLLATE utf8mb4_general_ci,
  code1 text CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci, code2 text CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci,
  price2 text CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci,
  stockprodukcode text COLLATE utf8mb4_general_ci NOT NULL, stockproduk_ref text COLLATE utf8mb4_general_ci NOT NULL,
  stockproduk_refbuy text COLLATE utf8mb4_general_ci NOT NULL, nofabric_size text COLLATE utf8mb4_general_ci NOT NULL,
  fabric_size text COLLATE utf8mb4_general_ci NOT NULL, image text COLLATE utf8mb4_general_ci NOT NULL,
  price_fabric text COLLATE utf8mb4_general_ci NOT NULL, price_leather text COLLATE utf8mb4_general_ci NOT NULL,
  investor text COLLATE utf8mb4_general_ci NOT NULL, investor_mj text COLLATE utf8mb4_general_ci NOT NULL,
  harga_platform longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  tags json DEFAULT NULL,
  hidden enum('false','true','') COLLATE utf8mb4_general_ci NOT NULL,
  panjang_packing int NOT NULL, lebar_packing int NOT NULL, tinggi_packing int NOT NULL,
  PRIMARY KEY (no), KEY idx_kategori (kategori),
  CONSTRAINT databaseallitem_chk_1 CHECK (json_valid(harga_platform))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci`;

// kasus nyata production: 159–161 price1 NULL, 685/687/688 price1 "0", 15/16/75/107 hidden dengan harga
const ROWS = [
  [69, "GUISE KYRIOS 3 Seater", "3978000", "false"],
  [70, "GUISE SET", " 7018000 ", "false"],
  [71, "teks", "X", "false"],
  [72, "kosong", "", "false"],
  [73, "desimal", "1500.6", "false"],
  [74, "ribuan", "1.500.000", "false"],
  [107, "RHOMBIO PUFF OTTOMAN", "789500", "true"],
  [108, "hidden kosong", "100000", ""],
  [159, "price1 NULL hidden", null, "true"],
  [160, "price1 NULL", null, "false"],
  [685, "price1 nol", "0", "false"],
  ...Array.from({ length: 100 }, (_, i) => [1000 + i, `massal ${i}`, String(1000000 + i), "false"]),
];

let admin, locker, svc, router, server, base, conn;
const logged = [];

async function get(q = "?ids=69", headers = H) {
  const res = await fetch(`${base}/api/public/master-price${q}`, { headers });
  return { status: res.status, json: await res.json(), headers: res.headers };
}
const checksum = async () => (await admin.query("CHECKSUM TABLE databaseallitem"))[0][0].Checksum;

before(async () => {
  if (!ENABLED) return;
  const dotenv = (await import("dotenv")).default;
  const parsed = dotenv.parse(fs.readFileSync(process.env.MP_ENV_FILE || path.join(ROOT, ".env")));
  process.env.NODE_ENV = "local";
  for (const [k, v] of Object.entries(parsed)) if (k.endsWith("_LOCAL") && process.env[k] === undefined) process.env[k] = v;
  process.env.DB1_NAME_LOCAL = SCHEMA; // hanya db1 yang dipakai endpoint

  const mysql = (await import("mysql2/promise")).default;
  const cfg = { host: process.env.DB_HOST_LOCAL, user: process.env.DB_USER_LOCAL, password: process.env.DB_PASS_LOCAL, charset: "utf8mb4" };
  admin = await mysql.createConnection(cfg);
  await admin.query(`CREATE DATABASE \`${SCHEMA}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`);
  await admin.query(`USE \`${SCHEMA}\``);
  await admin.query(DDL);
  await admin.query(
    `INSERT INTO databaseallitem (no, product, price1, hidden, stockprodukcode, stockproduk_ref, stockproduk_refbuy, nofabric_size,
       fabric_size, image, price_fabric, price_leather, investor, investor_mj, harga_platform, panjang_packing, lebar_packing, tinggi_packing,
       harga_bottom) VALUES ?`,
    [ROWS.map(([no, product, price1, hidden]) => [no, product, price1, hidden, "", "", "", "", "", "", "", "", "rahasia", "", "{}", 0, 0, 0, 123])],
  );
  locker = await mysql.createConnection({ ...cfg, database: SCHEMA });

  // modul aplikasi diimpor SESUDAH env diarahkan (pool dibuat saat import)
  const express = (await import("express")).default;
  conn = await import("../src/config/connection.js");
  svc = await import("../src/services/publicMasterPrice.js");
  const { createPublicMasterPriceRouter } = await import("../src/routers/publicmasterpricecode.js");
  router = createPublicMasterPriceRouter({ env: { NODE_ENV: "local", PUBLIC_MASTER_PRICE_KEY_LOCAL: KEY }, log: (...a) => logged.push(a.join(" ")) });
  const web = express();
  web.set("trust proxy", true);
  web.use("/api/public/master-price", router);
  server = await new Promise((ok) => { const s = web.listen(0, () => ok(s)); });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (!ENABLED) return;
  if (server) await new Promise((ok) => server.close(ok));
  if (locker) { try { await locker.query("UNLOCK TABLES"); } catch (_) { /* sudah */ } await locker.end(); }
  if (admin) {
    await admin.query(`DROP DATABASE IF EXISTS \`${SCHEMA}\``);
    await admin.end();
  }
  for (const p of ["database", "dtbase1_1", "dtbase2", "dtbase4", "dtbaseItproject"]) {
    try { conn?.[p]?.end?.(); } catch (_) { /* pool sudah tertutup */ }
  }
});

test("MySQL: no ditemukan / tidak ditemukan / hidden / price1 tidak sah — hanya no & price1 yang sah", { skip: SKIP }, async () => {
  const before0 = await checksum();
  const r = await get("?ids=69,70,71,72,73,74,107,108,159,160,685,999999");
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("cache-control"), "no-store");
  assert.deepEqual(r.json.items, [{ no: 69, price1: 3978000 }, { no: 70, price1: 7018000 }, { no: 108, price1: 100000 }]);
  assert.ok(!/GUISE|rahasia|hidden|harga_bottom|123/.test(JSON.stringify(r.json)), "kolom lain tidak terkirim");
  assert.deepEqual((await get("?ids=999999")).json.items, [], "tidak ditemukan = daftar kosong, bukan error");
  assert.equal(await checksum(), before0, "endpoint tidak menulis");
});

test("MySQL: 100 ID dalam satu request", { skip: SKIP }, async () => {
  const ids = Array.from({ length: 100 }, (_, i) => 1000 + i);
  const r = await get("?ids=" + ids.join(","));
  assert.equal(r.status, 200);
  assert.equal(r.json.items.length, 100);
  assert.deepEqual(r.json.items[99], { no: 1099, price1: 1000099 });
  assert.equal((await get("?ids=" + [...ids, 1100].join(","))).status, 400, "101 ID ditolak");
});

test("MySQL: input tidak sah & upaya injeksi ditolak sebelum query; tabel utuh", { skip: SKIP }, async () => {
  const before0 = await checksum();
  for (const q of ["?ids=1%20OR%201=1", "?ids=1);DROP%20TABLE%20databaseallitem;--", "?ids=69&table=dataslogin", "?ids=-1", "?ids=69&ids=70"]) {
    assert.equal((await get(q)).status, 400, q);
  }
  assert.equal(await checksum(), before0);
  assert.equal((await get("?ids=69")).status, 200);
});

test("MySQL: tanpa kunci / kunci salah → 401 tanpa harga", { skip: SKIP }, async () => {
  for (const h of [{}, { "x-master-price-key": "salah" }]) {
    const r = await get("?ids=69", h);
    assert.equal(r.status, 401);
    assert.ok(!("items" in r.json));
  }
});

test("MySQL: perubahan price1 langsung terbaca (tanpa cache di server); hidden diubah → tidak dikirim lagi", { skip: SKIP }, async () => {
  assert.equal((await get("?ids=69")).json.items[0].price1, 3978000);
  await admin.query("UPDATE databaseallitem SET price1 = '4078000' WHERE no = 69"); // hanya schema uji sementara
  assert.deepEqual((await get("?ids=69")).json.items, [{ no: 69, price1: 4078000 }]);
  await admin.query("UPDATE databaseallitem SET hidden = 'true' WHERE no = 69");
  assert.deepEqual((await get("?ids=69")).json.items, []);
  await admin.query("UPDATE databaseallitem SET price1 = '3978000', hidden = 'false' WHERE no = 69");
});

test("MySQL: batas waktu — tabel dikunci (LOCK TABLES WRITE) → 500 sebelum 4 detik; pool pulih sesudahnya", { skip: SKIP }, async () => {
  await locker.query("LOCK TABLES databaseallitem WRITE");
  logged.length = 0;
  const t0 = Date.now();
  let r;
  try { r = await get("?ids=69"); } finally { await locker.query("UNLOCK TABLES"); }
  const ms = Date.now() - t0;
  assert.equal(r.status, 500);
  assert.deepEqual(r.json, { ok: false, error: "server" });
  assert.ok(ms >= svc.QUERY_TIMEOUT_MS - 200 && ms < 4000, `durasi ${ms} ms`);
  assert.equal(logged.length, 1);
  assert.match(logged[0], /^\[public-master-price\] (PROTOCOL_SEQUENCE_TIMEOUT|MASTER_PRICE_TIMEOUT)$/);
  for (let i = 0; i < 3; i++) assert.equal((await get("?ids=69")).status, 200, "pool pulih");
});

test("MySQL: database mengembalikan error (tabel tidak ada) → 500 tanpa detail; pulih setelah tabel kembali", { skip: SKIP }, async () => {
  await admin.query("RENAME TABLE databaseallitem TO databaseallitem_x");
  logged.length = 0;
  let r;
  try { r = await get("?ids=69"); } finally { await admin.query("RENAME TABLE databaseallitem_x TO databaseallitem"); }
  assert.equal(r.status, 500);
  assert.deepEqual(r.json, { ok: false, error: "server" });
  assert.deepEqual(logged, ["[public-master-price] ER_NO_SUCH_TABLE"]);
  assert.equal((await get("?ids=69")).status, 200);
});

test("MySQL: database tidak tersedia (host tidak dikenal / tidak terjangkau) → 500 sebelum 4 detik", { skip: SKIP }, async () => {
  const q = svc.masterPriceDeps.query;
  for (const host of ["db-tidak-ada.invalid", "10.255.255.1"]) {
    process.env.DB_HOST_LOCAL = host;
    const alt = await import(`../src/config/connection.js?host=${encodeURIComponent(host)}`); // pool baru, alamat database salah
    const pending = [];
    svc.masterPriceDeps.query = (sql, params) => { const p = alt.queryPromise(1, { sql, timeout: svc.QUERY_TIMEOUT_MS }, params); pending.push(p); return p; };
    logged.length = 0;
    const t0 = Date.now();
    try {
      const r = await get("?ids=69");
      assert.equal(r.status, 500, host);
      assert.deepEqual(r.json, { ok: false, error: "server" });
      assert.ok(Date.now() - t0 < 4000, `${host}: ${Date.now() - t0} ms`);
      assert.equal(logged.length, 1);
      assert.ok(!logged[0].includes(host), "log tanpa alamat database");
    } finally {
      svc.masterPriceDeps.query = q;
      // Seperti di production (pool tidak pernah ditutup): percobaan koneksi yang tertinggal berakhir sendiri lewat callback
      // query (connectTimeout mysql2 10 detik) — tidak menjadi uncaughtException. Pool uji baru ditutup sesudahnya.
      const late = await Promise.allSettled(pending);
      assert.ok(late.every((x) => x.status === "rejected"), "query ke host salah berakhir sebagai penolakan biasa");
      for (const p of ["database", "dtbase1_1", "dtbase2", "dtbase4", "dtbaseItproject"]) { try { alt[p].end(); } catch (_) { /* */ } }
    }
  }
  assert.equal((await get("?ids=69")).status, 200, "pool asli tidak terpengaruh");
});
