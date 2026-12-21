// Integrasi lintas repo: webserver (patch terpasang) → worker/master-price.js → shared/master-price.js → katalog nyata.
// Database diganti tiruan dari snapshot read-only docs/master-price/data/master-price1-2026-12-17.json (tanpa MySQL).
// Pakai (di salinan webserver yang SUDAH dipasangi patch docs/master-price/webserver/, punya node_modules):
//   node docs/master-price/webserver/integration/sync-int.mjs <folder-webserver> <folder-xionco-web>
// Memeriksa: harga awal tidak berubah, item hidden tidak dikirim, perubahan price1 sampai ke katalog (base, add-on,
// turunan, listing) dalam ≤ 20 menit, harga terkunci & was tetap, dan semua kegagalan → harga statis.
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const [WS, WEB] = process.argv.slice(2);
if (!WS || !WEB) { console.error('pakai: node sync-int.mjs <folder-webserver> <folder-xionco-web>'); process.exit(2); }
const u = (p) => pathToFileURL(p).href;
const require = createRequire(import.meta.url);
const express = (await import(u(WS + '/node_modules/express/index.js'))).default;
const svc = await import(u(WS + '/src/services/publicMasterPrice.js'));
const { createPublicMasterPriceRouter } = await import(u(WS + '/src/routers/publicmasterpricecode.js'));
const { masterPrice } = await import(u(WEB + '/worker/master-price.js'));
const XPC = require(WEB + '/shared/price-calc.js'), XMP = require(WEB + '/shared/master-price.js');

// "database": snapshot read-only 17 Des (no, price1, hidden)
const SNAP = JSON.parse(fs.readFileSync(WEB + '/docs/master-price/data/master-price1-2026-12-17.json', 'utf8'));
const DB = new Map();
Object.entries(SNAP.price1).forEach(([no, p1]) => DB.set(+no, { no: +no, price1: String(p1), hidden: SNAP.hidden.includes(+no) ? 'true' : 'false' }));
let dbDown = false, queries = 0;
svc.masterPriceDeps.query = async (sql, ids) => { queries++; if (dbDown) throw Object.assign(new Error('x'), { code: 'ECONNREFUSED' }); return ids.map((i) => DB.get(i)).filter((r) => r && r.hidden !== 'true').map((r) => ({ ...r })); };

const KEY = 'z'.repeat(48);
const app = express(); app.set('trust proxy', true);
app.use('/api/public/master-price', createPublicMasterPriceRouter({ env: { NODE_ENV: 'production', PUBLIC_MASTER_PRICE_KEY_PRODUCTION: KEY }, log: () => {} }));
const srv = app.listen(0); await new Promise((r) => srv.once('listening', r));
const UP = `http://127.0.0.1:${srv.address().port}/api/public/master-price`;

// edge cache tiruan dengan jam (detik)
const clock = { t: 0 };
const edge = new Map();
const cache = { match: async (q) => { const e = edge.get(q.url); if (!e || clock.t - e.at >= e.ttl) return undefined; return e.res.clone(); },
  put: async (q, r) => { edge.set(q.url, { res: r.clone(), at: clock.t, ttl: +/max-age=(\d+)/.exec(r.headers.get('cache-control'))[1] }); } };
let workerEnv = { MASTER_PRICE_URL: UP, MASTER_PRICE_KEY: KEY };
const fetchViaWorker = async (path) => { const url = new URL(path, 'https://xionco.example'); return masterPrice(new Request(url), workerEnv, null, url, { cache }); };
const store = new Map(), storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };

const fresh = () => JSON.parse(fs.readFileSync(WEB + '/data/products.json', 'utf8')).items.filter((p) => p.status === 'aktif');
const nodes = (p) => [p, ...(p.variants || []).flatMap((v) => [v, ...(v.subs || [])])];
async function pageLoad() {   // satu kunjungan halaman: db.js → XMP.load → XMP.apply
  const list = fresh(), ids = XMP.collectIds(list);
  const r = await XMP.load({ ids, endpoint: '/api/master-price', fetch: fetchViaWorker, storage, now: () => clock.t * 1000, timeout: 5000 });
  const before = fresh(); const st = r.ok ? XMP.apply(list, r.prices) : null;
  const changed = [];
  list.forEach((p, i) => nodes(p).forEach((n, j) => { const o = nodes(before[i])[j]; if (n.price !== o.price || n.was !== o.was) changed.push({ p: p.id, n: n.label || n.key || '', from: o.price, to: n.price, wasSame: n.was === o.was }); }));
  return { r, st, changed, ids, list };
}
const out = [];
const log = (k, v) => { out.push(k + ': ' + v); console.log(k + ':', v); };

// 1) awal: semua harga sama
let a = await pageLoad();
assert.equal(a.r.ok, true); assert.equal(a.r.source, 'network');
log('1 awal', `${a.ids.length} ID diminta, ${Object.keys(a.r.prices).length} harga diterima, berubah ${a.changed.length}, kept ${a.st.kept.length}, errors ${a.st.errors.length}`);
assert.equal(a.changed.length, 0);
assert.ok(!(107 in a.r.prices), 'hidden #107 tidak dikirim');
log('  #107 hidden', 'tidak ada di respons → 3 simpul RHOMBIO tetap harga statis');

// 2) admin ubah price1: #90 NORA (base), id dasar KYRIOS (addon+derived), #737? (pilih dari katalog), simpul terkunci
const cat = fresh();
const pick = (rule) => { for (const p of cat) { const ns = nodes(p); for (let j = 0; j < ns.length; j++) if (XPC.ruleOf(p, ns[j]) === rule && ns[j].higprodukID) return { p, n: ns[j], j }; } };
const ad = pick('addon');
const lockedNode = (() => { for (const p of cat) { const ns = nodes(p); for (let j = 0; j < ns.length; j++) if (ns[j].priceLock && ns[j].higprodukID) return { p, n: ns[j], j }; } })();
const bump = { 90: 50000, [ad.n.higprodukID]: 100000, [lockedNode.n.higprodukID]: 77000 };
Object.entries(bump).forEach(([id, d]) => { const r = DB.get(+id); r.price1 = String(+r.price1 + d); });
log('2 ubah price1', JSON.stringify(bump) + ` (addon: ${ad.p.id} › ${ad.n.label}; terkunci: ${lockedNode.p.id} › ${lockedNode.n.label})`);

clock.t = 300; a = await pageLoad();
log('  t=5 mnt', `sumber ${a.r.source}, berubah ${a.changed.length} (cache perangkat masih segar)`);
assert.equal(a.r.source, 'cache'); assert.equal(a.changed.length, 0);

clock.t = 599; store.clear(); a = await pageLoad();   // pengunjung baru, edge masih HIT
log('  t=9m59 pengunjung baru', `berubah ${a.changed.length} (edge cache worker masih menyimpan harga lama)`);
assert.equal(a.changed.length, 0);

clock.t = 601; a = await pageLoad();   // pengunjung lama: cache perangkat (diisi t=599) masih segar
log('  t=10m01 pengunjung t=9m59', `sumber ${a.r.source}, berubah ${a.changed.length}`);
clock.t = 1199; a = await pageLoad();
log('  t=19m59 pengunjung t=9m59', `sumber ${a.r.source}, berubah ${a.changed.length}`);
clock.t = 1200; a = await pageLoad();
log('  t=20m00 pengunjung t=9m59', `sumber ${a.r.source}, berubah ${a.changed.length} → batas propagasi terburuk 20 menit`);
assert.equal(a.r.source, 'network'); assert.ok(a.changed.length > 0);

// periksa harga baru sesuai aturan
const L = a.list, byId = (id) => L.find((p) => p.id === id);
assert.equal(byId('nora').price, +DB.get(90).price1, 'NORA = price1 baru');
const adN = nodes(byId(ad.p.id))[ad.j];
assert.equal(adN.price, +DB.get(ad.n.higprodukID).price1 + ad.n.priceAdd.reduce((s, c) => s + c.add, 0), 'addon = price1 + priceAdd');
const lk = nodes(byId(lockedNode.p.id))[lockedNode.j];
assert.equal(lk.price, lockedNode.n.price, 'terkunci tetap');
const der = a.changed.filter((c) => !nodes(byId(c.p)).find((n) => (n.label || n.key || '') === c.n)?.higprodukID);
assert.ok(a.changed.every((c) => c.wasSame), 'was tidak berubah');
assert.ok(a.changed.every((c) => c.to > 0));
log('  hasil', `${a.changed.length} simpul berubah (base/addon/turunan/listing), terkunci tetap, was tetap; contoh: ` + a.changed.slice(0, 4).map((c) => `${c.p}›${c.n} ${c.from}→${c.to}`).join('; '));
// setiap perubahan = selisih yang disengaja
const deltas = new Set(a.changed.map((c) => c.to - c.from));
log('  selisih unik', [...deltas].join(', '));
assert.ok([...deltas].every((d) => Object.values(bump).includes(d)), 'hanya selisih dari perubahan price1');

// 3) kegagalan → harga statis, tidak pernah 0
for (const [name, setup] of [
  ['kunci worker salah (401 webserver)', () => { workerEnv = { MASTER_PRICE_URL: UP, MASTER_PRICE_KEY: 'y'.repeat(48) }; }],
  ['database webserver mati (500)', () => { workerEnv = { MASTER_PRICE_URL: UP, MASTER_PRICE_KEY: KEY }; dbDown = true; }],
  ['webserver tidak terjangkau', () => { dbDown = false; workerEnv = { MASTER_PRICE_URL: 'http://127.0.0.1:9/api/public/master-price', MASTER_PRICE_KEY: KEY }; }],
  ['MASTER_PRICE_URL kosong (503)', () => { workerEnv = {}; }],
]) {
  setup(); edge.clear(); store.clear(); clock.t += 10;
  const b = await pageLoad();
  log('3 ' + name, `ok=${b.r.ok}, berubah ${b.changed.length} (harga statis products.json)`);
  assert.equal(b.r.ok, false); assert.equal(b.changed.length, 0);
}
srv.close();
log('kueri DB', queries);
console.log('INTEGRASI LULUS');
