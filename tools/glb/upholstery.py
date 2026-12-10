# Furnitur jok prosedural (C120, 26 Nov 2026) — sofa, kursi, ottoman, bangku, ranjang berjok.
# Teknik dari tutorial pilihan pemilik (Blender Guru · Couch Tutorial Series) + aturan XIONCO:
#   • bantal = kubus TIPIS dengan muka bujur sangkar seragam → Subdivision SIMPLE 2 di atas Cloth → pressure rendah (≈5,
#     mengembang pelan = kerut alami), gravitasi 0, bending 0,5 (kain) / ±20 (kulit, kerut besar & tepi tegas);
#     simulasi berhenti di frame saat tebal mencapai ukuran jadi. UV (meter, kotak) dibuat SEBELUM cloth.
#   • rangka / lengan / plint = kotak bertepi bulat (bevel), muka datar tetap rata.
#   • kaki SELALU masuk 2–5 cm dari tepi badan (aturan pemilik C116).
#   • material: kain role 'fabric' (ikut varian warna situs), kayu xc_wood (ikut Kayu koleksi), lainnya 'baked'.
# Dipakai oleh tools/glb/uph_build.py: blender -b --factory-startup --python tools/glb/uph_build.py -- <root situs> <id> [...]
# Koordinat Blender (m): depan = −Y, atas = +Z, alas di z = 0, tengah di x = 0.
import bpy, bmesh, os, math, mathutils
V = mathutils.Vector
ROOT = '.'
PARTS = []
MATS = {}

def lin(h):
    h = h.lstrip('#'); s = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in s)

def srgb(h):   # hex → sRGB 0..1 (tanpa linearisasi; untuk menyamakan rata-rata piksel tekstur byte)
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))

# ---------------------------------------------------------------- material
SPEC = {   # kunci: (nama, hex, metal, rough, role)
    'gelap': ('kayu gelap', '#7a4a30', 0, .55, 'wood'), 'terang': ('kayu terang', '#cdb08a', 0, .55, 'wood'),
    'black': ('besi hitam', '#1c1c1c', .3, .55, 'baked'), 'chrome': ('krom', '#d8d8d8', 1, .12, 'baked'),
    'brass': ('kuningan', '#c9a063', 1, .3, 'baked'), 'gold': ('emas satin', '#b89a62', 1, .35, 'baked'),
    'plastic': ('plastik hitam', '#191919', 0, .45, 'baked'), 'dark': ('cat abu gelap', '#3a3b3d', 0, .45, 'baked'),
}
LIBSCALE = {'fabric-linen': .45, 'fabric-boucle': .35, 'fabric-velvet': .45, 'fabric-chenille': .4, 'fabric-woven': .45, 'fabric-pet': .45, 'leather-faux': .5, 'leather-fine': .5}
WOODLIB = {'ash': ('wood-ash', '#b89a74', .65, 'terang'), 'walnut': ('wood-walnut', '#673e2f', .75, 'gelap'), 'oak': ('wood-oak', '#a98a63', .75, 'terang')}

def _tex(nt, path, colorspace=None):
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(path)
    if colorspace: n.image.colorspace_settings.name = colorspace
    return n

def libmat(k):   # 'lib:<set>#hex@role' — tekstur pustaka assets/library/textures/<set>, albedo diwarnai ke hex
    import numpy as np
    spec, role = (k[4:].split('@') + ['fabric'])[:2]; setname, hx = spec.split('#'); hx = '#' + hx
    d = os.path.join(os.path.abspath(ROOT), 'assets', 'library', 'textures', setname)
    m = bpy.data.materials.new(setname + ' ' + hx); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    if os.path.exists(os.path.join(d, 'albedo.webp')):
        a = _tex(nt, os.path.join(d, 'albedo.webp'))
        px = np.empty(len(a.image.pixels), dtype=np.float32); a.image.pixels.foreach_get(px); px = px.reshape(-1, 4)
        want = np.array(srgb(hx), dtype=np.float32); mu = px[:, :3].mean(0); px[:, :3] = np.clip(px[:, :3] * (want / np.maximum(mu, 1e-3)), 0, 1)
        # piksel byte = sRGB → sasaran sRGB (26 Nov: dulu lin(hex) → #a8a8a8 keluar #636363, varian 'Seperti foto' terlalu gelap)
        im2 = bpy.data.images.new(setname + '-tint', a.image.size[0], a.image.size[1]); im2.pixels.foreach_set(px.ravel()); im2.pack(); a.image = im2
        nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value = (*lin(hx), 1)
    if os.path.exists(os.path.join(d, 'normal.webp')):
        n = _tex(nt, os.path.join(d, 'normal.webp'), 'Non-Color'); nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = .6
        nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    leather = 'leather' in setname
    # tanpa sheen / coat di GLB: panggung (world.js skinMat) mengatur kilau kain & kulit sendiri; sheen putih dari GLB membuat varian gelap tampak abu muda
    b.inputs['Metallic'].default_value = 0; b.inputs['Roughness'].default_value = .55 if leather else .92
    m['role'] = role; m['lib'] = setname; m['uvs'] = LIBSCALE.get(setname, .5); MATS[k] = m; return m

def woodlib(k):
    import numpy as np
    setname, hx, ctr, cls = WOODLIB[k]; d = os.path.join(os.path.abspath(ROOT), 'assets', 'library', 'textures', setname)
    m = bpy.data.materials.new('%s %s (lib)' % (setname, hx)); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    if os.path.exists(os.path.join(d, 'albedo.webp')):
        a = _tex(nt, os.path.join(d, 'albedo.webp'))
        px = np.empty(len(a.image.pixels), dtype=np.float32); a.image.pixels.foreach_get(px); px = px.reshape(-1, 4); mu = px[:, :3].mean(0)
        px[:, :3] = mu + (px[:, :3] - mu) * ctr; px[:, :3] = np.clip(px[:, :3] * (np.array(srgb(hx), dtype=np.float32) / np.maximum(mu, 1e-3)), 0, 1)
        im2 = bpy.data.images.new(setname + '-tint', a.image.size[0], a.image.size[1]); im2.pixels.foreach_set(px.ravel()); im2.pack(); a.image = im2
        nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value = (*lin(hx), 1)
    if os.path.exists(os.path.join(d, 'normal.webp')):
        n = _tex(nt, os.path.join(d, 'normal.webp'), 'Non-Color'); nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = .5
        nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = .5; m['role'] = 'wood'; m['lib'] = setname; m['xc_wood'] = cls; MATS[k] = m; return m

def M(k):
    if k in MATS: return MATS[k]
    if k in WOODLIB: return woodlib(k)
    if k.startswith('lib:'): return libmat(k)
    n, hx, me, ro, role = SPEC[k]
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*lin(hx), 1); b.inputs['Metallic'].default_value = me; b.inputs['Roughness'].default_value = ro
    m['role'] = role
    if role == 'wood': m['xc_wood'] = k
    MATS[k] = m; return m

def fabric(hx, kind='linen'):   # kunci kain: kind = linen | boucle | velvet | chenille | woven | pet ; kulit: leather('#hex')
    return 'lib:fabric-%s#%s@fabric' % (kind, hx.lstrip('#'))
def leather(hx, kind='faux'): return 'lib:leather-%s#%s@fabric' % (kind, hx.lstrip('#'))

# ---------------------------------------------------------------- mesh dasar
def uvbox(o, s=1.0):   # UV kotak dalam meter (sama dengan furniture.py) — tekstur kain/kayu tidak melar
    me = o.data
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    uv = me.uv_layers.active.data
    ex = [max(v.co[k] for v in me.vertices) - min(v.co[k] for v in me.vertices) for k in range(3)] if me.vertices else [1, 1, 1]
    for p in me.polygons:
        n = p.normal; ax = max(range(3), key=lambda k: abs(n[k])); a, b = [k for k in range(3) if k != ax]
        if ex[b] > ex[a]: a, b = b, a
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co; uv[li].uv = (co[a] / s, co[b] / s)

def _obj(me, mk, name='part', smooth=True, uv=True):
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    mt = M(mk); o.data.materials.append(mt)
    for p in o.data.polygons: p.use_smooth = smooth
    if uv: uvbox(o, mt.get('uvs', 1.0))
    PARTS.append(o); return o

def _apply(o, *names):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    for n in names: bpy.ops.object.modifier_apply(modifier=n)

def rbox(x0, x1, y0, y1, z0, z1, mk, r=.02, seg=4, name='rbox'):
    """Kotak bertepi bulat (rangka jok, lengan, plint, papan). Muka datar tetap rata; hanya lengkung yang halus."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = V(((x0 + x1) / 2 + v.co.x * (x1 - x0), (y0 + y1) / 2 + v.co.y * (y1 - y0), (z0 + z1) / 2 + v.co.z * (z1 - z0)))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = _obj(me, mk, name, smooth=False, uv=False)
    r = min(r, (x1 - x0) * .45, (y1 - y0) * .45, (z1 - z0) * .45)
    if r > .0005:
        md = o.modifiers.new('bv', 'BEVEL'); md.width = r; md.segments = seg; md.limit_method = 'NONE'; md.use_clamp_overlap = True; md.harden_normals = False
        _apply(o, 'bv')
    for p in o.data.polygons: p.use_smooth = max(abs(c) for c in p.normal) < .999
    uvbox(o, o.data.materials[0].get('uvs', 1.0)); return o

def lathe(prof, mk, seg=48, c=(0, 0, 0), name='lathe'):   # profil (r, z) diputar di sumbu Z (kaki bubut, kaki bulat, tutup)
    bm = bmesh.new(); rings = [[bm.verts.new((c[0] + r * math.cos(2 * math.pi * i / seg), c[1] + r * math.sin(2 * math.pi * i / seg), c[2] + z)) for i in range(seg)] for r, z in prof]
    for k in range(len(rings) - 1):
        for i in range(seg): bm.faces.new((rings[k][i], rings[k][(i + 1) % seg], rings[k + 1][(i + 1) % seg], rings[k + 1][i]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return _obj(me, mk, name, smooth=True)

def bar(a, b, t, mk, t2=None, r=.003):   # batang persegi a→b (rangka besi, kaki kotak miring)
    a, b = V(a), V(b); d = b - a; L = d.length; d.normalize(); up = V((0, 0, 1)) if abs(d.z) < .9 else V((1, 0, 0))
    n = d.cross(up).normalized(); s = d.cross(n); t2 = t2 or t
    bm = bmesh.new(); vs = [bm.verts.new(a + d * e + n * sw * t / 2 + s * st * t2 / 2) for e in (0, L) for sw, st in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for k in range(4): bm.faces.new((vs[k], vs[(k + 1) % 4], vs[4 + (k + 1) % 4], vs[4 + k]))
    bm.faces.new(vs[:4][::-1]); bm.faces.new(vs[4:]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if r: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=2, affect='EDGES')
    me = bpy.data.meshes.new('bar'); bm.to_mesh(me); bm.free(); o = _obj(me, mk, 'bar', smooth=False)
    for p in o.data.polygons: p.use_smooth = max(abs(c) for c in p.normal) < .999
    return o

def tube(pts, r, mk, seg=12, closed=False, name='tube'):   # pipa sepanjang titik (piping/welt, rangka pipa besi)
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = max(1, seg // 4); cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts): p.co = (q[0], q[1], q[2], 1)
    sp.use_cyclic_u = closed
    o = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.convert(target='MESH')
    o = bpy.context.active_object; o.data.materials.clear(); o.data.materials.append(M(mk))
    for p in o.data.polygons: p.use_smooth = True
    uvbox(o, M(mk).get('uvs', 1.0)); PARTS.append(o); return o

# ---------------------------------------------------------------- bantal: cloth pressure (Blender Guru, Couch Part 2)
def _grid_box(W, D, T, face):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(W, D, T), verts=bm.verts)
    for ax, L in ((0, W), (1, D), (2, T)):
        n = max(1, round(L / face))
        if n < 2: continue
        es = [e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co)[ax]) > 1e-6]
        bmesh.ops.subdivide_edges(bm, edges=es, cuts=n - 1, use_grid_fill=True)
    return bm

def cushion(x0, x1, y0, y1, z0, z1, mk, axis='z', P=5.0, bend=.5, face=.03, lean=0.0, piping=None, pipe_mk=None,
            keep=.35, start=.45, name='cushion', seed=0):
    """Bantal jok dari simulasi cloth pressure, lalu dipasang tepat di kotak (x0..z1).
    axis = arah tebal: 'z' bantal duduk / ottoman, 'y' bantal sandaran (tebal ke belakang), 'x' bantal lengan.
    P pressure (≈5 kain: kerut halus; 8–12 lebih bulat/padat; 3–4 longgar). bend 0,5 kain · 8–20 kulit (kerut besar, tepi tegas).
    lean (rad) memiringkan bantal sandaran ke belakang. piping: None | 'mid' (jahitan tengah) | 'box' (atas & bawah).
    keep: rasio decimate (anggaran segitiga web)."""
    sx, sy, sz = x1 - x0, y1 - y0, z1 - z0
    L = {'z': (sx, sy, sz), 'y': (sx, sz, sy), 'x': (sy, sz, sx)}[axis]   # (lebar, tinggi muka, tebal) di ruang lokal
    W, D, T = L
    bm = _grid_box(W, D, T * start, face)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    mt = M(mk); o.data.materials.append(mt); uvbox(o, mt.get('uvs', 1.0))           # UV sebelum cloth (Blender Guru)
    ss = o.modifiers.new('ss', 'SUBSURF'); ss.subdivision_type = 'SIMPLE'; ss.levels = 2; ss.render_levels = 2
    c = o.modifiers.new('cloth', 'CLOTH'); s = c.settings
    s.use_pressure = True; s.uniform_pressure_force = P; s.effector_weights.gravity = 0.0; s.bending_stiffness = bend; s.quality = 5
    sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = 150
    dg = None
    for f in range(1, 151):
        sc.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); ev = o.evaluated_get(dg)
        zs = [v.co.z for v in ev.data.vertices]
        if max(zs) - min(zs) >= T: break
    me2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
    o = bpy.data.objects.new(name, me2); bpy.context.collection.objects.link(o)
    # pasang tepat di ukuran jadi (simulasi sedikit melebar)
    bb = [min(v.co[k] for v in me2.vertices) for k in range(3)], [max(v.co[k] for v in me2.vertices) for k in range(3)]
    for v in me2.vertices:
        for k, tgt in enumerate((W, D, T)):
            lo, hi = bb[0][k], bb[1][k]; v.co[k] = (v.co[k] - (lo + hi) / 2) * (tgt / max(1e-6, hi - lo))
    if seed:   # variasi per bantal (≤ 1,5 mm, frekuensi rendah) agar bantal kembar tidak identik
        from mathutils import noise
        off = V((seed * 3.17, seed * 7.31, seed * 1.93)); amp = min(.0015, .04 * T)
        for v in me2.vertices:
            n = v.normal; v.co += n * (amp * noise.noise(v.co * 6.0 + off))
    pipes = []
    if piping:   # welt: potong permukaan pada tinggi jahitan → pipa mengikuti lekuk bantal
        lev = [0.0] if piping == 'mid' else [T * .5 - .012, -(T * .5 - .012)]
        for zz in lev: pipes += _slice_rings(me2, zz)
    if keep < 1:
        dm = o.modifiers.new('dm', 'DECIMATE'); dm.ratio = keep; dm.use_collapse_triangulate = False; _apply(o, 'dm')
    for p in o.data.polygons: p.use_smooth = True
    # orientasi: tebal lokal z → sumbu dunia
    rot = {'z': mathutils.Matrix.Identity(4), 'y': mathutils.Matrix.Rotation(math.pi / 2, 4, 'X'), 'x': mathutils.Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))}[axis]   # x: lokal (lebar→y, tinggi→z, tebal→x)
    tilt = mathutils.Matrix.Rotation(-lean, 4, 'X') if lean else mathutils.Matrix.Identity(4)
    loc = mathutils.Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    mw = loc @ tilt @ rot
    o.data.transform(mw); o.data.update(); PARTS.append(o)
    for ring in pipes:
        tube([mw @ V(p) for p in ring], .0035, pipe_mk or mk, closed=True, name=name + '_pipe')
    return o

def _slice_rings(me, zz):   # cincin potongan mesh pada bidang z = zz (urut) → daftar titik
    bm = bmesh.new(); bm.from_mesh(me)
    res = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, zz), plane_no=(0, 0, 1))
    cut = [e for e in res['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
    adj = {}
    for e in cut:
        a, b = e.verts; adj.setdefault(a, []).append(b); adj.setdefault(b, []).append(a)
    rings, seen = [], set()
    for v0 in adj:
        if v0 in seen: continue
        ring, prev, cur = [], None, v0
        while cur not in seen:
            seen.add(cur); ring.append(tuple(cur.co)); nx = [w for w in adj[cur] if w is not prev and w not in seen]
            if not nx: break
            prev, cur = cur, nx[0]
        if len(ring) > 8: rings.append(ring[::max(1, len(ring) // 160)])
    bm.free(); return rings

# ---------------------------------------------------------------- kaki (selalu masuk dari tepi badan)
def legs4(W, D, mk, kind='taper', h=.12, inset=.04, r=.02, z0=0.0, splay=0.0):
    """4 kaki di bawah badan W×D (tengah x=0, y=0), masuk `inset` dari tepi (aturan pemilik: 2–5 cm).
    kind: taper (kayu meruncing bulat) | round (silinder) | square (kotak meruncing) | block (blok rendah) | pin (logam ramping) | cone"""
    out = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = sx * (W / 2 - inset - r), sy * (D / 2 - inset - r)
            if kind == 'taper': prof = [(0, 0), (r * .62, 0), (r * .66, .004), (r * .98, h - .006), (r, h), (0, h)]
            elif kind == 'round': prof = [(0, 0), (r * .96, 0), (r, .003), (r, h), (0, h)]
            elif kind == 'pin': prof = [(0, 0), (r * .55, 0), (r * .6, .004), (r * .6, h - .01), (r, h), (0, h)]
            elif kind == 'cone': prof = [(0, 0), (r * .45, 0), (r * .5, .003), (r, h - .004), (r, h), (0, h)]
            elif kind in ('square', 'block'):
                t0 = r * (1.2 if kind == 'square' else 2) ; t1 = r * (2 if kind == 'square' else 2)
                o = rbox(cx - t0, cx + t0, cy - t0, cy + t0, z0, z0 + h, mk, r=.003, name='leg') if kind == 'block' else bar((cx, cy, z0), (cx + sx * splay, cy + sy * splay, z0 + h), t0 * 2, mk, r=.002)
                out.append(o); continue
            out.append(lathe([(a, b + z0) for a, b in prof], mk, seg=32, c=(cx, cy, 0), name='leg'))
    return out

# ---------------------------------------------------------------- akhir: gabung, anggaran, ekspor
def finish(pid, out, budget=90000):
    bpy.ops.object.select_all(action='DESELECT')
    for o in PARTS: o.select_set(True)
    bpy.context.view_layer.objects.active = PARTS[0]; bpy.ops.object.join(); ob = bpy.context.active_object; ob.name = pid
    tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    if tris > budget:
        dm = ob.modifiers.new('dm', 'DECIMATE'); dm.ratio = budget / tris; _apply(ob, 'dm')
        tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_apply=True, export_extras=True)
    return ob, tris

def review(ob, path, views=('front34', 'side', 'back34'), size=(760, 520)):
    """Gambar tinjau Workbench (bandingkan dengan foto toko): 3/4 depan seperti foto 01 xionco.shop, samping, 3/4 belakang."""
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'
    sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'MATERIAL'; sh.show_cavity = True; sh.cavity_type = 'BOTH'; sh.show_shadows = True
    sc.render.resolution_x, sc.render.resolution_y = size; sc.render.film_transparent = False
    cam = bpy.data.objects.get('rev_cam') or bpy.data.objects.new('rev_cam', bpy.data.cameras.new('rev_cam'))
    if cam.name not in sc.collection.objects: sc.collection.objects.link(cam)
    sc.camera = cam; cam.data.lens = 50
    dims = ob.dimensions; ctr = V((0, 0, dims.z * .42)); R = max(dims) * 1.9
    dirs = {'front34': V((-.62, -1, .42)), 'front': V((0, -1, .18)), 'side': V((1, -.08, .15)), 'back34': V((.7, 1, .45)), 'top': V((0, -.05, 1))}
    out = []
    for v in views:
        d = dirs[v].normalized(); cam.location = ctr + d * R; cam.rotation_euler = (ctr - cam.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = '%s-%s.png' % (path, v); bpy.ops.render.render(write_still=True); out.append(sc.render.filepath)
    return out
