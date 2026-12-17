/* XIONCO — Alur iklan → pesanan (Ledger Confirmed 1, 17 Nov 2026)
   Sumber kunjungan (UTM, sentuhan pertama + terakhir, 60 hari), event, dan pesanan situs disimpan di D1 (binding DB).
   Setiap pengunjung punya kode ref W-XXXXXX yang ikut di semua pesan WhatsApp; admin HIG membuka
   /api/ref/<KODE> (Developer Settings › Link & penawaran › Cek kode ref) untuk mengisi referral & id_iklan.

   POST /api/t        { vid, ref, ev, eid, url, first, last, d, fbp, fbc }   → satu event (+ Conversions API bila diisi)
   POST /api/order    { order, vid, ref, eid, fbp, fbc }                     → pesanan situs (+ event Lead)
                      Tahap B (16-12-2026): status SELALU 'pending' dari server (status browser diabaikan), ID yang sudah ada → 409
                      tanpa menyentuh data lama & tanpa event; data = { v: 2, client: <pesanan browser>, server: { status, at, shadow } }.
                      shadow = hitung ulang server (shared/order-shadow.js) setelah pesanan tersimpan — hanya dicatat, TIDAK authoritative:
                      kolom total & nilai Lead tetap angka browser (penegakan harga = Tahap E).
                      Tahap C (17-12-2026): payload ver 'c1' (item.sel + order.expect) diverifikasi SEBELUM disimpan
                      (shared/order-verify.js): tidak lengkap → 400 payload · expect ≠ hitungan server → 409 price_changed (+ rincian
                      terbaru, tidak disimpan) · sama → disimpan, respons { ok, id, ref, verify, value, eid }. ID terpakai → 409 duplikat
                      (mine: true bila kiriman ulang isi yang sama dari pengunjung yang sama). Lead CAPI: event_id dari browser, value =
                      total server bila semua item terverifikasi, tanpa value bila ada item yang belum bisa dihitung server.
                      Payload tanpa ver (browser lama) → jalur Tahap B di atas, tidak berubah.
   GET  /api/ref/KODE (header x-admin-key)                                   → sumber, event & pesanan untuk kode itu

   Kunci (Cloudflare › Workers › xionco-web › Settings › Variables, semua kosong = dummy):
     META_PIXEL_ID     ID dataset/Pixel Meta (sama dengan XV.TRACK.pixelId di v5/js/data.js)
     META_CAPI_TOKEN   token Conversions API (secret, dibuat di Events Manager)
     META_API_VER      versi Graph API, bawaan v21.0
     META_TEST_CODE    kode uji Events Manager (opsional, saat mencoba)
     ADMIN_KEY         kunci admin untuk /api/ref (secret). Kosong = /api/ref ditutup di situs live. */
import XOC from '../shared/order-calc.js';        // kalkulator pesanan (sama dengan browser, Tahap A)
import XCR from '../shared/checkout-rules.js';    // promo, ongkir, pasang
import XOS from '../shared/order-shadow.js';      // shadow calculation (Tahap B)
import XOV from '../shared/order-verify.js';      // verifikasi payload checkout c1 (Tahap C)

export const FUNNEL_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS funnel_event (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    vid TEXT NOT NULL, ref TEXT NOT NULL, ev TEXT NOT NULL, eid TEXT NOT NULL DEFAULT '',
    url TEXT NOT NULL DEFAULT '', first TEXT NOT NULL DEFAULT '', last TEXT NOT NULL DEFAULT '', data TEXT NOT NULL DEFAULT ''
  )`,
  'CREATE INDEX IF NOT EXISTS funnel_event_ref ON funnel_event (ref)',
  `CREATE TABLE IF NOT EXISTS funnel_order (
    id TEXT PRIMARY KEY,
    at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    vid TEXT NOT NULL, ref TEXT NOT NULL, total INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'pending',
    first TEXT NOT NULL DEFAULT '', last TEXT NOT NULL DEFAULT '', data TEXT NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS funnel_order_ref ON funnel_order (ref)'
];
export const EVENTS = ['PageView', 'ViewContent', 'AddToWishlist', 'AddToCart', 'InitiateCheckout', 'Lead', 'Contact', 'CompleteRegistration', 'Purchase', 'Compare'];
const REF = /^W-[A-Z0-9]{6}$/, VID = /^V[A-Z0-9]{8,24}$/, EID = /^[A-Za-z0-9_.-]{0,64}$/;
const str = (v, n) => String(v == null ? '' : v).slice(0, n);
const touch = (t) => {   // hanya kunci yang dikenal, nilai dipotong
  if (!t || typeof t !== 'object') return '';
  const o = {};
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id', 'fbclid', 'gclid', 'ttclid', 'land', 'referrer'].forEach((k) => { if (t[k]) o[k] = str(t[k], 160); });
  if (Number.isFinite(+t.at)) o.at = +t.at;
  return Object.keys(o).length ? JSON.stringify(o) : '';
};

const sha = async (s) => {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
};
const phone62 = (p) => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('0')) d = '62' + d.slice(1); return d; };

/* Conversions API — hanya bila META_PIXEL_ID & META_CAPI_TOKEN diisi. event_id sama dengan Pixel di browser → Meta tidak menghitung dua kali. */
async function capi(env, req, ev) {
  if (!env.META_PIXEL_ID || !env.META_CAPI_TOKEN) return { skipped: 'dummy' };
  const ud = { client_ip_address: req.headers.get('cf-connecting-ip') || undefined, client_user_agent: req.headers.get('user-agent') || undefined };
  if (ev.fbp) ud.fbp = str(ev.fbp, 120);
  if (ev.fbc) ud.fbc = str(ev.fbc, 300);
  if (ev.phone) ud.ph = [await sha(phone62(ev.phone))];
  if (ev.email) ud.em = [await sha(String(ev.email).trim().toLowerCase())];
  if (ev.vid) ud.external_id = [await sha(ev.vid)];
  const body = { data: [{ event_name: ev.name, event_time: Math.floor(Date.now() / 1000), event_id: ev.eid || undefined, action_source: 'website', event_source_url: ev.url || undefined, user_data: ud, custom_data: ev.custom || undefined }] };
  if (env.META_TEST_CODE) body.test_event_code = env.META_TEST_CODE;
  const r = await fetch(`https://graph.facebook.com/${env.META_API_VER || 'v21.0'}/${env.META_PIXEL_ID}/events?access_token=${encodeURIComponent(env.META_CAPI_TOKEN)}`,
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status };
}

/* katalog untuk shadow — file statis yang sama dengan yang dibaca browser (data/products.json, data/features.json), cache 5 menit per isolate */
const CAT_TTL = 5 * 60 * 1000;
let catCache = null;
export const _resetCatalog = () => { catCache = null; };
async function asset(env, origin, path) {
  const r = await env.ASSETS.fetch(new Request(origin + path));
  if (!r.ok) throw new Error(path + ' ' + r.status);
  return r.json();
}
function catalogOf(env, origin) {
  if (catCache && Date.now() - catCache.at < CAT_TTL) return catCache.p;
  const p = Promise.all([asset(env, origin, '/data/products.json'), asset(env, origin, '/data/features.json').catch(() => null)]).then(([doc, feat]) => ({
    catalog: XOC.prepare(doc), updated: doc.updated || null, features: feat && feat.features ? feat.features : feat || null
  }));
  catCache = { at: Date.now(), p };
  p.catch(() => { if (catCache && catCache.p === p) catCache = null; });
  return p;
}
const envelope = (client, server) => JSON.stringify({ v: 2, client, server });
/* hitung ulang setelah pesanan tersimpan; hanya bagian server.shadow yang diperbarui (dan hanya bila masih 'queued') */
export async function shadowOrder(env, origin, o, server) {
  let sh;
  try {
    const c = await catalogOf(env, origin);
    sh = XOS.shadow(o, { catalog: c.catalog, rules: XCR, features: c.features });
    sh.catalog = c.updated;
  } catch (e) { sh = { v: XOS.VERSION, status: 'error', error: str(e && e.message || e, 200) }; }
  await env.DB.prepare("UPDATE funnel_order SET data = ?2 WHERE id = ?1 AND json_extract(data, '$.server.shadow.status') = 'queued'")
    .bind(o.id, envelope(o, Object.assign({}, server, { shadow: sh }))).run();
  return sh;
}

/* Tahap C — payload ver 'c1' */
const leadData = (o, value) => ({ currency: 'IDR', value: value == null ? undefined : value, content_ids: o.items.slice(0, 20).map((i) => str(i && i.id, 60)), content_type: 'product' });
async function duplicate(env, json, b, o) {
  const old = await env.DB.prepare('SELECT vid, ref, data FROM funnel_order WHERE id = ?1').bind(o.id).first();
  let d = null; try { d = old ? JSON.parse(old.data) : null; } catch (e) { d = null; }
  // kiriman ulang dari pengunjung yang sama dengan isi yang sama (respons pertama hilang di jaringan) → browser boleh menganggapnya tersimpan
  const mine = !!(old && d && d.v === 3 && old.vid === b.vid && old.ref === b.ref && JSON.stringify(d.client.items) === JSON.stringify(o.items));
  const res = { ok: false, error: 'duplikat', id: o.id, mine };
  if (mine) Object.assign(res, { ref: old.ref, verify: d.server.verify.status, value: d.server.verify.calc ? d.server.verify.calc.total : null, eid: d.server.eid || '' });
  return json(res, 409);
}
async function orderC1(req, env, url, ctx, json, b, o) {
  const bad = XOV.validate(o);
  if (bad.length) return json({ ok: false, error: 'payload', id: o.id, detail: bad.slice(0, 20) }, 400);
  let c = null;
  try { c = await catalogOf(env, url.origin); } catch (e) { c = null; }   // katalog tak terbaca → semua item 'unverified' (catalog), checkout tetap jalan
  const v = XOV.check(o, { catalog: c && c.catalog, rules: XCR, features: c && c.features });
  if (!v.ok) return json({ ok: false, error: 'price_changed', id: o.id, next: v.next, changes: v.changes,
    items: v.items.map((x) => ({ i: x.i, status: x.status, reason: x.reason, unit: x.unit, expect: x.expect })) }, 409);
  const eid = b.eid && EID.test(b.eid) ? b.eid : '', value = v.calc ? v.calc.total : null, src = o.src && typeof o.src === 'object' ? o.src : {};
  const server = { status: 'pending', at: new Date().toISOString(), eid,
    verify: { v: XOV.VER, status: v.status, calc: v.calc, agreed: v.next, items: v.items, unverified: v.unverified, catalog: c ? c.updated : null } };
  const row = await env.DB.prepare('INSERT INTO funnel_order (id, vid, ref, total, status, first, last, data) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) ON CONFLICT(id) DO NOTHING RETURNING id')
    .bind(o.id, b.vid, b.ref, v.next.total, server.status, touch(src.first), touch(src.last), JSON.stringify({ v: 3, client: o, server })).first();
  if (!row) return duplicate(env, json, b, o);
  const cu = o.customer || {};
  ctx.waitUntil(capi(env, req, { name: 'Lead', eid, url: b.url, fbp: b.fbp, fbc: b.fbc, vid: b.vid, phone: cu.phone, email: cu.email, custom: leadData(o, value) }).catch(() => null));
  return json({ ok: true, id: o.id, ref: b.ref, verify: v.status, value, eid });
}

async function body(req, max) {
  const text = await req.text();
  if (text.length > max) throw Object.assign(new Error('besar'), { code: 413 });
  try { return JSON.parse(text); } catch (e) { throw Object.assign(new Error('json'), { code: 400 }); }
}

export async function funnel(req, env, url, ctx, json, setup) {
  if (!env.DB) return json({ ok: false, error: 'database belum terpasang' }, 503);
  await setup(env.DB);
  const p = url.pathname;
  if (req.method === 'POST') {
    const origin = req.headers.get('origin');
    if (origin && new URL(origin).host !== url.host) return json({ ok: false, error: 'origin' }, 403);
  }
  if (p === '/api/t' && req.method === 'POST') {
    const b = await body(req, 6000);
    if (!REF.test(b.ref || '') || !VID.test(b.vid || '') || !EVENTS.includes(b.ev) || !EID.test(b.eid || '')) return json({ ok: false, error: 'isi' }, 400);
    await env.DB.prepare('INSERT INTO funnel_event (vid, ref, ev, eid, url, first, last, data) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)')
      .bind(b.vid, b.ref, b.ev, str(b.eid, 64), str(b.url, 300), touch(b.first), touch(b.last), b.d ? str(JSON.stringify(b.d), 1500) : '').run();
    const custom = b.d && (b.d.value || b.d.ids) ? { currency: 'IDR', value: +b.d.value || undefined, content_ids: Array.isArray(b.d.ids) ? b.d.ids.slice(0, 20).map((x) => str(x, 60)) : undefined, content_type: 'product' } : undefined;
    if (b.ev !== 'Compare') ctx.waitUntil(capi(env, req, { name: b.ev, eid: b.eid, url: b.url, fbp: b.fbp, fbc: b.fbc, vid: b.vid, custom }).catch(() => null));
    return json({ ok: true });
  }
  if (p === '/api/order' && req.method === 'POST') {
    const b = await body(req, 40000), o = b.order && typeof b.order === 'object' && !Array.isArray(b.order) ? b.order : {};
    if (!REF.test(b.ref || '') || !VID.test(b.vid || '') || !/^XC-[A-Z0-9]{4,16}$/.test(o.id || '')) return json({ ok: false, error: 'isi' }, 400);
    if (o.ver !== undefined) return orderC1(req, env, url, ctx, json, b, o);   // browser baru (Tahap C)
    const total = Math.round(+o.total || 0), src = o.src && typeof o.src === 'object' ? o.src : {};
    // status ditentukan server — status dari browser (mis. 'paid') diabaikan, tetap terlihat di data.client.status untuk audit
    const server = { status: 'pending', at: new Date().toISOString(), shadow: { status: 'queued' } };
    // tidak menimpa: ID yang sudah ada → 409, data lama utuh, tanpa event Lead
    const row = await env.DB.prepare('INSERT INTO funnel_order (id, vid, ref, total, status, first, last, data) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) ON CONFLICT(id) DO NOTHING RETURNING id')
      .bind(o.id, b.vid, b.ref, total, server.status, touch(src.first), touch(src.last), envelope(o, server)).first();
    if (!row) return json({ ok: false, error: 'duplikat', id: o.id }, 409);
    const c = o.customer || {};
    const lead = capi(env, req, { name: 'Lead', eid: b.eid, url: b.url, fbp: b.fbp, fbc: b.fbc, vid: b.vid, phone: c.phone, email: c.email,
      custom: { currency: 'IDR', value: total, content_ids: (Array.isArray(o.items) ? o.items : []).slice(0, 20).map((i) => str(i && i.id, 60)), content_type: 'product' } }).catch(() => null);
    // shadow SETELAH Lead: membaca katalog ±30 ms CPU saat cold start — bila batas CPU tercapai, pesanan & Lead sudah aman, shadow tetap 'queued'
    ctx.waitUntil(lead.then(() => shadowOrder(env, url.origin, o, server)).catch(() => null));
    return json({ ok: true, id: o.id, ref: b.ref });
  }
  const m = p.match(/^\/api\/ref\/(W-[A-Z0-9]{6})$/);
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'x-admin-key', 'access-control-allow-methods': 'GET' };
  if (m && req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });   // Developer Settings lokal → situs online
  if (m && req.method === 'GET') {
    const res = await refLookup(env, req, m[1], json);
    Object.keys(cors).forEach((k) => res.headers.set(k, cors[k]));
    return res;
  }
  return json({ ok: false, error: 'tidak dikenal' }, 404);
}

// ADMIN_KEY kosong (dummy) = ditutup di situs online
async function refLookup(env, req, ref, json) {
  if (!env.ADMIN_KEY || req.headers.get('x-admin-key') !== env.ADMIN_KEY) return json({ ok: false, error: 'kunci admin' }, 403);
  const ev = await env.DB.prepare('SELECT at, ev, url, first, last, data FROM funnel_event WHERE ref = ?1 ORDER BY id DESC LIMIT 200').bind(ref).all();
  const od = await env.DB.prepare('SELECT id, at, total, status, first, last FROM funnel_order WHERE ref = ?1 ORDER BY at DESC LIMIT 50').bind(ref).all();
  return json({ ok: true, ref, events: ev.results, orders: od.results });
}
