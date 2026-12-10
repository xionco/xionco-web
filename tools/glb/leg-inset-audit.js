/* C116 audit: kaki rata tepi badan? Untuk tiap model katalog: tapak kaki (titik di 0–2 cm dari lantai) dibanding
   sisi terluar badan (semua titik di atas zona kaki). inset = jarak sisi luar tapak ke sisi luar badan per arah (cm).
   node tools/glb/leg-inset-audit.js [cat...]  → tabel; "RATA" bila salah satu sisi < 1 cm */
const { NodeIO } = require('../compress/node_modules/@gltf-transform/core'), { ALL_EXTENSIONS } = require('../compress/node_modules/@gltf-transform/extensions'), draco3d = require('../compress/node_modules/draco3dgltf'), path = require('path'), fs = require('fs');
const P = require('../../data/products.json').items;
const mat4 = (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]];
(async () => {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });
  const want = process.argv.slice(2), out = [];
  for (const p of P) {
    if (!p.model || !fs.existsSync(path.join(__dirname, '../..', p.model))) continue;
    if (want.length ? !want.includes(p.cat) && !want.includes(p.id) : /^(lighting|decor|smart)$/.test(p.cat)) continue;
    let pts = [];
    try {
      const doc = await io.read(path.join(__dirname, '../..', p.model));
      doc.getRoot().listNodes().forEach((n) => { const mesh = n.getMesh(); if (!mesh) return; const M = n.getWorldMatrix();
        mesh.listPrimitives().forEach((pr) => { const a = pr.getAttribute('POSITION'); if (!a) return; const e = [0, 0, 0]; for (let i = 0; i < a.getCount(); i++) pts.push(mat4(M, a.getElement(i, e))); }); });
    } catch (e) { out.push([p.id, p.cat, 'ERR ' + e.message.slice(0, 40)]); continue; }
    if (pts.length < 10) continue;
    let y0 = Infinity, y1 = -Infinity; for (const q of pts) { if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; } const H = y1 - y0;
    // irisan 1 cm: badan mulai di irisan pertama yang tapaknya > 40 % tapak terbesar (grid 2 cm); kaki = irisan di bawahnya
    const cellsAt = (lo, hi) => { const c = new Set(); for (const q of pts) if (q[1] >= lo && q[1] < hi) c.add(Math.round(q[0] / .02) + ',' + Math.round(q[2] / .02)); return c; };
    let maxC = 0; const sl = [];
    for (let y = y0; y < y0 + Math.min(H * .6, .6); y += .01) { const c = cellsAt(y, y + .01).size; sl.push(c); if (c > maxC) maxC = c; }
    let k = sl.findIndex((c) => c > maxC * .4); if (k < 0) k = 0;
    const yb = y0 + k * .01;   // dasar badan
    const ext = (A, j) => { let a = Infinity, b = -Infinity; for (const q of A) { if (q[j] < a) a = q[j]; if (q[j] > b) b = q[j]; } return [a, b]; };
    const legTop = pts.filter((q) => q[1] >= yb - .025 && q[1] < yb - .005), foot = pts.filter((q) => q[1] < y0 + .02), body = pts.filter((q) => q[1] >= yb && q[1] < yb + .08);
    const legH = Math.round((yb - y0) * 100);
    if (legH < 2 || !legTop.length || !body.length) { out.push([p.id, p.cat, (p.type || '').slice(0, 22), Math.round(H * 100), '-', 'tanpa kaki (alas ' + legH + ' cm)', '']); continue; }
    const lx = ext(legTop, 0), lz = ext(legTop, 2), bx = ext(body, 0), bz = ext(body, 2), fx = ext(foot, 0), fz = ext(foot, 2);
    const r = (v) => Math.round(v * 1000) / 10;
    const ins = [lx[0] - bx[0], bx[1] - lx[1], lz[0] - bz[0], bz[1] - lz[1]].map(r), insF = [fx[0] - bx[0], bx[1] - fx[1], fz[0] - bz[0], bz[1] - fz[1]].map(r);
    const kind = 'kaki ' + legH + ' cm';
    out.push([p.id, p.cat, (p.type || '').slice(0, 22), Math.round(H * 100), ins.join(' / '), Math.min(...ins) < 1.5 ? 'RATA' : '', kind, 'lantai ' + insF.join(' / ')]);
  }
  out.forEach((r) => console.log(r.join('\t')));
})();
