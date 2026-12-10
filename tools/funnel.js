/* XIONCO — tiruan lokal worker/funnel.js (alur iklan → pesanan, Ledger Confirmed 1)
   Kontrak sama dengan situs live: POST /api/t, POST /api/order, GET /api/ref/W-XXXXXX.
   Disimpan di data/private/funnel.json (TIDAK ikut online). Conversions API tidak dikirim dari lokal. */
const fs = require('fs');
const path = require('path');
const FILE = path.join(__dirname, '..', 'data', 'private', 'funnel.json');
const EVENTS = ['PageView', 'ViewContent', 'AddToWishlist', 'AddToCart', 'InitiateCheckout', 'Lead', 'Contact', 'CompleteRegistration', 'Purchase', 'Compare'];
const REF = /^W-[A-Z0-9]{6}$/, VID = /^V[A-Z0-9]{8,24}$/;

const load = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { return { events: [], orders: [] }; } };
const save = (db) => {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  db.events = db.events.slice(-20000);
  fs.writeFileSync(FILE + '.tmp', JSON.stringify(db, null, 1), 'utf8'); fs.renameSync(FILE + '.tmp', FILE);
};
function read(req, max, cb) {
  let body = '', size = 0, dead = false;
  req.on('data', (c) => { size += c.length; if (size > max) { dead = true; req.destroy(); } else body += c; });
  req.on('end', () => { if (dead) return cb(413); let b; try { b = JSON.parse(body); } catch (e) { return cb(400); } cb(0, b); });
}

function handle(req, res, p, send, isLocalHost) {
  if (p === '/api/t' && req.method === 'POST') return read(req, 6000, (err, b) => {
    if (err) return send(res, err, { ok: false, error: 'isi' });
    if (!REF.test(b.ref || '') || !VID.test(b.vid || '') || EVENTS.indexOf(b.ev) < 0) return send(res, 400, { ok: false, error: 'isi' });
    const db = load(); db.events.push({ at: new Date().toISOString(), vid: b.vid, ref: b.ref, ev: b.ev, eid: b.eid || '', url: String(b.url || '').slice(0, 300), first: b.first || null, last: b.last || null, data: b.d || null }); save(db);
    send(res, 200, { ok: true, capi: 'lokal: tidak dikirim' });
  });
  if (p === '/api/order' && req.method === 'POST') return read(req, 40000, (err, b) => {
    if (err) return send(res, err, { ok: false, error: 'isi' });
    const o = b.order || {};
    if (!REF.test(b.ref || '') || !VID.test(b.vid || '') || !/^XC-[A-Z0-9]{4,16}$/.test(o.id || '')) return send(res, 400, { ok: false, error: 'isi' });
    const db = load(); db.orders = db.orders.filter((x) => x.id !== o.id);
    db.orders.push({ id: o.id, at: new Date().toISOString(), vid: b.vid, ref: b.ref, total: Math.round(+o.total || 0), status: o.status || 'pending', first: (o.src || {}).first || null, last: (o.src || {}).last || null, data: o }); save(db);
    send(res, 200, { ok: true, id: o.id, ref: b.ref });
  });
  const m = p.match(/^\/api\/ref\/(W-[A-Z0-9]{6})$/);
  if (m && req.method === 'GET') {
    if (!isLocalHost(req)) return send(res, 403, { ok: false, error: 'kunci admin' });
    const db = load();
    return send(res, 200, { ok: true, ref: m[1], events: db.events.filter((e) => e.ref === m[1]).reverse().slice(0, 200), orders: db.orders.filter((o) => o.ref === m[1]).reverse().map((o) => ({ id: o.id, at: o.at, total: o.total, status: o.status, first: o.first, last: o.last })) });
  }
  send(res, 404, { ok: false, error: 'tidak dikenal' });
}
module.exports = { handle };
