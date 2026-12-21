/* Regression — tas setelah reload (v5/js/app.js): urutan inisialisasi & dependency line() yang belum siap.
   Bug lama: cleanBag() dijalankan di tengah berkas sebelum CBX / CBX_PACK / XC / L terisi (var ter-hoist = undefined)
   → item "Sesuaikan ukuran" / konfigurasi CUBIX melempar error → seluruh tas gagal dimuat. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'v5/js/app.js'), 'utf8').replace(/\r\n/g, '\n');
const lines = SRC.split('\n');
const lineOf = (re) => lines.findIndex((l) => re.test(l)) + 1;

test('cleanBag() & renderBag() pertama berjalan SESUDAH semua dependency line() terisi', () => {
  const init = lineOf(/^ {2}cleanBag\(\); renderBag\(\);$/);
  assert.ok(init > 0, 'pemanggilan awal ada');
  for (const dep of [/^ {2}var CBX = \{/, /^ {2}var CBX_PACK = /, /^ {2}var XC = window\.XC/, /^ {2}var L = function/, /^ {2}var cbxUnit = /, /^ {2}var cbxProd = /, /^ {2}var coState = /]) {
    const at = lineOf(dep);
    assert.ok(at > 0 && at < init, dep + ' (baris ' + at + ') harus sebelum baris ' + init);
  }
  assert.ok(init < lineOf(/^ {2}\(function veil\(\) \{/), 'sebelum halaman dibuka (veil → start → open)');
  // tidak ada pemanggilan tingkat atas lain sebelum itu
  lines.forEach((l, i) => { if (i + 1 !== init && /^ {2}(cleanBag|renderBag)\(\);/.test(l)) assert.fail('pemanggilan tingkat atas lain di baris ' + (i + 1)); });
});

/** Ambil fungsi asli dari app.js dan jalankan dengan line() & bag tiruan. */
function harness(lineImpl, bag) {
  const grab = (name) => { const i = SRC.indexOf('  function ' + name + '('); assert.ok(i >= 0, name); return SRC.slice(i, SRC.indexOf('\n', i)); };
  const warns = [];
  const ctx = vm.createContext({ bag, line: lineImpl, console: { warn: (...a) => warns.push(a.join(' ')) } });
  vm.runInContext('var lineWarned = false;\n' + grab('safeLine') + '\n' + grab('bagLines') + '\n' + grab('cleanBag') + '\nthis.api = { safeLine: safeLine, bagLines: bagLines, cleanBag: cleanBag };', ctx);
  return { api: ctx.api, warns };
}

test('dependency belum tersedia (line() melempar) → item TIDAK dihapus, item lain tetap tampil, satu peringatan', () => {
  const bag = { a: { id: 'a', price: 100 }, pc: { id: 'b', pc: {} }, cbx: { id: 'cbx', type: 'cubix' }, hilang: { id: 'x' } };
  const line = (e) => {
    if (e.pc) throw new TypeError("Cannot read properties of undefined (reading 'find')");   // XC / L belum terisi
    if (e.type === 'cubix') throw new TypeError("Cannot read properties of undefined (reading 'ac')");   // CBX belum terisi
    if (e.id === 'x') return null;   // memang tidak sah (produk hilang)
    return { key: e.id, total: e.price, q: 1 };
  };
  const { api, warns } = harness(line, bag);
  api.cleanBag();
  assert.deepEqual(Object.keys(bag), ['a', 'pc', 'cbx'], 'hanya item yang memang tidak sah (null) yang dibuang');
  assert.deepEqual(Array.from(api.bagLines(), (l) => l.key), ['a']);   // Array.from: array dari realm vm → realm test
  assert.equal(warns.length, 1);
});

test('dependency sudah tersedia → semua item tampil, harga tidak berubah, tidak ada yang dibuang', () => {
  const bag = { a: { id: 'a', p: 4668000 }, pc: { id: 'b', p: 5041400 }, cbx: { id: 'cbx', p: 3192000 } };
  const { api, warns } = harness((e) => ({ key: e.id, total: e.p, q: 1 }), bag);
  api.cleanBag();
  assert.deepEqual(Object.keys(bag), ['a', 'pc', 'cbx']);
  assert.equal(api.bagLines().reduce((n, l) => n + l.total, 0), 4668000 + 5041400 + 3192000);
  assert.equal(warns.length, 0);
});

test('Sesuaikan ukuran tidak sah → baris tidak sah (null), bukan harga 0 / NaN', () => {
  const i = SRC.indexOf('    if (e.pc) {');
  assert.ok(i > 0);
  const row = SRC.slice(i, SRC.indexOf('\n', i));
  assert.match(row, /if \(!\(o\.price > 0 && isFinite\(o\.price\)\)\) return null;/);
});

test('checkout memakai jalur aman yang sama (coLines → safeLine)', () => {
  assert.match(SRC, /function coLines\(\) \{ return coState\.items\.map\(safeLine\)\.filter\(Boolean\); \}/);
});
