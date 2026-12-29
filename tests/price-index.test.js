/* Unit — indeks harga ringkas hasil build (shared/price-index.js, tools/build-price-index.js, data/price-index.json) — Tahap D.
   Paritas: setiap harga di indeks = hasil kalkulator penuh (XOC.prepare → findSel → cur / kitCur / cbxPrice) untuk katalog yang sama. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const XPI = require('../shared/price-index.js');
const XOC = require('../shared/order-calc.js');
const BIX = require('../tools/build-price-index.js');
const F = require('./helpers/order-fixtures.js');

const ROOT = path.join(__dirname, '..');
const FILE = path.join(ROOT, 'data', 'price-index.json');
const clone = (o) => JSON.parse(JSON.stringify(o));

test('data/price-index.json yang dipublish cocok dengan data/products.json (sha256 & isi = hasil build sekarang)', () => {
  assert.deepEqual(BIX.verify(), { ok: true }, 'jalankan: node tools/build-price-index.js');
  const ix = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  assert.equal(ix.src.sha256, crypto.createHash('sha256').update(F.DOC_BUF).digest('hex'));
  assert.deepEqual(XPI.check(ix), []);
  const size = fs.statSync(FILE).size;
  // Phase 4: + kerangka harga master (±190 KB sejak semua harga mengikuti HIG, 29 Des 2026) untuk produk yang memakai price1 — CPU diukur tools/bench-order-cpu.js
  assert.ok(size < 340 * 1024, 'indeks ringkas: ' + size + ' byte');
  assert.ok(size < F.DOC_BUF.length / 3, 'jauh lebih kecil dari katalog penuh');
});

test('paritas: setiap produk × varian × sub — harga, nama & label sama dengan kalkulator penuh; kunci tanpa sub/varian ditolak sama seperti findSel', () => {
  let n = 0;
  for (const p of F.CAT.list) {
    if (p.id === XOC.KIT_ID) continue;
    assert.deepEqual(F.IDX.product(p.id), { name: p.name });
    const vs = p.variants || [];
    if (!vs.length) { const c = XOC.cur(p, { v: -1, s: -1 }); const r = F.IDX.sel(p.id, null, null); assert.equal(r ? r.price : null, c.price > 0 ? c.price : null, p.id); n++; continue; }
    assert.equal(F.IDX.sel(p.id, null, null), null, 'produk bervarian tanpa vk');
    for (const v of vs) {
      const subs = v.subs || [];
      const refs = subs.length ? subs.map((s) => ({ vk: v.key, sl: s.label })) : [{ vk: v.key, sl: null }];
      if (subs.length) assert.equal(F.IDX.sel(p.id, v.key, null), null, 'varian bersub tanpa sl');
      for (const ref of refs) {
        const sel = XOC.findSel(p, ref), c = sel && XOC.cur(p, sel), r = F.IDX.sel(p.id, ref.vk, ref.sl);
        if (!c || !(c.price > 0)) { assert.equal(r, null, p.id + ' ' + JSON.stringify(ref)); continue; }
        assert.equal(r.price, c.price, p.id + ' ' + JSON.stringify(ref));
        assert.equal(r.name, p.name);
        assert.equal(r.label, [c.v.group, c.v.label].filter(Boolean).join(' · ') + (c.sub ? ' · ' + c.sub.label : ''));
        n++;
      }
    }
  }
  assert.ok(n > 1500, 'node ' + n);
  assert.equal(F.IDX.sel('tidak-ada', null, null), null);
  assert.equal(F.IDX.sel('__proto__', null, null), null);
  assert.equal(F.IDX.sel('kyrios', '__proto__', null), null);
});

test('paritas kit VAZRA: semua 363 kombinasi rel × EU × USB = kitCur; kombinasi di luar batas tidak ada', () => {
  const kp = F.CAT.byId[XOC.KIT_ID];
  let n = 0;
  for (const rail of [0, 50, 100]) for (let eu = 0; eu <= 10; eu++) for (let usb = 0; usb <= 10; usb++) {
    const c = XOC.kitCur(kp, { rail, eu, usb }), r = F.IDX.kit(XOC.KIT_ID, { rail, eu, usb });
    if (!(c.price > 0)) { assert.equal(r, null); continue; }
    assert.equal(r.price, c.price); n++;
  }
  assert.equal(n, 362);
  for (const k of [{ rail: 70, eu: 0, usb: 0 }, { rail: 50, eu: 11, usb: 0 }, { rail: 50, eu: -1, usb: 0 }, { rail: '50', eu: 0, usb: 0 }]) assert.equal(F.IDX.kit(XOC.KIT_ID, k), null, JSON.stringify(k));
  assert.equal(F.IDX.kit('kyrios', { rail: 50, eu: 0, usb: 0 }), null);
  assert.deepEqual(F.IDX.product(XOC.KIT_ID), { name: kp.name, kit: true });
});

test('paritas CUBIX: kombinasi modul acak = cbxPrice dengan katalog penuh; modul tak dikenal / kosong → null', () => {
  const keys = Object.keys(XOC.CBX_MOD);
  let seed = 7; const r = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 2000; i++) {
    const mods = Array.from({ length: 1 + Math.floor(r() * 12) }, () => keys[Math.floor(r() * keys.length)]);
    const full = XOC.cbxPrice({ mods: mods.map((k) => ({ k })) }, F.CAT.byId), x = F.IDX.cbx(mods);
    assert.equal(x ? x.price : 0, full.total, JSON.stringify(mods));
  }
  assert.equal(F.IDX.cbx(['ac', 'zz']), null);
  assert.equal(F.IDX.cbx([]), null);
  assert.equal(F.IDX.cbx('ac'), null);
});

test('indeks rusak terdeteksi (check): bentuk salah, harga 0 / negatif / teks, sha256 salah, ID cadangan', () => {
  const good = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const cases = {
    gen: (x) => { x.gen = 'xpi0'; }, src: (x) => { x.src.sha256 = 'abc'; }, products: (x) => { x.products = {}; },
    'products.kyrios.v.Faux-BLACK': (x) => { x.products.kyrios.v['Faux-BLACK'].p[0] = 0; },
    'products.kyrios.v.Fabric-BLACK': (x) => { x.products.kyrios.v['Fabric-BLACK'].p = ['4668000', 'x']; },
    'products.cameo': (x) => { x.products.cameo = null; },
    kit: (x) => { x.kit.c['100:0:0'][0] = -5; }, cbx: (x) => { x.cbx[Object.keys(x.cbx)[0]] = null; },
    'products.cz-x': (x) => { x.products['cz-x'] = { n: 'x' }; }
  };
  for (const [want, fn] of Object.entries(cases)) {
    const x = clone(good); fn(x);
    assert.ok(XPI.check(x).includes(want), want + ': ' + JSON.stringify(XPI.check(x)));
  }
  assert.deepEqual(XPI.check(null), ['index']);
  assert.deepEqual(XPI.check('teks'), ['index']);
});

test('versi katalog: sha256 tanpa byte CR (Windows CRLF = Linux LF); perubahan satu harga mengubah sha256', () => {
  const lf = Buffer.from('{\n "a": 1\n}\n'), crlf = Buffer.from('{\r\n "a": 1\r\n}\r\n');
  assert.deepEqual(BIX.srcOf(crlf), BIX.srcOf(lf));
  assert.equal(XPI.canon(lf), XPI.canon(lf).buffer ? XPI.canon(lf) : null, 'tanpa CR → tanpa salinan');
  const a = F.catalogWith(null), b = F.catalogWith((items) => { items.find((p) => p.id === 'kyrios').variants[0].price += 1000; });
  assert.notEqual(a.index.src.sha256, b.index.src.sha256);
});

test('build-price-index: tulis atomik + --check mendeteksi basi / hilang / rusak', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xpi-')), src = path.join(dir, 'products.json'), out = path.join(dir, 'price-index.json');
  try {
    fs.writeFileSync(src, F.DOC_BUF);
    assert.deepEqual(BIX.verify(src, out), { ok: false, reason: 'index_missing' });
    const w = BIX.write(src, out);
    assert.equal(w.items, F.CAT.list.length);
    assert.deepEqual(BIX.verify(src, out), { ok: true });
    const d = JSON.parse(F.DOC_BUF.toString()); d.items[0].price = (+d.items[0].price || 0) + 1; fs.writeFileSync(src, JSON.stringify(d, null, 2) + '\n');
    assert.deepEqual(BIX.verify(src, out), { ok: false, reason: 'index_stale' });
    fs.writeFileSync(out, '{"v":1,');
    assert.deepEqual(BIX.verify(src, out), { ok: false, reason: 'index_corrupt' });
    assert.ok(!fs.existsSync(out + '.tmp'));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
