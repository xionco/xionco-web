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
                      Tahap D (17-12-2026, verifier 'd1'): harga dari indeks hasil build data/price-index.json (shared/price-index.js),
                      versi katalog = sha256 data/products.json yang sedang dipublish. Indeks hilang / rusak / basi, katalog tak terbaca,
                      atau fitur masterPrice nyala → 503 verify_unavailable (pesanan baru ditolak sementara, TANPA harga browser).
                      Jenis item ditentukan server & identitas item terikat (manipulasi → 400 payload); produk/varian/kit/modul yang
                      tidak ada → 409 item_unavailable. Disimpan: data = { v: 4, client, server: { status, at, eid, path: 'c1', snapshot } }
                      (snapshot = rincian harga + versi katalog & kalkulator, ditulis sekali). Browser lama tetap diterima lewat jalur
                      legacy yang ditandai: server.path 'legacy', verified false, server.catalog = versi katalog saat diterima.
                      Phase 4 (18-12-2026, verifier 'd2'): masterPrice nyala → produk pesanan yang memakai price1 dihitung ulang server
                      (XPI view master: pipeline browser yang sama) dengan price1 dari masterPricesFor() (cache edge yang sama dengan
                      browser). price1 tidak bisa diambil → 503 verify_unavailable reason 'master_unavailable' (TIDAK memakai harga
                      browser, TIDAK diam-diam memakai harga statis). Snapshot: catalog.source 'master', master { at, prices }, item.src.
   GET  /api/ref/KODE (header x-admin-key)                                   → sumber, event & pesanan untuk kode itu

   Kunci (Cloudflare › Workers › xionco-web › Settings › Variables, semua kosong = dummy):
     META_PIXEL_ID     ID dataset/Pixel Meta (sama dengan XV.TRACK.pixelId di v5/js/data.js)
     META_CAPI_TOKEN   token Conversions API (secret, dibuat di Events Manager)
     META_API_VER      versi Graph API, bawaan v21.0
     META_TEST_CODE    kode uji Events Manager (opsional, saat mencoba)
     ADMIN_KEY         kunci admin untuk /api/ref (secret). Kosong = /api/ref ditutup di situs live. */
import XOC from '../shared/order-calc.js';        // kalkulator pesanan (sama dengan browser, Tahap A)
import XCR from '../shared/checkout-rules.js';    // promo, ongkir, pasang
import XCR10 from '../shared/checkout-rules-v10.js';
import XOS from '../shared/order-shadow.js';      // shadow calculation (Tahap B)
import XOV from '../shared/order-verify.js';      // verifikasi payload checkout c1 (Tahap C) — verifier d1 (Tahap D)
import XPI from '../shared/price-index.js';       // indeks harga ringkas hasil build (Tahap D) + kerangka harga master (Phase 4)
import { masterPricesFor } from './master-price.js';   // price1 lewat jalur & cache yang sama dengan browser (Phase 4)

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

/* file statis yang sama dengan yang dibaca browser; cache 5 menit per isolate, kegagalan TIDAK di-cache (permintaan berikutnya mencoba lagi) */
const CAT_TTL = 5 * 60 * 1000;
let catCache = null, ixCache = null;
export const _resetCatalog = () => { catCache = null; ixCache = null; };
async function fetchAsset(env, origin, path) {
  const r = await env.ASSETS.fetch(new Request(origin + path));
  if (!r.ok) throw Object.assign(new Error(path + ' ' + r.status), { reason: path === '/data/price-index.json' ? 'index_missing' : 'catalog_unavailable' });
  return r;
}
const asset = (env, origin, path) => fetchAsset(env, origin, path).then((r) => r.json());
const fail = (reason, e) => Object.assign(new Error(reason + (e ? ': ' + str(e.message || e, 120) : '')), { reason });
const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
/* Tahap D — indeks harga + versi katalog. CPU: parse indeks (±100 KB) + sha256 products.json (native); katalog 1,2 MB TIDAK di-parse. */
/* Aset statis tidak berubah selama satu versi Worker (deploy baru = isolate baru) → cache 1 jam, bukan 5 menit, agar parse + sha256
   tidak dibayar ulang tiap 5 menit; batas 1 jam hanya pengaman. */
const IX_TTL = 60 * 60 * 1000;
function priceIndexOf(env, origin) {
  if (ixCache && Date.now() - ixCache.at < IX_TTL) return ixCache.p;
  const p = Promise.all([
    fetchAsset(env, origin, '/data/price-index.json').then((r) => r.text()),
    fetchAsset(env, origin, '/data/products.json').then((r) => r.arrayBuffer()),
    asset(env, origin, '/data/features.json').catch(() => null)
  ]).catch((e) => { throw e.reason ? e : fail('catalog_unavailable', e); }).then(async ([text, buf, feat]) => {
    let ix;
    try { ix = JSON.parse(text); } catch (e) { throw fail('index_corrupt', e); }
    const bad = XPI.check(ix);
    if (bad.length) throw fail('index_corrupt', bad.join(','));
    const sha256 = hex(await crypto.subtle.digest('SHA-256', XPI.canon(buf)));
    if (ix.src.sha256 !== sha256) throw fail('index_stale');   // products.json berubah tanpa membangun ulang indeks
    return { index: XPI.open(ix), sha256, features: feat && feat.features ? feat.features : feat || null };
  });
  ixCache = { at: Date.now(), p };
  p.catch(() => { if (ixCache && ixCache.p === p) ixCache = null; });
  return p;
}
/* katalog penuh — hanya untuk shadow jalur legacy (setelah respons, di waitUntil) */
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
    sh.catalog = server.catalog ? server.catalog.sha256 : c.updated;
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
  const mine = !!(old && d && (d.v === 3 || d.v === 4) && old.vid === b.vid && old.ref === b.ref && JSON.stringify(d.client.items) === JSON.stringify(o.items));
  const res = { ok: false, error: 'duplikat', id: o.id, mine };
  if (mine && d.v === 4) { const sn = d.server.snapshot; Object.assign(res, { ref: old.ref, verify: sn.verified ? 'verified' : 'partial', value: sn.verified ? sn.total : null, eid: d.server.eid || '' }); }
  else if (mine) Object.assign(res, { ref: old.ref, verify: d.server.verify.status, value: d.server.verify.calc ? d.server.verify.calc.total : null, eid: d.server.eid || '' });
  return json(res, 409);
}
const RULES = { c1: XCR, c2: XCR10 };   // c1 = checkout v5 · c2 = checkout v10 (validate() sudah menolak ver lain)
async function orderC1(req, env, url, ctx, json, b, o) {
  const bad = XOV.validate(o);
  if (bad.length) return json({ ok: false, error: 'payload', id: o.id, detail: bad.slice(0, 20) }, 400);
  let c;
  try { c = await priceIndexOf(env, url.origin); }
  catch (e) {
    console.error('[order] verifikasi harga tidak tersedia:', e.reason || 'error', str(e.message, 200));   // terlihat di log Workers
    return json({ ok: false, error: 'verify_unavailable', id: o.id, reason: e.reason || 'error' }, 503);
  }
  let index = c.index, master = null;
  if (c.features && c.features.masterPrice) {   // Phase 4: harga master dihitung server
    const need = c.index.ids(XOV.pidsOf(o, c.index));   // hanya item yang harganya bergantung pada price1 (terkunci/statis tidak)
    if (need.length) {
      const mp = await masterPricesFor(env, ctx, url.origin, c.index.allIds, need);
      if (!mp.ok) {
        console.error('[order] harga master tidak tersedia:', mp.reason);
        return json({ ok: false, error: 'verify_unavailable', id: o.id, reason: 'master_unavailable' }, 503);
      }
      index = c.index.master(mp.prices); master = { at: mp.at, prices: mp.prices };
    }
  }
  const v = XOV.check(o, { index, rules: RULES[o.ver] });
  if (v.bad.length) return json({ ok: false, error: 'payload', id: o.id, detail: v.bad.slice(0, 20) }, 400);
  if (v.unavailable.length) return json({ ok: false, error: 'item_unavailable', id: o.id, items: v.unavailable.slice(0, 50) }, 409);
  if (!v.ok) return json({ ok: false, error: 'price_changed', id: o.id, next: v.next, changes: v.changes,
    items: v.items.map((x) => ({ i: x.i, status: x.status, reason: x.reason || null, unit: x.unit, expect: x.expect })) }, 409);
  const at = new Date().toISOString(), eid = b.eid && EID.test(b.eid) ? b.eid : '', src = o.src && typeof o.src === 'object' ? o.src : {};
  const snap = XOV.snapshot(o, v, { at, index, rules: RULES[o.ver], master }), value = snap.verified ? snap.total : null;
  const server = { status: 'pending', at, eid, path: o.ver, snapshot: snap };
  const row = await env.DB.prepare('INSERT INTO funnel_order (id, vid, ref, total, status, first, last, data) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) ON CONFLICT(id) DO NOTHING RETURNING id')
    .bind(o.id, b.vid, b.ref, snap.total, server.status, touch(src.first), touch(src.last), JSON.stringify({ v: 4, client: o, server })).first();
  if (!row) return duplicate(env, json, b, o);
  const cu = o.customer || {};
  ctx.waitUntil(capi(env, req, { name: 'Lead', eid, url: b.url, fbp: b.fbp, fbc: b.fbc, vid: b.vid, phone: cu.phone, email: cu.email, custom: leadData(o, value) }).catch(() => null));
  return json({ ok: true, id: o.id, ref: b.ref, verify: snap.verified ? 'verified' : 'partial', value, eid });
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
    const b = await body(req, 80000), o = b.order && typeof b.order === 'object' && !Array.isArray(b.order) ? b.order : {};
    if (!REF.test(b.ref || '') || !VID.test(b.vid || '') || !/^XC-[A-Z0-9]{4,16}$/.test(o.id || '')) return json({ ok: false, error: 'isi' }, 400);
    if (o.ver !== undefined) return orderC1(req, env, url, ctx, json, b, o);   // browser baru (Tahap C)
    const total = Math.round(+o.total || 0), src = o.src && typeof o.src === 'object' ? o.src : {};
    // status ditentukan server — status dari browser (mis. 'paid') diabaikan, tetap terlihat di data.client.status untuk audit
    // Tahap D: jalur legacy ditandai — tidak pernah dianggap verified; versi katalog dicatat bila tersedia (gagal → null, pesanan tetap diterima)
    const cv = await priceIndexOf(env, url.origin).then((c) => ({ sha256: c.sha256 }), (e) => ({ sha256: null, error: e.reason || 'error' }));
    const server = { status: 'pending', at: new Date().toISOString(), path: 'legacy', verified: false, catalog: cv, shadow: { status: 'queued' } };
    // tidak menimpa: ID yang sudah ada → 409, data lama utuh, tanpa event Lead
    const row = await env.DB.prepare('INSERT INTO funnel_order (id, vid, ref, total, status, first, last, data) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) ON CONFLICT(id) DO NOTHING RETURNING id')
      .bind(o.id, b.vid, b.ref, total, server.status, touch(src.first), touch(src.last), envelope(o, server)).first();
    if (!row) return json({ ok: false, error: 'duplikat', id: o.id }, 409);
    const c = o.customer || {};
    const lead = capi(env, req, { name: 'Lead', eid: b.eid, url: b.url, fbp: b.fbp, fbc: b.fbc, vid: b.vid, phone: c.phone, email: c.email,
      custom: { currency: 'IDR', value: total, content_ids: (Array.isArray(o.items) ? o.items : []).slice(0, 20).map((i) => str(i && i.id, 60)), content_type: 'product' } }).catch(() => null);
    // shadow SETELAH Lead: membaca katalog penuh ±20–30 ms CPU — bila batas CPU tercapai, pesanan & Lead sudah aman, shadow tetap 'queued'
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
