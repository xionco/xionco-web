/* XIONCO — tiruan lokal worker/funnel.js (alur iklan → pesanan, Ledger Confirmed 1)
   Kontrak sama dengan situs live: POST /api/t, POST /api/order, GET /api/ref/W-XXXXXX.
   Disimpan di data/private/funnel.json (TIDAK ikut online). Conversions API tidak dikirim dari lokal.
   Tahap B (16-12-2026), sama dengan worker: status selalu 'pending', ID yang sudah ada → 409 tanpa mengubah data lama,
   data = { v: 2, client, server: { status, at, shadow } } (shadow = shared/order-shadow.js, tidak authoritative).
   Tahap C (17-12-2026), sama dengan worker: payload ver 'c1' diverifikasi dulu (shared/order-verify.js) → 400 payload /
   409 price_changed / 200 { ok, id, ref, verify, value, eid }; 409 duplikat membawa mine. data = { v: 3, client, server: { …, verify } }.
   Tahap D (17-12-2026), sama dengan worker: harga dari data/price-index.json (sha256 harus cocok dengan data/products.json) →
   indeks hilang / rusak / basi atau masterPrice nyala = 503 verify_unavailable · jenis item ditentukan server · 409 item_unavailable ·
   data = { v: 4, client, server: { status, at, eid, path: 'c1', snapshot } } · browser lama: server.path 'legacy', verified false.
   Phase 4 (18-12-2026), sama dengan worker: masterPrice nyala → harga master dihitung server (tools/master-price-local.js =
   modul worker yang sama + cache bersama /api/master-price); price1 tidak tersedia → 503 verify_unavailable 'master_unavailable'. */
const fs = require('fs');
const path = require('path');
const FILE = process.env.XIONCO_FUNNEL_FILE || path.join(__dirname, '..', 'data', 'private', 'funnel.json');   // test: file sementara
const XOC = require('../shared/order-calc.js');
const XCR = require('../shared/checkout-rules.js');
const XCR10 = require('../shared/checkout-rules-v10.js');
const RULES = { c1: XCR, c2: XCR10 };   // sama dengan worker/funnel.js
const XOS = require('../shared/order-shadow.js');
const XOV = require('../shared/order-verify.js');
const XPI = require('../shared/price-index.js');
const masterLocal = require('./master-price-local');
const crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
// Tahap D — indeks harga + versi katalog (dibaca ulang tiap pesanan → perubahan langsung terlihat). Test: XIONCO_PRICE_INDEX = file lain.
// fitur situs (data/features.json). Test: XIONCO_FEATURES_FILE = file lain (masterPrice nyala tanpa menyentuh data/).
function featuresOf() {
  try { return JSON.parse(fs.readFileSync(process.env.XIONCO_FEATURES_FILE || path.join(ROOT, 'data', 'features.json'), 'utf8')).features || null; } catch (e) { return null; }
}
function priceIndexOf() {
  const fail = (reason) => { throw Object.assign(new Error(reason), { reason }); };
  let text, buf;
  try { buf = fs.readFileSync(path.join(ROOT, 'data', 'products.json')); } catch (e) { fail('catalog_unavailable'); }
  try { text = fs.readFileSync(process.env.XIONCO_PRICE_INDEX || path.join(ROOT, 'data', 'price-index.json'), 'utf8'); } catch (e) { fail('index_missing'); }
  let ix; try { ix = JSON.parse(text); } catch (e) { fail('index_corrupt'); }
  if (XPI.check(ix).length) fail('index_corrupt');
  const sha256 = crypto.createHash('sha256').update(XPI.canon(buf)).digest('hex');
  if (ix.src.sha256 !== sha256) fail('index_stale');
  return { index: XPI.open(ix), sha256, features: featuresOf() };
}
async function orderC1(res, send, b, o) {
  const bad = XOV.validate(o);
  if (bad.length) return send(res, 400, { ok: false, error: 'payload', id: o.id, detail: bad.slice(0, 20) });
  let c; try { c = priceIndexOf(); } catch (e) { return send(res, 503, { ok: false, error: 'verify_unavailable', id: o.id, reason: e.reason || 'error' }); }
  let index = c.index, master = null;
  if (c.features && c.features.masterPrice) {   // Phase 4: sama dengan worker/funnel.js
    const need = c.index.ids(XOV.pidsOf(o, c.index));   // sama dengan worker: item terkunci/statis tidak butuh price1
    if (need.length) {
      const mp = await masterLocal.pricesFor('http://localhost', c.index.allIds, need);
      if (!mp.ok) return send(res, 503, { ok: false, error: 'verify_unavailable', id: o.id, reason: 'master_unavailable' });
      index = c.index.master(mp.prices); master = { at: mp.at, prices: mp.prices };
    }
  }
  const v = XOV.check(o, { index, rules: RULES[o.ver] });
  if (v.bad.length) return send(res, 400, { ok: false, error: 'payload', id: o.id, detail: v.bad.slice(0, 20) });
  if (v.unavailable.length) return send(res, 409, { ok: false, error: 'item_unavailable', id: o.id, items: v.unavailable.slice(0, 50) });
  if (!v.ok) return send(res, 409, { ok: false, error: 'price_changed', id: o.id, next: v.next, changes: v.changes,
    items: v.items.map((x) => ({ i: x.i, status: x.status, reason: x.reason || null, unit: x.unit, expect: x.expect })) });
  const db = load(), old = db.orders.find((x) => x.id === o.id);
  if (old) {
    const d = old.data || {}, mine = !!((d.v === 3 || d.v === 4) && old.vid === b.vid && old.ref === b.ref && JSON.stringify(d.client.items) === JSON.stringify(o.items));
    const r = { ok: false, error: 'duplikat', id: o.id, mine };
    if (mine && d.v === 4) { const sn = d.server.snapshot; Object.assign(r, { ref: old.ref, verify: sn.verified ? 'verified' : 'partial', value: sn.verified ? sn.total : null, eid: d.server.eid || '' }); }
    else if (mine) Object.assign(r, { ref: old.ref, verify: d.server.verify.status, value: d.server.verify.calc ? d.server.verify.calc.total : null, eid: d.server.eid || '' });
    return send(res, 409, r);
  }
  const at = new Date().toISOString(), src = o.src && typeof o.src === 'object' ? o.src : {}, eid = /^[A-Za-z0-9_.-]{1,64}$/.test(b.eid || '') ? b.eid : '';
  const snap = XOV.snapshot(o, v, { at, index, rules: RULES[o.ver], master }), value = snap.verified ? snap.total : null;
  db.orders.push({ id: o.id, at, vid: b.vid, ref: b.ref, total: snap.total, status: 'pending', first: src.first || null, last: src.last || null,
    data: { v: 4, client: o, server: { status: 'pending', at, eid, path: o.ver, snapshot: snap } } });
  save(db);
  send(res, 200, { ok: true, id: o.id, ref: b.ref, verify: snap.verified ? 'verified' : 'partial', value, eid });
}
// shadow memakai file katalog lokal yang sama dengan yang dibaca browser
function shadowOf(o) {
  try {
    const doc = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'products.json'), 'utf8'));
    const sh = XOS.shadow(o, { catalog: XOC.prepare(doc), rules: XCR, features: featuresOf() }); sh.catalog = catalogVer().sha256 || doc.updated || null; return sh;
  } catch (e) { return { v: XOS.VERSION, status: 'error', error: String(e && e.message || e).slice(0, 200) }; }
}
// versi katalog untuk jalur legacy (tidak pernah menolak browser lama)
function catalogVer() { try { return { sha256: priceIndexOf().sha256 }; } catch (e) { return { sha256: null, error: e.reason || 'error' }; } }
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
  if (p === '/api/order' && req.method === 'POST') return read(req, 80000, (err, b) => {
    if (err) return send(res, err, { ok: false, error: 'isi' });
    const o = b.order && typeof b.order === 'object' && !Array.isArray(b.order) ? b.order : {};
    if (!REF.test(b.ref || '') || !VID.test(b.vid || '') || !/^XC-[A-Z0-9]{4,16}$/.test(o.id || '')) return send(res, 400, { ok: false, error: 'isi' });
    if (o.ver !== undefined) return orderC1(res, send, b, o).catch(() => send(res, 500, { ok: false, error: 'server' }));   // browser baru (Tahap C)
    const db = load();
    if (db.orders.some((x) => x.id === o.id)) return send(res, 409, { ok: false, error: 'duplikat', id: o.id });
    const at = new Date().toISOString(), src = o.src && typeof o.src === 'object' ? o.src : {};
    db.orders.push({ id: o.id, at, vid: b.vid, ref: b.ref, total: Math.round(+o.total || 0), status: 'pending', first: src.first || null, last: src.last || null,
      data: { v: 2, client: o, server: { status: 'pending', at, path: 'legacy', verified: false, catalog: catalogVer(), shadow: shadowOf(o) } } }); save(db);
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
