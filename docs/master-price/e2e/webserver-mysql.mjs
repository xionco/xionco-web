// E2E Phase 6A: endpoint ASLI xionco-webserver (router + service + queryPromise/pool mysql2) di atas MySQL LOKAL sungguhan.
// Bedanya dengan upstream.mjs: tidak ada database tiruan — query benar-benar dijalankan ke schema sementara `mp_e2e_<waktu>`.
//
// Isi tabel: struktur production databaseallitem (SHOW CREATE TABLE, 18 Des 2026) + baris no/price1/hidden dari snapshot
// read-only (pada 18 Des 2026 identik dengan production untuk 210 ID katalog: COUNT 210, SUM(CRC32) sama), ditambah baris
// kasus tepi production (price1 NULL / "0"). Production tidak disentuh.
//
// Pakai (salinan webserver yang SUDAH dipasangi patch, punya node_modules; file .env berisi kredensial *_LOCAL):
//   node docs/master-price/e2e/webserver-mysql.mjs <folder-webserver> <snapshot.json> <file-kunci> <file-.env>
// Port 5390 = GET /api/public/master-price (NODE_ENV local, kunci dari file-kunci).
// Port 5391 = kontrol uji:
//   ?set=90:1100000   UPDATE price1 di schema uji        ?get=90,124   baca price1 di schema uji
//   ?lock=1 / ?lock=0 LOCK TABLES databaseallitem WRITE (query endpoint menggantung → batas waktu)
//   ?down=1 / ?down=0 tutup / buka port 5390 (koneksi ditolak)
//   ?shutdown=1       hapus schema uji, tutup semua, keluar (selalu pakai ini untuk berhenti)
// Kunci dan kredensial tidak pernah dicetak.
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import http from 'node:http';

const [WS, SNAPF, KEYF, ENVF] = process.argv.slice(2);
if (!WS || !SNAPF || !KEYF || !ENVF) { console.error('pakai: node webserver-mysql.mjs <folder-webserver> <snapshot.json> <file-kunci> <file-.env>'); process.exit(2); }
const u = (p) => pathToFileURL(p).href;
const SCHEMA = `mp_e2e_${Date.now()}`;
const SNAP = JSON.parse(fs.readFileSync(SNAPF, 'utf8')), KEY = fs.readFileSync(KEYF, 'utf8').trim();

const dotenv = (await import(u(WS + '/node_modules/dotenv/lib/main.js'))).default;
const parsed = dotenv.parse(fs.readFileSync(ENVF));
process.env.NODE_ENV = 'local';
for (const [k, v] of Object.entries(parsed)) if (k.endsWith('_LOCAL') && process.env[k] === undefined) process.env[k] = v;
process.env.DB1_NAME_LOCAL = SCHEMA;

const mysql = (await import(u(WS + '/node_modules/mysql2/promise.js'))).default;
const cfg = { host: process.env.DB_HOST_LOCAL, user: process.env.DB_USER_LOCAL, password: process.env.DB_PASS_LOCAL, charset: 'utf8mb4' };
const admin = await mysql.createConnection(cfg);
await admin.query(`CREATE DATABASE \`${SCHEMA}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`);
await admin.query(`USE \`${SCHEMA}\``);
await admin.query(`CREATE TABLE databaseallitem (
  no int NOT NULL AUTO_INCREMENT, product text CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci, price1 text COLLATE utf8mb4_general_ci,
  harga_marketplace bigint DEFAULT NULL, harga_offline bigint DEFAULT NULL, harga_original bigint DEFAULT NULL, harga_bottom bigint DEFAULT NULL,
  kategori varchar(60) DEFAULT NULL, kategori_sub varchar(60) DEFAULT NULL, sku text CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci, sku_lama text,
  code1 text CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci, code2 text CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci,
  price2 text CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci, stockprodukcode text NOT NULL, stockproduk_ref text NOT NULL,
  stockproduk_refbuy text NOT NULL, nofabric_size text NOT NULL, fabric_size text NOT NULL, image text NOT NULL, price_fabric text NOT NULL,
  price_leather text NOT NULL, investor text NOT NULL, investor_mj text NOT NULL, harga_platform longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  tags json DEFAULT NULL, hidden enum('false','true','') NOT NULL, panjang_packing int NOT NULL, lebar_packing int NOT NULL, tinggi_packing int NOT NULL,
  PRIMARY KEY (no), KEY idx_kategori (kategori), CONSTRAINT databaseallitem_chk_1 CHECK (json_valid(harga_platform))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci`);
const rows = Object.entries(SNAP.price1).map(([no, p1]) => [+no, String(p1), SNAP.hidden.includes(+no) ? 'true' : 'false']);
// kasus tepi production 18 Des 2026 (tidak dipakai katalog)
for (const [no, p1, h] of [[159, null, 'true'], [160, null, 'true'], [161, null, 'true'], [685, '0', 'false'], [687, '0', 'false'], [688, '0', 'false']]) {
  if (!SNAP.price1[no]) rows.push([no, p1, h]);
}
await admin.query(
  `INSERT INTO databaseallitem (no, price1, hidden, stockprodukcode, stockproduk_ref, stockproduk_refbuy, nofabric_size, fabric_size, image,
     price_fabric, price_leather, investor, investor_mj, harga_platform, panjang_packing, lebar_packing, tinggi_packing) VALUES ?`,
  [rows.map(([no, p1, h]) => [no, p1, h, '', '', '', '', '', '', '', '', '', '', '{}', 0, 0, 0])],
);
const locker = await mysql.createConnection({ ...cfg, database: SCHEMA });

const express = (await import(u(WS + '/node_modules/express/index.js'))).default;
const conn = await import(u(WS + '/src/config/connection.js'));
const { createPublicMasterPriceRouter } = await import(u(WS + '/src/routers/publicmasterpricecode.js'));
const stat = { requests: 0, byStatus: {}, logs: [] };
const app = express();
app.set('trust proxy', true);
app.use((req, res, next) => { stat.requests++; res.on('finish', () => { stat.byStatus[res.statusCode] = (stat.byStatus[res.statusCode] || 0) + 1; }); next(); });
app.use('/api/public/master-price', createPublicMasterPriceRouter({
  env: { NODE_ENV: 'local', PUBLIC_MASTER_PRICE_KEY_LOCAL: KEY },
  log: (...a) => { stat.logs.push(a.join(' ')); console.log('[webserver]', ...a); },
}));
let srv = null;
const up = () => new Promise((ok) => { srv = app.listen(5390, '127.0.0.1', ok); });
const down = () => new Promise((ok) => { if (!srv) return ok(); srv.close(() => ok()); srv.closeAllConnections?.(); srv = null; });
await up();
console.log(`endpoint asli + MySQL lokal (${rows.length} baris) :5390, kontrol :5391`);

http.createServer(async (req, res) => {
  const q = new URL(req.url, 'http://x').searchParams, out = {};
  try {
    if (q.has('set')) for (const kv of q.get('set').split(',')) { const [no, p] = kv.split(':'); await admin.query('UPDATE databaseallitem SET price1 = ? WHERE no = ?', [p, +no]); }
    if (q.get('lock') === '1') await locker.query('LOCK TABLES databaseallitem WRITE');
    if (q.get('lock') === '0') await locker.query('UNLOCK TABLES');
    if (q.get('down') === '1') await down();
    if (q.get('down') === '0' && !srv) await up();
    if (q.has('get')) out.price1 = Object.fromEntries((await admin.query('SELECT no, price1, hidden FROM databaseallitem WHERE FIND_IN_SET(no, ?)', [q.get('get')]))[0].map((r) => [r.no, [r.price1, r.hidden]]));
    if (q.has('shutdown')) {
      await locker.query('UNLOCK TABLES').catch(() => {});
      await down();
      await admin.query(`DROP DATABASE IF EXISTS \`${SCHEMA}\``);
      res.end(JSON.stringify({ ok: true, dropped: SCHEMA }));
      await Promise.allSettled([admin.end(), locker.end()]);
      for (const p of ['database', 'dtbase1_1', 'dtbase2', 'dtbase4', 'dtbaseItproject']) { try { conn[p].end(); } catch { /* */ } }
      setTimeout(() => process.exit(0), 200);
      return;
    }
  } catch (e) { out.error = e.code || 'error'; }
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify({ schema: SCHEMA, endpoint: srv ? 'up' : 'down', ...stat, ...out }));
}).listen(5391, '127.0.0.1');
