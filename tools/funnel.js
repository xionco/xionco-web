/* XIONCO — tiruan lokal worker/funnel.js (alur iklan → pesanan, Ledger Confirmed 1)
   Kontrak sama dengan situs live: POST /api/t, POST /api/order, GET /api/ref/W-XXXXXX.
   Disimpan di data/private/funnel.json (TIDAK ikut online). Conversions API tidak dikirim dari lokal.
   Tahap B (16-12-2026), sama dengan worker: status selalu 'pending', ID yang sudah ada → 409 tanpa mengubah data lama,
   data = { v: 2, client, server: { status, at, shadow } } (shadow = shared/order-shadow.js, tidak authoritative).
   Tahap C (17-12-2026), sama dengan worker: payload ver 'c1' diverifikasi dulu (shared/order-verify.js) → 400 payload /
   409 price_changed / 200 { ok, id, ref, verify, value, eid }; 409 duplikat membawa mine. data = { v: 3, client, server: { …, verify } }. */
const fs = require('fs');
const path = require('path');
const FILE = process.env.XIONCO_FUNNEL_FILE || path.join(__dirname, '..', 'data', 'private', 'funnel.json');   // test: file sementara
const XOC = require('../shared/order-calc.js');
const XCR = require('../shared/checkout-rules.js');
const XOS = require('../shared/order-shadow.js');
const XOV = require('../shared/order-verify.js');
const ROOT = path.join(__dirname, '..');
// katalog lokal yang sama dengan yang dibaca browser (dibaca ulang tiap pesanan → perubahan katalog langsung terlihat)
function catalogOf() {
  const doc = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'products.json'), 'utf8'));
  let feat = null; try { feat = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'features.json'), 'utf8')).features || null; } catch (e) {}
  return { catalog: XOC.prepare(doc), features: feat, updated: doc.updated || null };
}
// Tahap C — payload ver 'c1'
function orderC1(res, send, b, o) {
  const bad = XOV.validate(o);
  if (bad.length) return send(res, 400, { ok: false, error: 'payload', id: o.id, detail: bad.slice(0, 20) });
  let c = null; try { c = catalogOf(); } catch (e) { c = null; }
  const v = XOV.check(o, { catalog: c && c.catalog, rules: XCR, features: c && c.features });
  if (!v.ok) return send(res, 409, { ok: false, error: 'price_changed', id: o.id, next: v.next, changes: v.changes,
    items: v.items.map((x) => ({ i: x.i, status: x.status, reason: x.reason, unit: x.unit, expect: x.expect })) });
  const db = load(), old = db.orders.find((x) => x.id === o.id);
  if (old) {
    const d = old.data || {}, mine = !!(d.v === 3 && old.vid === b.vid && old.ref === b.ref && JSON.stringify(d.client.items) === JSON.stringify(o.items));
    const r = { ok: false, error: 'duplikat', id: o.id, mine };
    if (mine) Object.assign(r, { ref: old.ref, verify: d.server.verify.status, value: d.server.verify.calc ? d.server.verify.calc.total : null, eid: d.server.eid || '' });
    return send(res, 409, r);
  }
  const at = new Date().toISOString(), src = o.src && typeof o.src === 'object' ? o.src : {}, eid = /^[A-Za-z0-9_.-]{1,64}$/.test(b.eid || '') ? b.eid : '';
  const value = v.calc ? v.calc.total : null;
  db.orders.push({ id: o.id, at, vid: b.vid, ref: b.ref, total: v.next.total, status: 'pending', first: src.first || null, last: src.last || null,
    data: { v: 3, client: o, server: { status: 'pending', at, eid, verify: { v: XOV.VER, status: v.status, calc: v.calc, agreed: v.next, items: v.items, unverified: v.unverified, catalog: c ? c.updated : null } } } });
  save(db);
  send(res, 200, { ok: true, id: o.id, ref: b.ref, verify: v.status, value, eid });
}
// shadow memakai file katalog lokal yang sama dengan yang dibaca browser
function shadowOf(o) {
  try {
    const doc = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'products.json'), 'utf8'));
    let feat = null; try { feat = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'features.json'), 'utf8')).features || null; } catch (e) {}
    const sh = XOS.shadow(o, { catalog: XOC.prepare(doc), rules: XCR, features: feat }); sh.catalog = doc.updated || null; return sh;
  } catch (e) { return { v: XOS.VERSION, status: 'error', error: String(e && e.message || e).slice(0, 200) }; }
}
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
    const o = b.order && typeof b.order === 'object' && !Array.isArray(b.order) ? b.order : {};
    if (!REF.test(b.ref || '') || !VID.test(b.vid || '') || !/^XC-[A-Z0-9]{4,16}$/.test(o.id || '')) return send(res, 400, { ok: false, error: 'isi' });
    if (o.ver !== undefined) return orderC1(res, send, b, o);   // browser baru (Tahap C)
    const db = load();
    if (db.orders.some((x) => x.id === o.id)) return send(res, 409, { ok: false, error: 'duplikat', id: o.id });
    const at = new Date().toISOString(), src = o.src && typeof o.src === 'object' ? o.src : {};
    db.orders.push({ id: o.id, at, vid: b.vid, ref: b.ref, total: Math.round(+o.total || 0), status: 'pending', first: src.first || null, last: src.last || null,
      data: { v: 2, client: o, server: { status: 'pending', at, shadow: shadowOf(o) } } }); save(db);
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
