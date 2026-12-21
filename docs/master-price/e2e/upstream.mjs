// E2E: webserver tiruan = router & service ASLI dari patch (salinan webserver yang sudah dipasangi patch, scratch ws-apply),
// database diganti Map dari snapshot read-only 17 Des. Port 5390 = endpoint publik; port 5391 = kontrol uji (ubah price1, mati, hidden).
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import http from 'node:http';
const [WS, SNAPF, KEYF] = process.argv.slice(2);
const u = (p) => pathToFileURL(p).href;
const express = (await import(u(WS + '/node_modules/express/index.js'))).default;
const svc = await import(u(WS + '/src/services/publicMasterPrice.js'));
const { createPublicMasterPriceRouter } = await import(u(WS + '/src/routers/publicmasterpricecode.js'));
const SNAP = JSON.parse(fs.readFileSync(SNAPF, 'utf8')), KEY = fs.readFileSync(KEYF, 'utf8').trim();
const DB = new Map();
const reset = () => { DB.clear(); Object.entries(SNAP.price1).forEach(([no, p1]) => DB.set(+no, { no: +no, price1: String(p1), hidden: SNAP.hidden.includes(+no) ? 'true' : 'false' })); };
reset();
let down = false, delay = 0; const log = [];
svc.masterPriceDeps.query = async (sql, ids) => {
  log.push({ t: Date.now(), n: ids.length });
  if (delay) await new Promise((r) => setTimeout(r, delay));
  if (down) throw Object.assign(new Error('x'), { code: 'ECONNREFUSED' });
  return ids.map((i) => DB.get(i)).filter((r) => r && r.hidden !== 'true').map((r) => ({ ...r }));
};
const app = express(); app.set('trust proxy', true);
app.use('/api/public/master-price', createPublicMasterPriceRouter({ env: { NODE_ENV: 'production', PUBLIC_MASTER_PRICE_KEY_PRODUCTION: KEY }, log: (...a) => console.log('[webserver]', ...a) }));
app.listen(5390, '127.0.0.1', () => console.log('webserver tiruan :5390'));
let redirHits = 0, followed = 0;
http.createServer((req, res) => {
  if (req.url.startsWith('/redir')) { redirHits++; res.writeHead(302, { location: 'http://127.0.0.1:5391/target' }); return res.end(); }
  if (req.url.startsWith('/target')) { followed++; res.writeHead(200); return res.end('{"ok":true,"items":[]}'); }
  const q = new URL(req.url, 'http://x').searchParams;
  if (q.has('reset')) { reset(); down = false; delay = 0; log.length = 0; }
  if (q.has('down')) down = q.get('down') === '1';
  if (q.has('delay')) delay = +q.get('delay');
  if (q.has('set')) q.get('set').split(',').forEach((kv) => { const [no, p] = kv.split(':'); DB.get(+no).price1 = String(p); });
  if (q.has('hide')) DB.get(+q.get('hide')).hidden = 'true';
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ redirHits, followed, down, delay, queries: log.length, ids: log.reduce((s, x) => s + x.n, 0), price: q.has('get') ? Object.fromEntries(q.get('get').split(',').map((n) => [n, DB.get(+n)?.price1])) : undefined }));
}).listen(5391, '127.0.0.1', () => console.log('kontrol :5391'));
