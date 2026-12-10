# C116 aturan dasar pemilik: kaki tidak boleh rata dengan tepi badan — kaki digeser masuk ke bawah badan.
# "yang penting masuk, tapi jangan sampai terlalu masuk" → sisi luar kaki berhenti T cm di dalam tepi badan.
# blender -b --factory-startup -P tools/glb/leg-inset.py -- <root> <T_cm> <rel.glb> [...]   (menimpa file; cadangan lebih dulu)
#  1. dasar badan: sinar dari bawah lantai ke atas tiap 1 cm (BVH) → titik kena pertama; kaki kena ±lantai,
#     dasar badan = persentil 15 titik kena yang > 1,5 cm di atas lantai
#  2. bagian lepas (verteks sekedudukan disatukan — glTF memecah di sambungan UV): bila mulai di lantai, tapaknya kecil
#     dan puncaknya tak jauh di atas dasar badan → seluruh bagian = satu kaki, digeser utuh
#  3. sisanya (kaki menyatu dengan badan): verteks di bawah dasar badan dikelompokkan menurut letak (kolom kaki),
#     digeser; 1 cm teratas memudar supaya sambungan ke badan tidak sobek
#  4. tiap kaki: sisi yang < T dari tepi badan (di separuh badan yang sama) digeser ke dalam secukupnya
import bpy, bmesh, sys, os
from mathutils import Vector
from mathutils.bvhtree import BVHTree
a = sys.argv[sys.argv.index('--') + 1:]
ROOT = os.path.abspath(a[0]); T = float(a[1]) / 100; FILES = a[2:]

class UF:
    def __init__(s, n): s.p = list(range(n))
    def f(s, i):
        while s.p[i] != i: s.p[i] = s.p[s.p[i]]; i = s.p[i]
        return i
    def u(s, i, j):
        i, j = s.f(i), s.f(j)
        if i != j: s.p[i] = j

for rel in FILES:
    f = os.path.join(ROOT, rel)
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f)
    ms = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in ms:   # mesh berbagi (instance kaki SketchUp) → salinan sendiri
        if o.data.users > 1: o.data = o.data.copy()
    dg = bpy.context.evaluated_depsgraph_get()
    # satu BVH dunia dari semua mesh
    verts, polys, off = [], [], 0
    for o in ms:
        mw = o.matrix_world
        verts += [mw @ v.co for v in o.data.vertices]
        polys += [[off + i for i in p.vertices] for p in o.data.polygons]; off += len(o.data.vertices)
    bvh = BVHTree.FromPolygons(verts, polys)
    z0 = min(v.z for v in verts); x0, x1 = min(v.x for v in verts), max(v.x for v in verts); y0, y1 = min(v.y for v in verts), max(v.y for v in verts)
    hits = []; gx = x0 + .005
    while gx < x1:
        gy = y0 + .005
        while gy < y1:
            r = bvh.ray_cast(Vector((gx, gy, z0 - .5)), Vector((0, 0, 1)))
            if r[0] is not None: hits.append(r[0])
            gy += .01
        gx += .01
    up = sorted(h.z for h in hits if h.z > z0 + .015)
    if not up or len(up) < len(hits) * .5: print('[kaki] %s: alas menyentuh lantai — tanpa kaki terpisah, dilewati' % rel, flush=True); continue
    zb = up[int(len(up) * .15)]
    bh = [h for h in hits if abs(h.z - zb) < .06 or h.z > zb]   # tapak badan dilihat dari bawah
    bx0, bx1 = min(h.x for h in bh), max(h.x for h in bh); by0, by1 = min(h.y for h in bh), max(h.y for h in bh)
    # tepi badan sebenarnya (sisi terluar badan di 8 cm di atas dasarnya)
    band = [v for v in verts if zb <= v.z < zb + .08]
    if band: bx0, bx1 = min(bx0, min(v.x for v in band)), max(bx1, max(v.x for v in band)); by0, by1 = min(by0, min(v.y for v in band)), max(by1, max(v.y for v in band))
    cx, cy = (bx0 + bx1) / 2, (by0 + by1) / 2; fpA = (bx1 - bx0) * (by1 - by0)
    def shift(lx0, lx1, ly0, ly1):
        dx = dy = 0.0
        if lx1 > cx and bx1 - lx1 < T: dx = -(T - (bx1 - lx1))
        if lx0 < cx and lx0 - bx0 < T: dx = T - (lx0 - bx0)
        if ly1 > cy and by1 - ly1 < T: dy = -(T - (by1 - ly1))
        if ly0 < cy and ly0 - by0 < T: dy = T - (ly0 - by0)
        return dx, dy
    nleg = 0; log = []
    for o in ms:
        mw = o.matrix_world; inv = mw.inverted(); me = o.data
        W = [mw @ v.co for v in me.vertices]; n = len(W)
        uf = UF(n); pos = {}
        for i, p in enumerate(W):
            k = (round(p.x, 5), round(p.y, 5), round(p.z, 5))
            if k in pos: uf.u(i, pos[k])
            else: pos[k] = i
        for e in me.edges: uf.u(e.vertices[0], e.vertices[1])
        parts = {}
        for i in range(n): parts.setdefault(uf.f(i), []).append(i)
        done = set(); new = {}
        cand = []   # 2. bagian lepas utuh (kaki + sepatu/glide yang bersinggungan digabung jadi satu kaki)
        for idx in parts.values():
            pts = [W[i] for i in idx]
            if min(p.z for p in pts) > z0 + .03: continue   # hanya bagian yang menyentuh lantai
            if max(p.z for p in pts) > zb + .12: continue
            bb = [min(p.x for p in pts), max(p.x for p in pts), min(p.y for p in pts), max(p.y for p in pts), min(p.z for p in pts)]
            if (bb[1] - bb[0]) * (bb[3] - bb[2]) > fpA * .2: continue
            cand.append([bb, list(idx)])
        merged = True
        while merged:
            merged = False
            for a_ in range(len(cand)):
                for b_ in range(a_ + 1, len(cand)):
                    A, Bb = cand[a_][0], cand[b_][0]
                    if A[0] - .01 <= Bb[1] and Bb[0] - .01 <= A[1] and A[2] - .01 <= Bb[3] and Bb[2] - .01 <= A[3]:
                        cand[a_] = [[min(A[0], Bb[0]), max(A[1], Bb[1]), min(A[2], Bb[2]), max(A[3], Bb[3]), min(A[4], Bb[4])], cand[a_][1] + cand[b_][1]]
                        del cand[b_]; merged = True; break
                if merged: break
        for bb, idx in cand:
            if bb[4] > z0 + .03: continue   # gugus tak menyentuh lantai
            done.update(idx); nleg += 1
            dx, dy = shift(bb[0], bb[1], bb[2], bb[3])
            if dx or dy:
                for i in idx: new[i] = Vector((W[i].x + dx, W[i].y + dy, W[i].z))
                log.append('%+.1f/%+.1f' % (dx * 100, dy * 100))
        # 2b. kaki menyatu dengan rangka kayu (kaki + apron satu material kayu, terpisah dari kain): seluruh rangka kayu
        #     dipersempit secara linear sehingga sisi luar kakinya berhenti T di dalam tepi badan — tanpa kaki bengkok
        wm = {k for k, m in enumerate(me.materials) if m and any(s in m.name.lower() for s in ('wood', 'kayu', 'walnut', 'oak'))}
        if wm and len(wm) < len(me.materials):
            fr = {vi for p in me.polygons if p.material_index in wm for vi in p.vertices if W[vi].z < zb + .06} - done   # rangka di zona alas saja
            frl = [i for i in fr if W[i].z < zb - .002]
            if frl and min(W[i].z for i in frl) < z0 + .03:
                lx0, lx1 = min(W[i].x for i in frl), max(W[i].x for i in frl); ly0, ly1 = min(W[i].y for i in frl), max(W[i].y for i in frl)
                nx0, nx1 = max(lx0, bx0 + T), min(lx1, bx1 - T); ny0, ny1 = max(ly0, by0 + T), min(ly1, by1 - T)
                if (nx0, nx1, ny0, ny1) != (lx0, lx1, ly0, ly1):
                    mapx = lambda x: nx0 + (x - lx0) * (nx1 - nx0) / max(1e-6, lx1 - lx0)
                    mapy = lambda y: ny0 + (y - ly0) * (ny1 - ny0) / max(1e-6, ly1 - ly0)
                    for i in fr:   # penuh sampai 2 cm di atas dasar badan, memudar ke 0 di 6 cm (tersembunyi di bawah jok)
                        k_ = min(1.0, max(0.0, (zb + .06 - W[i].z) / .04)); p = W[i]
                        new[i] = Vector((p.x + (mapx(p.x) - p.x) * k_, p.y + (mapy(p.y) - p.y) * k_, p.z))
                    log.append('rangka %+.1f/%+.1f/%+.1f/%+.1f' % ((nx0 - lx0) * 100, (lx1 - nx1) * 100, (ny0 - ly0) * 100, (ly1 - ny1) * 100))
                done.update(fr); nleg += 1
        # 3. kaki menyatu: verteks di bawah dasar badan, dikelompokkan per kolom (grid 1,5 cm, tetangga disatukan)
        low = [i for i in range(n) if i not in done and W[i].z < zb - .002]
        if low:
            cell = {}
            for i in low: cell.setdefault((int((W[i].x - x0) / .015), int((W[i].y - y0) / .015)), []).append(i)
            cu = {c: c for c in cell}
            def cf(c):
                while cu[c] != c: c = cu[c]
                return c
            for (i, j) in cell:
                for di in (-1, 0, 1):
                    for dj in (-1, 0, 1):
                        nb = (i + di, j + dj)
                        if nb in cell: a_, b_ = cf((i, j)), cf(nb); cu[a_] = b_
            cols = {}
            for c, idx in cell.items(): cols.setdefault(cf(c), []).extend(idx)
            for idx in cols.values():
                pts = [W[i] for i in idx]
                if min(p.z for p in pts) > z0 + .03: continue
                lx0, lx1 = min(p.x for p in pts), max(p.x for p in pts); ly0, ly1 = min(p.y for p in pts), max(p.y for p in pts)
                if (lx1 - lx0) * (ly1 - ly0) > fpA * .2: continue
                nleg += 1
                dx, dy = shift(lx0, lx1, ly0, ly1)
                if not dx and not dy: continue
                for i in idx:
                    k_ = min(1.0, max(0.0, (zb - .002 - W[i].z) / .01))
                    new[i] = Vector((W[i].x + dx * k_, W[i].y + dy * k_, W[i].z))
                log.append('%+.1f/%+.1f*' % (dx * 100, dy * 100))
        for i, p in new.items(): me.vertices[i].co = inv @ p
        me.update()
    print('[kaki] %s: dasar badan %.1f cm, badan %.0fx%.0f cm, %d kaki, %d digeser (%s)' % (rel, (zb - z0) * 100, (bx1 - bx0) * 100, (by1 - by0) * 100, nleg, len(log), ' '.join(log[:10])), flush=True)
    if log: bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_extras=True, export_image_format='WEBP', export_apply=True)
