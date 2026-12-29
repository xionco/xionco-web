/* deploy/server.mjs: alamat file shared/ di HTML memuat hash isinya, supaya browser tidak mencampur shared/ lama dengan app.js baru. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'xc-deploy-'));
const APP = path.join(TMP, 'app'), SITE = path.join(TMP, 'site');
let proc, base;
const freePort = () => new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });

test.before(async () => {   // susunan folder sama dengan deploy-testing.yml
  fs.mkdirSync(APP, { recursive: true }); fs.mkdirSync(path.join(SITE, 'v10'), { recursive: true });
  fs.copyFileSync(path.join(REPO, 'deploy/server.mjs'), path.join(APP, 'server.mjs'));
  for (const d of ['worker', 'shared']) fs.cpSync(path.join(REPO, d), path.join(APP, d), { recursive: true });
  fs.cpSync(path.join(REPO, 'shared'), path.join(SITE, 'shared'), { recursive: true });
  fs.copyFileSync(path.join(REPO, 'v10/index.html'), path.join(SITE, 'v10/index.html'));
  const port = await freePort(); base = 'http://127.0.0.1:' + port;
  proc = spawn(process.execPath, [path.join(APP, 'server.mjs')], { env: { ...process.env, PORT: String(port), SITE_ROOT: SITE, DATA_DIR: path.join(TMP, 'data'), ACTIVE_VERSION: 'v10' }, stdio: 'ignore' });
  for (let i = 0; i < 100; i++) { try { await fetch(base + '/'); return; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  throw new Error('server tidak menyala');
});
test.after(async () => { if (proc) { const gone = new Promise((r) => proc.once('exit', r)); proc.kill(); await gone; } fs.rmSync(TMP, { recursive: true, force: true, maxRetries: 5 }); });
const verOf = (html, f) => (html.match(new RegExp('src="\\.\\./shared/' + f.replace(/[.]/g, '\\.') + '\\?v=([0-9a-f]{12})"')) || [])[1];

test('semua script shared/ di halaman utama berversi; isi lain tidak berubah; 304 bila sama', async () => {
  const r = await fetch(base + '/'), html = await r.text();
  assert.equal(r.status, 200);
  assert.ok(verOf(html, 'catalog-norm.js') && verOf(html, 'db.js'));
  assert.doesNotMatch(html, /src="\.\.\/shared\/[^"?]+\.js"/);
  assert.equal(html.replace(/\?v=[0-9a-f]{12}"/g, '"'), fs.readFileSync(path.join(SITE, 'v10/index.html'), 'utf8'));
  assert.equal(Number(r.headers.get('content-length')) , Buffer.byteLength(html));
  assert.equal((await fetch(base + '/', { headers: { 'if-none-match': r.headers.get('etag') } })).status, 304);
  assert.equal((await fetch(base + '/shared/db.js?v=' + verOf(html, 'db.js'))).status, 200);
});

test('isi shared/ berubah (HTML tetap) → alamat file itu & ETag halaman berubah, file lain tetap', async () => {
  const a = await fetch(base + '/'), ha = await a.text();
  fs.appendFileSync(path.join(SITE, 'shared/catalog-norm.js'), '\n// berubah\n');
  const b = await fetch(base + '/', { headers: { 'if-none-match': a.headers.get('etag') } }), hb = await b.text();
  assert.equal(b.status, 200, 'halaman lama di cache tidak dianggap masih berlaku');
  assert.notEqual(verOf(hb, 'catalog-norm.js'), verOf(ha, 'catalog-norm.js'));
  assert.equal(verOf(hb, 'db.js'), verOf(ha, 'db.js'));
});
