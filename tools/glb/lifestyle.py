# EACH Lifestyle (14 barang kecil) dibangun ulang dari NOL mengikuti SEMUA foto xionco.shop (data/source/shop-img/<id>/).
# blender -b --factory-startup --python tools/glb/lifestyle.py -- <root situs> <id[|varian]|all> [...]
# Koordinat Blender (m): depan = -Y, atas = +Z, alas di z = 0, tengah di x = 0 (glTF: depan = +Z).
# Skill: xionco-furniture-3d, blender-hardsurface-modeling (profil ber-fillet, bevel, weighted normal, boolean EXACT),
# blender-pbr-materials (albedo sRGB 30-240, metallic biner, tekstur pustaka / peta normal butir), blender-asset-qa.
# Semua material role 'baked' (tidak ikut warna varian situs); tidak ada kain varian di produk ini.
# Helper disalin & diperluas dari furniture.py (lin, libmat, uvbox, box) - furniture.py sendiri tidak diubah.
import bpy, bmesh, sys, os, math, mathutils
import numpy as np
argv = sys.argv[sys.argv.index('--') + 1:]
root, which = argv[0], argv[1:]
V = mathutils.Vector
Mx = mathutils.Matrix
TEXDIR = os.path.join(os.path.abspath(root), 'assets', 'library', 'textures')

def lin(h):
    h = h.lstrip('#'); s = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in s)

# ---------------------------------------------------------------- material
# kunci: n nama, hx warna sRGB (diukur dari foto), me metalness (0/1), r roughness, lib set tekstur pustaka (albedo diwarnai ke hx),
# ctr kontras serat, nstr kuat normal, uvs ukuran ubin (m), grain peta normal butir prosedural (ukuran ubin m), trans transmisi,
# ior, coat, sheen, emit (hex, kuat), img gambar pola prosedural.
SPEC = {
    'pp':      dict(n='PP putih doff', hx='#e8e8e6', r=.5, grain=.03),
    'ppin':    dict(n='ember dalam hitam', hx='#202021', r=.3),
    'ppgl':    dict(n='pegangan ember hitam kilap', hx='#18181a', r=.12, coat=.5),
    'wood':    dict(n='kayu hanger (lib wood-ash)', hx='#c9a07c', lib='wood-ash', ctr=1.5, nstr=.35, r=.45, coat=.15, uvs=.3),
    'chrome':  dict(n='krom', hx='#dcdcdc', me=1, r=.12),
    'pbbody':  dict(n='soft-touch hitam powerbank', hx='#28292c', r=.55, grain=.025),
    'pbrib':   dict(n='karet rusuk powerbank', hx='#1f1f21', r=.7),
    'cable':   dict(n='kabel hitam', hx='#1f1f21', r=.45),
    'hole':    dict(n='rongga port', hx='#121212', r=.9),
    'steel':   dict(n='logam konektor', hx='#c8c9cb', me=1, r=.25),
    'ceramic': dict(n='keramik glasir putih', hx='#f3f3f1', r=.12, coat=.6),
    'biscuit': dict(n='kaki keramik tanpa glasir', hx='#e4ded3', r=.75),
    'rim':     dict(n='garis bibir mangkuk', hx='#2b2a33', r=.15, coat=.6),
    'sakura':  dict(n='glasir pola sakura', hx='#ffffff', r=.12, coat=.6, img='sakura', uvs=.09),
    'wave':    dict(n='glasir pola ombak', hx='#ffffff', r=.12, coat=.6, img='wave', uvs=.23),   # C123: busur ±3 cm (foto 05/08)
    'pillow':  dict(n='kain bantal katun putih', hx='#efede8', lib='fabric-linen', ctr=1.0, nstr=.5, r=.9, sheen=.3, uvs=.32),
    'piping':  dict(n='piping bantal', hx='#e9e7e2', lib='fabric-linen', nstr=.4, r=.85, sheen=.3, uvs=.32),
    'label':   dict(n='label hitam', hx='#202020', r=.6),
    'bdmatte': dict(n='hitam doff bidet', hx='#252527', r=.45, grain=.02),
    'bdgloss': dict(n='selang spiral hitam kilap', hx='#1c1c1e', r=.15, coat=.4),
    'bdface':  dict(n='muka semprot', hx='#2e2e30', r=.6),
    'btbody':  dict(n='badan botol hitam powder coat', hx='#1e1f21', r=.6, grain=.02),
    'btcap':   dict(n='tutup botol hitam', hx='#1c1d1f', r=.42),
    'led':     dict(n='cincin LED UVC biru', hx='#6cc4ff', r=.3, emit=('#2f9dff', 8.0)),
    'acryl':   dict(n='akrilik asap', hx='#4e4136', r=.06, alpha=.6),   # C122: di panggung hanya muka depan tergambar (culling) → satu lapis; .6 = asap seperti foto 01
    'bamboo':  dict(n='tutup bambu (lib wood-ash)', hx='#cca98a', lib='wood-ash', ctr=1.6, nstr=.3, r=.5, uvs=.25),
    'bambooe': dict(n='sisi tutup bambu', hx='#8e6a4a', lib='wood-ash', ctr=1.4, nstr=.3, r=.55, uvs=.25),
    'tissue':  dict(n='tumpukan tisu', hx='#dcdbd7', r=.92, img='tissue', uvs=.02),
    'tissuepf': dict(n='tisu', hx='#f1f1ef', r=.9),
    'pcwhite': dict(n='PC putih kilap', hx='#f0f0ee', r=.25, coat=.3),
    'pcgrey':  dict(n='panel abu port', hx='#c3c5c8', r=.4),
    'orange':  dict(n='lidah port oranye', hx='#c77a2e', r=.5),
    'umb':     dict(n='kain payung krem', hx='#e3dac8', lib='x-kain-fabric-062', ctr=.6, nstr=.4, r=.8, sheen=.2, uvs=.06),
    'umbrib':  dict(n='rangka payung hitam', hx='#1d1d1d', r=.5),
    'umbh':    dict(n='gagang payung krem karet', hx='#e8e0cf', r=.6, grain=.02),
    'btn':     dict(n='tombol buka-tutup', hx='#c4c8ce', r=.35),
    'btnmark': dict(n='tanda tombol', hx='#5a6170', r=.5),
    'trayw':   dict(n='PP putih tray', hx='#edece9', r=.45, grain=.03),
    'cup':     dict(n='keramik putih gelas', hx='#f2f2f0', r=.2, coat=.5),
    'cupin':   dict(n='keramik putih gelas (dalam)', hx='#f3f3f1', r=.1, coat=.7),
    'epw':     dict(n='plastik putih earphone', hx='#f1f1ef', r=.18, coat=.4),
    'eptip':   dict(n='silikon putih', hx='#ecebe9', r=.5),
    'epgrey':  dict(n='cincin abu', hx='#5c5c5e', r=.4),
    'epmesh':  dict(n='jaring hitam', hx='#1a1a1a', r=.8),
    'epcable': dict(n='kabel putih', hx='#efefed', r=.38),
}
MATS = {}; IMGS = {}
def srgb(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))

def np_image(name, rgba, srgb=True):
    n = rgba.shape[0]; im = bpy.data.images.new(name, rgba.shape[1], n, alpha=False)
    if not srgb: im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(rgba.astype(np.float32).ravel()); im.pack(); return im

def grain_img(sig=1.3, s=.35):
    """peta normal butir halus (powder coat / PP doff) - noise Gauss di FFT, bisa diubin (tileable)."""
    k = ('grain', sig, s)
    if k in IMGS: return IMGS[k]
    n = 512; rng = np.random.default_rng(7); h = rng.standard_normal((n, n))
    ky = np.fft.fftfreq(n)[:, None]; kx = np.fft.fftfreq(n)[None, :]
    h = np.real(np.fft.ifft2(np.fft.fft2(h) * np.exp(-(kx ** 2 + ky ** 2) * (2 * np.pi * sig) ** 2 / 2))); h /= h.std()
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2
    nx, ny, nz = -gx * s, -gy * s, np.ones_like(h); l = np.sqrt(nx ** 2 + ny ** 2 + nz ** 2)
    rgba = np.stack([nx / l * .5 + .5, ny / l * .5 + .5, nz / l * .5 + .5, np.ones_like(h)], -1)
    IMGS[k] = np_image('butir-normal', rgba, False); return IMGS[k]

NAVY, PAPER = np.array(srgb('#1d3152')), np.array(srgb('#edf1f6'))   # C123: tinta foto 05-07 median (30,48,72)   # pola disimpan sebagai sRGB
def sakura_img(n=1024, seed=5):
    """pola sakura biru (foto 06/07): bunga 5 kelopak bergaris navy di atas putih, rapat, celah navy; bisa diubin."""
    rng = np.random.default_rng(seed); ink = np.full((n, n), .3, np.float32); cs = []
    for _ in range(9000):
        R = rng.uniform(.04, .075) * n; c = rng.uniform(0, n, 2); ok = True
        for (c2, R2) in cs:
            d = np.abs(c - c2); d = np.minimum(d, n - d)
            if math.hypot(*d) < (R + R2) * .78: ok = False; break
        if ok: cs.append((c, R))
    for (c, R) in cs:
        m = int(R * 1.15) + 3; oy, ox = np.mgrid[-m:m + 1, -m:m + 1].astype(np.float32)
        iy = (int(c[1]) + np.arange(-m, m + 1)) % n; ix = (int(c[0]) + np.arange(-m, m + 1)) % n
        rho = np.hypot(ox, oy); th = np.arctan2(oy, ox) - rng.uniform(0, 2 * math.pi)
        cp = np.abs(np.cos(2.5 * th)); rp = R * (.58 + .42 * cp ** .55) * (1 - .16 * cp ** 60)   # kelopak + lekuk ujung
        w = max(3, R * .12); sub = ink[np.ix_(iy, ix)]
        inside = rho < rp; sub[inside] = .06
        sub[np.abs(rho - rp) < w] = 1.0                                                      # garis tepi kelopak
        sep = inside & (np.abs(np.sin(2.5 * th)) < .5 * w / np.maximum(rho, 1) * 2.5) & (np.abs(np.sin(2.5 * th + math.pi / 2)) > .9) & (rho > R * .2)
        sub[sep & (np.abs(np.cos(2.5 * th)) < .25)] = .9                                   # garis antar kelopak
        sub[np.abs(rho - R * .14) < w * .8] = 1.0                                           # putik
        for k in range(5):
            a = 2 * math.pi * k / 5 + .63; px, py = math.cos(a) * R * .3, math.sin(a) * R * .3
            sub[np.hypot(ox - px, oy - py) < w * 1.1] = 1.0
        ink[np.ix_(iy, ix)] = sub
    col = PAPER[None, None, :] * (1 - ink[..., None]) + NAVY[None, None, :] * ink[..., None]
    return np.concatenate([col, np.ones((n, n, 1))], -1)

def wave_img(n=1024, k=4):
    """pola ombak seigaiha biru (foto 05/08): sisik busur konsentris navy; periode = ubin."""
    R = n / (2 * k); ys, xs = np.mgrid[0:n, 0:n].astype(np.float32); ink = np.zeros((n, n), np.float32); best = np.full((n, n), -1e9)
    rows = int(n / (R / 2)) + 4
    for j in range(-2, rows):
        cy = j * R / 2; off = (j % 2) * R
        for i in range(-1, k + 2):
            cx = i * 2 * R + off
            for dy in (-n, 0, n):
                d = np.hypot(xs - cx, ys - (cy + dy)); inside = d < R * .98
                sel = inside & ((cy + dy) > best); best[sel] = cy + dy
                fr = (d / (R / 6.5)) % 1.0; ink[sel] = ((fr < .34) | (d < R * .14) | (d > R * .93))[sel].astype(np.float32)
    col = PAPER[None, None, :] * (1 - ink[..., None]) + NAVY[None, None, :] * ink[..., None]
    return np.concatenate([col, np.ones((n, n, 1))], -1)

def tissue_img(n=256, lines=14, hx='#e6e6e3'):
    """garis tepi lembar tisu bertumpuk: baris mendatar (sepanjang U), terang/gelap acak halus; satu ubin = lines lembar."""
    rng = np.random.default_rng(3); c = np.array(srgb(hx)); v = np.ones(n, np.float32)
    per = n / lines
    for k in range(lines):
        y0 = int(k * per); v[y0:y0 + 2] = .78 + .08 * rng.random(); v[y0 + 2:int((k + 1) * per)] = 1.0 - .04 * rng.random()
    img = np.repeat(v[:, None], n, 1)[..., None] * c[None, None, :]
    return np.concatenate([img, np.ones((n, n, 1))], -1)

def tex_node(nt, im):
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; return t

def M(k):
    if k in MATS: return MATS[k]
    s = SPEC[k]; m = bpy.data.materials.new(s['n']); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Metallic'].default_value = s.get('me', 0); b.inputs['Roughness'].default_value = s.get('r', .5)
    b.inputs['Base Color'].default_value = (*lin(s['hx']), 1)
    nrm = None
    if 'lib' in s:
        d = os.path.join(TEXDIR, s['lib'])
        a = bpy.data.images.load(os.path.join(d, 'albedo.webp'))
        px = np.empty(len(a.pixels), dtype=np.float32); a.pixels.foreach_get(px); px = px.reshape(-1, 4); mu = px[:, :3].mean(0)
        px[:, :3] = mu + (px[:, :3] - mu) * s.get('ctr', 1.0)
        px[:, :3] = np.clip(px[:, :3] * (np.array(srgb(s['hx']), dtype=np.float32) / np.maximum(mu, 1e-3)), 0, 1)   # piksel gambar byte = nilai sRGB
        im2 = bpy.data.images.new(s['lib'] + '-' + k, a.size[0], a.size[1]); im2.pixels.foreach_set(px.ravel()); im2.pack()
        nt.links.new(tex_node(nt, im2).outputs['Color'], b.inputs['Base Color'])
        if os.path.exists(os.path.join(d, 'normal.webp')):
            nrm = bpy.data.images.load(os.path.join(d, 'normal.webp')); nrm.colorspace_settings.name = 'Non-Color'
    if 'img' in s:
        key = ('img', s['img'])
        if key not in IMGS: IMGS[key] = np_image('pola-' + s['img'], {'sakura': sakura_img, 'wave': wave_img, 'tissue': tissue_img}[s['img']]())
        nt.links.new(tex_node(nt, IMGS[key]).outputs['Color'], b.inputs['Base Color'])
    if s.get('grain') and nrm is None: nrm = grain_img()
    if nrm is not None:
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = s.get('nstr', .5)
        nt.links.new(tex_node(nt, nrm).outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    if s.get('alpha'):   # alpha blend (glTF BLEND -> three: transparent, depthWrite off), satu sisi
        b.inputs['Alpha'].default_value = s['alpha']
        try: m.surface_render_method = 'BLENDED'
        except Exception: m.blend_method = 'BLEND'
    if s.get('trans'):
        b.inputs['Transmission Weight'].default_value = s['trans']; b.inputs['IOR'].default_value = s.get('ior', 1.5)
    if s.get('coat'): b.inputs['Coat Weight'].default_value = s['coat']; b.inputs['Coat Roughness'].default_value = .08
    if s.get('sheen'): b.inputs['Sheen Weight'].default_value = s['sheen']; b.inputs['Sheen Roughness'].default_value = .6
    if s.get('emit'): b.inputs['Emission Color'].default_value = (*lin(s['emit'][0]), 1); b.inputs['Emission Strength'].default_value = s['emit'][1]
    m.use_backface_culling = not s.get('trans')   # satu sisi (akrilik alpha juga satu sisi: 4 permukaan = asap berlapis) (doubleSided hanya untuk akrilik transparan)
    m['role'] = 'baked'
    if 'lib' in s: m['lib'] = s['lib']
    m['uvs'] = s.get('uvs', s.get('grain', 1.0)); MATS[k] = m; return m

# ---------------------------------------------------------------- geometri dasar
PARTS = []
def uvbox(o):
    """UV kotak dalam meter / ukuran ubin material tiap muka; U mengikuti sisi terpanjang potongan."""
    me = o.data
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    uv = me.uv_layers.active.data
    ex = [max(v.co[k] for v in me.vertices) - min(v.co[k] for v in me.vertices) for k in range(3)] if me.vertices else [1, 1, 1]
    for p in me.polygons:
        s = me.materials[p.material_index].get('uvs', 1.0) if me.materials else 1.0
        n = p.normal; ax = max(range(3), key=lambda k: abs(n[k])); a, b = [k for k in range(3) if k != ax]
        if ex[b] > ex[a]: a, b = b, a
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co; uv[li].uv = (co[a] / s, co[b] / s)
def uv_cyl(o, c=(0, 0)):
    """UV silinder (kain payung): U = busur keliling, V = tinggi, dalam satuan ubin."""
    me = o.data
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    uv = me.uv_layers.active.data
    for p in me.polygons:
        s = me.materials[p.material_index].get('uvs', 1.0); cen = p.center; a0 = math.atan2(cen.y - c[1], cen.x - c[0])
        if abs(p.normal.z) > .7 or math.hypot(cen.x - c[0], cen.y - c[1]) < .004:   # muka datar / dekat kutub: proyeksi atas
            for li in p.loop_indices:
                co = me.vertices[me.loops[li].vertex_index].co; uv[li].uv = (co.x / s, co.y / s)
            continue
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co; a = math.atan2(co.y - c[1], co.x - c[0])
            while a - a0 > math.pi: a -= 2 * math.pi
            while a0 - a > math.pi: a += 2 * math.pi
            uv[li].uv = (a * .034 / s, co.z / s)
def sharpen(o, ang=35, wn=True):
    """hard-surface: muka halus, tepi > ang derajat tajam, Weighted Normal (luas muka, keep sharp) -> bidang datar tanpa gradasi."""
    me = o.data
    for p in me.polygons: p.use_smooth = True
    bm = bmesh.new(); bm.from_mesh(me); sh_ = [e.index for e in bm.edges if (not e.is_manifold) or e.calc_face_angle(0) > math.radians(ang)]; bm.free()
    sh = me.attributes.get('sharp_edge') or me.attributes.new('sharp_edge', 'BOOLEAN', 'EDGE')
    for i in sh_: sh.data[i].value = True
    if wn:
        md = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); md.mode = 'FACE_AREA'; md.keep_sharp = True; md.weight = 50
        apply_mod(o, 'wn')
def apply_mod(o, name):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=name)
def clean_tris(bm):
    """asset-qa: ngon -> segitiga (BEAUTY), lalu segitiga luas-nol (titik kolinear) diputar tepinya sampai hilang."""
    ng = [f for f in bm.faces if len(f.verts) > 4]
    if ng: bmesh.ops.triangulate(bm, faces=ng, quad_method='BEAUTY', ngon_method='EAR_CLIP')
    for _ in range(6):
        bad = [f for f in bm.faces if len(f.verts) == 3 and f.calc_area() < 1e-9]
        if not bad: break
        for f in bad:
            if not f.is_valid: continue
            e = max(f.edges, key=lambda e: e.calc_length())
            if len(e.link_faces) != 2: continue
            o_ = [g for g in e.link_faces if g != f][0]; nref = o_.normal.copy()
            if nref.length < .5: continue
            try: e2 = bmesh.utils.edge_rotate(e, True)
            except Exception: e2 = None
            if e2 is not None and any(g.normal.dot(nref) < .9 for g in e2.link_faces):   # putaran membalik/melipat segitiga -> batalkan
                try: bmesh.utils.edge_rotate(e2, False)
                except Exception: pass
def obj(bm, mks, name='part', xf=None, uv=uvbox, ang=35, wn=True, fin=True, recalc=True, clean=True):
    if xf is not None: bmesh.ops.transform(bm, matrix=xf, verts=bm.verts[:])
    if clean: clean_tris(bm)   # teks milimeter: segitiga sah < 1e-9 m² -> jangan dirapikan
    if recalc: bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    for k in (mks if isinstance(mks, (list, tuple)) else [mks]): o.data.materials.append(M(k))
    if uv: uv(o)
    if fin: sharpen(o, ang, wn)
    PARTS.append(o); return o
def cut(o, cutters, ang=35, uv=uvbox, ddist=2e-5):
    """potong o dengan [(bmesh, material)] - Boolean EXACT, material pemotong ditransfer ke dinding potongan."""
    for bm, mk in cutters:
        me = bpy.data.meshes.new('pemotong'); bm.to_mesh(me); bm.free(); ct = bpy.data.objects.new('pemotong', me); bpy.context.collection.objects.link(ct)
        ct.data.materials.append(M(mk))
        md = o.modifiers.new('potong', 'BOOLEAN'); md.object = ct; md.operation = 'DIFFERENCE'; md.solver = 'EXACT'; md.material_mode = 'TRANSFER'
        apply_mod(o, 'potong'); bpy.data.objects.remove(ct, do_unlink=True)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.dissolve_degenerate(bm, dist=ddist, edges=bm.edges[:]); clean_tris(bm); bm.to_mesh(o.data); bm.free()
    if uv: uv(o)
    sharpen(o, ang)

def earclip(pts):
    """triangulasi poligon sederhana (2D) dengan ear clipping; tiap langkah pilih telinga bersudut minimum terbesar (hindari serpih)."""
    idx = list(range(len(pts))); P_ = [V((x, y)) for x, y in pts]
    if sum(P_[i].x * P_[(i + 1) % len(P_)].y - P_[(i + 1) % len(P_)].x * P_[i].y for i in idx) < 0: idx.reverse()   # CCW
    def cross(o, a, b): return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
    def inside(p, a, b, c): return cross(a, b, p) > 1e-14 and cross(b, c, p) > 1e-14 and cross(c, a, p) > 1e-14
    def qual(a, b, c):
        ang = []
        for u, v, w in ((a, b, c), (b, c, a), (c, a, b)):
            d1, d2 = v - u, w - u; ang.append(math.acos(max(-1, min(1, d1.dot(d2) / max(d1.length * d2.length, 1e-12)))))
        return min(ang)
    out = []
    while len(idx) > 3:
        best = None; m = len(idx)
        for t in range(m):
            i0, i1, i2 = idx[t - 1], idx[t], idx[(t + 1) % m]; a, b, c = P_[i0], P_[i1], P_[i2]
            if cross(a, b, c) <= 1e-14: continue
            if any(inside(P_[j], a, b, c) for j in idx if j not in (i0, i1, i2)): continue
            q = qual(a, b, c)
            if best is None or q > best[0]: best = (q, t)
        if best is None: break
        t = best[1]; out.append((idx[t - 1], idx[t], idx[(t + 1) % len(idx)])); idx.pop(t)
    if len(idx) == 3: out.append(tuple(idx))
    return out
def fillet(pts, n=6, closed=False):
    """pts: [(x, y, rad, mk)] -> polyline dengan sudut dibulatkan rad (busur n segmen); mk = material ruas mulai titik ini."""
    out = []; N = len(pts)
    for i in range(N):
        x, y, r, mk = pts[i]
        if (not closed and (i == 0 or i == N - 1)) or r <= 0: out.append((x, y, mk)); continue
        p0 = V((pts[i - 1][0], pts[i - 1][1])); p1 = V((x, y)); p2 = V((pts[(i + 1) % N][0], pts[(i + 1) % N][1]))
        d1 = (p0 - p1); d2 = (p2 - p1); L1, L2 = d1.length, d2.length; d1.normalize(); d2.normalize()
        ang = math.acos(max(-1, min(1, d1.dot(d2))))
        if ang > math.pi - 1e-3: out.append((x, y, mk)); continue
        t = r / math.tan(ang / 2); t = min(t, .49 * L1, .49 * L2); r = t * math.tan(ang / 2)
        a = p1 + d1 * t; b = p1 + d2 * t; c = p1 + (d1 + d2).normalized() * (r / math.sin(ang / 2))
        a0 = math.atan2(a.y - c.y, a.x - c.x); a1 = math.atan2(b.y - c.y, b.x - c.x); da = a1 - a0
        while da > math.pi: da -= 2 * math.pi
        while da < -math.pi: da += 2 * math.pi
        for k in range(n + 1):
            aa = a0 + da * k / n; out.append((c.x + r * math.cos(aa), c.y + r * math.sin(aa), mk))
    ded = [out[0]]   # buang titik nyaris kembar (ujung busur yang bertemu) -> tanpa muka degeneratif
    for q in out[1:]:
        if math.hypot(q[0] - ded[-1][0], q[1] - ded[-1][1]) > 1.5e-4: ded.append(q)
    if closed and len(ded) > 2 and math.hypot(ded[0][0] - ded[-1][0], ded[0][1] - ded[-1][1]) < 1.5e-4: ded.pop()
    return ded

def densify(prof, maxlen):
    """sisipkan titik pada ruas profil yang panjang (agar deformasi rusuk & UV pola punya cincin cukup)."""
    out = []
    for a, b in zip(prof, prof[1:]):
        n = max(1, int(math.ceil(math.hypot(b[0] - a[0], b[1] - a[1]) / maxlen)))
        out += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, a[2]) for k in range(n)]
    return out + [prof[-1]]
def revolve(prof, seg=96, c=(0, 0, 0), mod=None, fmat=None, loop=False, name='lathe', xf=None, uv=uvbox, ang=35, wn=True, caps=True):
    """lathe multi-material: prof [(r, z, mk)] (mk = ruas mulai titik ini); r = 0 -> satu titik kutub (tanpa muka degeneratif).
    mod(r, z, th, k) -> (r, z) deformasi (rusuk, lipatan); fmat(i, k, mk) -> mk per muka; loop: profil tertutup (cincin)."""
    bm = bmesh.new(); rings = []
    for k, (r, z, mk) in enumerate(prof):
        if r < 1e-7: rings.append([bm.verts.new((c[0], c[1], c[2] + z))]); continue
        ring = []
        for i in range(seg):
            th = 2 * math.pi * i / seg; rr, zz = mod(r, z, th, k) if mod else (r, z)
            ring.append(bm.verts.new((c[0] + rr * math.cos(th), c[1] + rr * math.sin(th), c[2] + zz)))
        rings.append(ring)
    mats = []
    def mi(key):
        if key not in mats: mats.append(key)
        return mats.index(key)
    pairs = [(k, k + 1) for k in range(len(rings) - 1)] + ([(len(rings) - 1, 0)] if loop else [])
    for ka, kb in pairs:
        a, b = rings[ka], rings[kb]; mk = prof[ka][2]
        for i in range(seg):
            j = (i + 1) % seg; key = fmat(i, ka, mk) if fmat else mk
            if len(a) == 1: f = bm.faces.new((a[0], b[j], b[i]))
            elif len(b) == 1: f = bm.faces.new((a[i], a[j], b[0]))
            else: f = bm.faces.new((a[i], a[j], b[j], b[i]))
            f.material_index = mi(key)
    if not loop and caps:
        for rg, mk in ((rings[0], prof[0][2]), (rings[-1], prof[-2][2])):
            if len(rg) > 2: f = bm.faces.new(rg); f.material_index = mi(mk)
    return obj(bm, mats, name, xf=xf, uv=uv, ang=ang, wn=wn)

def rring(w, d, r, nc=8, ns=(6, 4)):
    """titik persegi panjang bersudut bulat (CCW), jumlah titik tetap untuk loft."""
    r = max(.0002, min(r, w / 2 - .0002, d / 2 - .0002)); pts = []
    cs = [(w / 2 - r, d / 2 - r, 0), (-w / 2 + r, d / 2 - r, 90), (-w / 2 + r, -d / 2 + r, 180), (w / 2 - r, -d / 2 + r, 270)]
    for ci, (cx, cy, a0) in enumerate(cs):
        for k in range(nc + 1):
            a = math.radians(a0 + 90 * k / nc); pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
        nx_, ny_, a1 = cs[(ci + 1) % 4]; a1 = math.radians(a1); q = (nx_ + r * math.cos(a1), ny_ + r * math.sin(a1)); p = pts[-1]
        n = ns[0] if ci % 2 == 0 else ns[1]
        for k in range(1, n): t = k / n; pts.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
    return pts
def loft(rings, mks, name='loft', xf=None, cap0=True, cap1=True, uv=uvbox, ang=35, wn=True, fin=True, offs=(0, 0)):
    """rings: [(pts2d, z, mk)] -> permukaan loft; tutup ngon datar di ujung (cap)."""
    bm = bmesh.new(); vs = [[bm.verts.new((offs[0] + x, offs[1] + y, z)) for x, y in p] for p, z, _ in rings]; n = len(vs[0])
    mk_ = list(dict.fromkeys(m for _, _, m in rings)); mi = {m: i for i, m in enumerate(mk_)}
    for k in range(len(vs) - 1):
        a, b = vs[k], vs[k + 1]
        for i in range(n):
            j = (i + 1) % n; f = bm.faces.new((a[i], a[j], b[j], b[i])); f.material_index = mi[rings[k][2]]
    for on, rg, m_, rev in ((cap0, vs[0], rings[0][2], True), (cap1, vs[-1], rings[-2][2], False)):   # tutup = kipas dari pusat (cincin cembung, tanpa segitiga kolinear)
        if not on: continue
        cc = bm.verts.new(sum((v.co for v in rg), V((0, 0, 0))) / len(rg))
        for i in range(n):
            j = (i + 1) % n; f = bm.faces.new((rg[j], rg[i], cc) if rev else (rg[i], rg[j], cc)); f.material_index = mi[m_]
    return obj(bm, mk_, name, xf=xf, uv=uv, ang=ang, wn=wn, fin=fin)
def rbox(w, d, h, rc, re, mk, xf=None, nc=8, ne=4, ns=(4, 4), z0=0.0, name='rbox', fin=True):
    """kotak sudut bulat: sudut denah rc (tepi tegak), tepi atas/bawah re; tanpa bevel bmesh (loft cincin)."""
    rings = []
    for k in range(ne + 1):
        ph = math.pi / 2 * k / ne; ins = re * (1 - math.sin(ph)); rings.append((rring(w - 2 * ins, d - 2 * ins, rc - ins, nc, ns), z0 + re * (1 - math.cos(ph)), mk))
    for k in range(ne + 1):
        ph = math.pi / 2 * k / ne; ins = re * (1 - math.cos(ph)); rings.append((rring(w - 2 * ins, d - 2 * ins, rc - ins, nc, ns), z0 + h - re + re * math.sin(ph), mk))
    return loft(rings, [mk], name, xf=xf, fin=fin)
def T(x=0, y=0, z=0): return Mx.Translation((x, y, z))
def R(deg, ax): return Mx.Rotation(math.radians(deg), 4, ax)

def frames(pts, up=None):
    """bingkai parallel-transport (tanpa puntiran) sepanjang titik."""
    n = len(pts); Tg = [(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized() for i in range(n)]
    u = up if up is not None else (V((0, 0, 1)) if abs(Tg[0].z) < .9 else V((1, 0, 0)))
    N = (u - Tg[0] * u.dot(Tg[0])).normalized(); out = []
    for i in range(n):
        if i:
            N = Tg[i - 1].rotation_difference(Tg[i]) @ N; N = (N - Tg[i] * N.dot(Tg[i])).normalized()
        out.append((Tg[i], N, Tg[i].cross(N)))
    return out
def tube(pts, r, mk, seg=12, rs=None, sx=1.0, sy=1.0, up=None, name='tube', caps=True, ang=60, closed=False):
    """tabung sepanjang titik (bingkai parallel-transport); rs: jari-jari per titik; sx/sy: penampang elips (pita kabel pipih)."""
    pts = [V(p) for p in pts]; fr = frames(pts, up); bm = bmesh.new(); rings = []
    for i, p in enumerate(pts):
        t, nn, bb = fr[i]; rr = rs[i] if rs else r
        rings.append([bm.verts.new(p + (nn * math.cos(2 * math.pi * k / seg) * sx + bb * math.sin(2 * math.pi * k / seg) * sy) * rr) for k in range(seg)])
    for i in range(len(rings) - (0 if closed else 1)):
        a_, b_ = rings[i], rings[(i + 1) % len(rings)]
        if closed and i == len(rings) - 1:   # loop tertutup: sambung ke cincin pertama dengan geser fase terdekat (tanpa puntiran)
            off = min(range(seg), key=lambda o: sum((a_[k].co - b_[(k + o) % seg].co).length for k in range(seg))); b_ = b_[off:] + b_[:off]
        for k in range(seg): bm.faces.new((a_[k], a_[(k + 1) % seg], b_[(k + 1) % seg], b_[k]))
    if caps and not closed: bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    return obj(bm, mk, name, ang=ang)
def cyl_bm(x0, x1, r, seg=32, axis='X', c=(0, 0)):
    """bmesh silinder (untuk pemotong boolean)."""
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=x1 - x0)
    for v in bm.verts:
        a, b, z = v.co.x, v.co.y, v.co.z + (x0 + x1) / 2
        v.co = V((z, c[0] + a, c[1] + b)) if axis == 'X' else (V((c[0] + a, z, c[1] + b)) if axis == 'Y' else V((c[0] + a, c[1] + b, z)))
    return bm
def stadium_bm(w, h, x0, x1, cy, cz, n=12, axis='X'):
    """prisma stadion (lubang pegangan / celah tisu): lebar w, tinggi h, sepanjang sumbu."""
    bm = bmesh.new(); r = min(w, h) / 2; L = max(w, h) / 2 - r; pts = []
    for k in range(n + 1): a = -math.pi / 2 + math.pi * k / n; pts.append((L + r * math.cos(a), r * math.sin(a)))
    for k in range(n + 1): a = math.pi / 2 + math.pi * k / n; pts.append((-L + r * math.cos(a), r * math.sin(a)))
    def P(u, v, s): return (s, cy + u, cz + v) if axis == 'X' else (cy + u, cz + v, s)   # X: u=y v=z ; Z: u=x v=y
    if w < h: pts = [(b, a) for a, b in pts]
    va = [bm.verts.new(P(u, v, x0)) for u, v in pts]; vb = [bm.verts.new(P(u, v, x1)) for u, v in pts]
    for i in range(len(pts)): j = (i + 1) % len(pts); bm.faces.new((va[i], va[j], vb[j], vb[i]))
    bm.faces.new(va[::-1]); bm.faces.new(vb); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return bm

# ================================================================ 1 · TRASH BIN · Ø24,4 x 30 (badan PP putih doff tirus + ember dalam hitam)
# Foto 01-06: silinder tirus (bawah lebih kecil), bidang atas rata lebar dengan bukaan bulat ±63 % diameter, bibir tumpul,
# ember hitam di dalam (bibir ember tampak di bukaan), dasar bercincin kaki mundur.
def trash_bin():
    """C123 (28 Nov): spesifikasi toko Ø250 bawah · Ø235 atas · T 280, tetapi foto 01/02 (diukur) T/Ø maks = 1,25-1,30 -> rasio foto
    dipakai: Ø236 maks · Ø223 atas · T 295 (selisih ±5 % ke spesifikasi). Foto 02: lebar atas/bawah 0,945, lebar maks ±9 % di atas
    alas lalu melengkung masuk (r ±2 cm); foto 03/06: bukaan Ø 0,62 x atas, bidang atas melandai ke bukaan (corong ±5 mm),
    tepi luar bulat r ±9 mm; dalam ember hitam kilap + pegangan di belakang; foto 05: alas hitam tipis di bawah badan putih."""
    H, Rt, Rb, ro = .295, .1115, .118, .069
    shell = fillet([(0, .0035, 0, 'pp'), (.088, .0035, .0, 'pp'), (.1195, .0035, .014, 'pp'), (Rb - .0004, .017, .02, 'pp'), (Rt, H, .009, 'pp'),
                    (ro + .006, H - .0055, .006, 'pp'), (ro, H - .0075, .0035, 'pp'), (ro, H - .026, .0015, 'pp'), (ro + .004, H - .026, .0015, 'pp'),
                    (ro + .004, H - .012, .0, 'pp'), (.103, H - .012, .004, 'pp'), (.1095, .025, .015, 'pp'), (.105, .012, .005, 'pp'), (.088, .012, 0, 'pp'), (0, .012, 0, 'pp')], 8)
    revolve(shell, 128, name='badan')
    revolve(fillet([(0, 0, 0, 'ppin'), (.0905, 0, .0015, 'ppin'), (.091, .0045, .001, 'ppin'), (.086, .0045, 0, 'ppin')], 3), 128, name='alas', caps=False)   # cincin terbuka: tepi atas tersembunyi di dalam alas badan   # alas hitam (foto 05)
    # ember dalam hitam kilap: Ø195 bawah -> Ø220 atas (spesifikasi), bibir tepat di bawah bidang atas
    bucket = fillet([(0, .016, 0, 'ppin'), (.0905, .016, .008, 'ppin'), (.1012, H - .016, .002, 'ppin'), (.1027, H - .0135, .001, 'ppin'),
                     (.0987, H - .0135, .001, 'ppin'), (.0977, H - .017, .0, 'ppin'), (.0875, .0185, .008, 'ppin'), (0, .0185, 0, 'ppin')], 6)
    revolve(bucket, 128, name='ember')
    # pegangan ember (foto 01/06: tab hitam kilap tampak di belakang bukaan) - pita lengkung pada dinding dalam ember
    bm = bmesh.new(); ring = []
    for zz in (H - .052, H - .03):
        row = []
        for k in range(13):
            a = math.radians(90 - 26 + 52 * k / 12); rr = .0945 - .0045 * math.cos(math.radians(52 * k / 12 - 26)) ** 8
            row.append((rr, a, zz))
        ring.append(row)
    vs = [[bm.verts.new((rr * math.cos(a), rr * math.sin(a), zz)) for rr, a, zz in row] for row in ring]
    vi = [[bm.verts.new(((rr + .004) * math.cos(a), (rr + .004) * math.sin(a), zz)) for rr, a, zz in row] for row in ring]
    for k in range(12):
        bm.faces.new((vs[0][k], vs[0][k + 1], vs[1][k + 1], vs[1][k])); bm.faces.new((vi[0][k + 1], vi[0][k], vi[1][k], vi[1][k + 1]))
        bm.faces.new((vs[0][k + 1], vs[0][k], vi[0][k], vi[0][k + 1])); bm.faces.new((vs[1][k], vs[1][k + 1], vi[1][k + 1], vi[1][k]))
    for k in (0, 12): bm.faces.new((vs[0][k], vs[1][k], vi[1][k], vi[0][k]))
    obj(bm, 'ppgl', 'pegangan', ang=40)

# ================================================================ 2 · CLOTHES HANGER · 44,5 x 1,3 x 25,5 (kayu + kait krom + palang)
# Foto 02/05/06: dua lengan papan (sambungan di tengah, serat per lengan), takik di atas dekat ujung, ujung membulat turun memegang
# palang bulat Ø1,2; kait kawat krom Ø3,6 mm dengan ring di puncak.
def hanger():
    # C123: spesifikasi tinggi 22 cm, foto 06 (3/4, elevasi ±15 deg): kait 0,29 tinggi total, papan lengan 3,5 cm di puncak -> 2,2 cm di ujung
    # -> badan (lengan + palang) diskalakan tegak KZ = 0,85 (total 25,8 -> 23 cm; papan 4,7 -> 4,0 cm), kait tetap.
    KZ = .85
    # C123 ulang (pemilik 5 Des: "seharusnya ada leher di kayunya"): foto 05/06 = tepi atas lengan naik cekung lalu membulat ke puncak
    # (leher ±2,7 cm di atas garis bahu, dasar ±10 cm, puncak kubah membulat), tepi bawah tetap lurus ke sudut dalam -> papan di tengah ±6,5 cm.
    # Garis bahu diturunkan 1,4 cm agar tinggi total tetap ±24 cm (spesifikasi 22).
    th = .0135; a = .02; zarm = lambda x: .171 - .131 * ((math.sqrt(x * x + a * a) - a) / (math.sqrt(.22 ** 2 + a * a) - a)) ** 1.2   # bahu cembung
    def neck(x):   # lonceng kosinus: puncak kubah lebar (R ±1,6 cm), sisi cekung landai ke bahu, tanpa tekukan
        u = min(1, abs(x) / .05); return .032 * (1 + math.cos(math.pi * u)) / 2
    zt = lambda x: zarm(x) + neck(x)
    zb = lambda x: zarm(x) - (.047 - .016 * x / .2)
    for s in (1, -1):
        P = [(.0002, zb(0) + .002, 0, 'w'), (.0002, zt(0), 0, 'w')]
        for k in range(1, 29):
            x = .154 * (k / 28) ** 1.5; P.append((x, zt(x), .0, 'w'))   # rapat di leher
        dz = -.0052   # takik trapesium di tepi atas (bibir bulat r 4,5 mm > pembulatan tepi 2,2 mm -> cincin offset tanpa lipatan)
        P += [(.1578, zt(.1578), .0045, 'w'), (.1625, zt(.1625) + dz, .0025, 'w'), (.1695, zt(.1695) + dz, .0025, 'w'), (.1742, zt(.1742), .0045, 'w')]
        P += [(.185, zt(.185), 0, 'w'), (.2005, zt(.2005), .008, 'w'), (.2225, .036, .006, 'w'), (.2225, .008, .007, 'w'), (.214, .0015, .005, 'w'),
              (.193, .0015, .005, 'w'), (.184, zb(.184), .01, 'w')]
        for k in range(1, 12):
            x = .184 * (1 - k / 12); P.append((x, zb(x), 0, 'w'))
        P = fillet(P, 6, closed=True)
        # papan lengan bertepi bulat r 2,2 mm: cincin offset (bukan bevel bmesh -> tanpa muka degeneratif); sambungan tengah tetap rata
        n = len(P); Q = [V((x, z)) for x, z, _ in P]; rr = .0022; ns = 4
        en = [(lambda t: V((-t.y, t.x)))((Q[(i + 1) % n] - Q[i]).normalized()) for i in range(n)]   # normal luar tiap ruas
        nv = []
        for i in range(n):
            e1, e2 = en[i - 1], en[i]
            if Q[i].x < .001:   # titik sambungan: geser hanya tegak, sejajar ruas bukan-sambungan
                eo = e2 if abs(e2.x) < .9 else e1; nv.append(V((0, math.copysign(1, eo.y))) / max(.3, abs(eo.y))); continue
            m_ = (e1 + e2).normalized(); nv.append(m_ / max(.45, m_.dot(e1)))
        rings = []
        for side in (-1, 1):
            for j in (range(ns + 1) if side < 0 else range(ns, -1, -1)):
                ph = math.pi / 2 * j / ns; ins = rr * (1 - math.sin(ph)); y = side * (th / 2 - rr * (1 - math.cos(ph)))
                rings.append([(s * (Q[i].x - nv[i].x * ins), y, Q[i].y - nv[i].y * ins) for i in range(n)])
        bm = bmesh.new(); vs = [[bm.verts.new(p_) for p_ in rg] for rg in rings]
        for k in range(len(vs) - 1):
            for i in range(n): j = (i + 1) % n; bm.faces.new((vs[k][i], vs[k][j], vs[k + 1][j], vs[k + 1][i]))
        tri = earclip([(p_[0], p_[2]) for p_ in rings[0]])   # tutup: ear clipping sendiri (segitiga tanpa lipatan/serpih)
        for i, j, k in tri: bm.faces.new((vs[0][i], vs[0][j], vs[0][k])); bm.faces.new((vs[-1][k], vs[-1][j], vs[-1][i]))
        d = V((.2, 0, (zarm(.2) - zarm(0)) * KZ)).normalized()
        def uvarm(o, d=V((s * d.x, 0, d.z))):
            me = o.data; me.uv_layers.new(name='UVMap'); uv = me.uv_layers.active.data; p2 = V((-d.z, 0, d.x)); sc = me.materials[0]['uvs']
            for p in me.polygons:
                for li in p.loop_indices:
                    co = me.vertices[me.loops[li].vertex_index].co
                    uv[li].uv = (co.dot(d) / sc, (co.dot(p2) if abs(p.normal.y) > .5 else co.y + co.dot(p2) * .2) / sc)
        obj(bm, 'wood', 'lengan', xf=Mx.Diagonal((1, 1, KZ, 1)), uv=uvarm, ang=40)
    tube([(-.205, 0, .0135 * KZ), (.205, 0, .0135 * KZ)], .006, 'wood', seg=24, name='palang')
    z0 = zt(0) * KZ
    revolve(fillet([(0, z0 - .002, 0, 'chrome'), (.0042, z0 - .002, .0008, 'chrome'), (.0042, z0 + .003, .001, 'chrome'), (0, z0 + .003, 0, 'chrome')], 3), 32, name='ring')
    hook = [V((0, 0, z0 - .03)), V((0, 0, z0 + .05))]
    rc, cz = .0215, z0 + .05
    for k in range(1, 25): a = math.pi - math.pi * 1.22 * k / 24; hook.append(V((rc + rc * math.cos(a), 0, cz + rc * math.sin(a) * 1.05)))
    tube(hook, .0018, 'chrome', seg=12, name='kait')
    revolve([(0, -.0001, 'chrome'), (.0019, 0, 'chrome'), (.0019, .0008, 'chrome'), (0, .0019, 'chrome')], 12, xf=T(*hook[-1]) @ R(180, 'X'), name='ujung')

# ================================================================ 3 · POWERBANK · 8,2 x 2,9 x 14,5 (+ loop kabel 7,7)
# Foto 01/02/05/06: badan hitam soft-touch sudut bulat, sisi kanan-kiri berusuk karet mendatar, kabel pita pipih membentuk loop
# di sudut kiri atas lalu turun di kanal sisi kiri ke konektor USB-C ber-ujung logam; port di bidang atas.
def powerbank():
    """C123: spesifikasi 12,9 x 7 x 2,9; foto 01/02: T/L muka 1,95-2,0 -> 6,7 x 2,9 x 12,9; lingkar kabel 0,54 T."""
    W, D, H = .067, .029, .129
    kx, kz = W / .082, H / .145   # tata letak lama (8,2 x 14,5) diskalakan ke ukuran baru
    rbox(W, H, D, .0085, .0085, 'pbbody', xf=T(0, 0, H / 2) @ R(90, 'X') @ T(0, 0, -D / 2), nc=10, ne=5, ns=(6, 10), name='badan')
    for sx in (-1, 1):
        z1 = (.085 if sx < 0 else .133) * kz
        for k in range(int((z1 - .011) / .0032)):
            z = .011 + .0016 + k * .0032; tube([(sx * W / 2, -.0072, z), (sx * W / 2, .0072, z)], .00085, 'pbrib', seg=8, name='rusuk')
    # kanal kiri: konektor USB-C terselip
    X = -W / 2 - .0012
    rbox(.0042, .0078, .0135, .0018, .0012, 'cable', xf=T(X, 0, .091 * kz), name='konektor')
    rbox(.0026, .0068, .0072, .0011, .0004, 'steel', xf=T(X, 0, .091 * kz - .0065), nc=4, ne=2, name='ujung-c')
    # kabel pita: keluar di atas, loop naik 0,54 T, turun lewat sudut kiri ke konektor
    xc = -.034 * kx
    pts = [V((xc, 0, H - .004)), V((xc, 0, H + .006))]
    ctrl = [V((xc, 0, H + .006)), V((xc + .014 * kx, 0, H + .045 * kz)), V((xc + .012 * kx, 0, H + .08 * kz)), V((xc, 0, H + .078 * kz)), V((xc - .012 * kx, 0, H + .07 * kz)),
            V((xc - .01 * kx, 0, H + .03 * kz)), V((X, 0, H + .004))]
    def bez(c, t):
        n = len(c) - 1; return sum((c[i] * (math.comb(n, i) * t ** i * (1 - t) ** (n - i)) for i in range(n + 1)), V((0, 0, 0)))
    pts += [bez(ctrl, k / 40) for k in range(1, 41)]
    pts += [V((X, 0, H - .006)), V((X, 0, .091 * kz + .015)), V((X, 0, .091 * kz + .013))]
    tube(pts, 1.0, 'cable', seg=12, sx=.0028, sy=.0009, up=V((0, 1, 0)), name='kabel')
    for x, w in ((.006 * kx, .0088), (.024 * kx, .012)):   # port USB-C & USB-A di bidang atas
        rbox(w, .0034, .0012, .0012 if w < .01 else .0005, .0003, 'hole', xf=T(x, 0, H - .0009), nc=4, ne=1, name='port')

# ================================================================ 4 · RAMEN BOWL · Ø21,5 x 9 (keramik, luar berusuk tegak, dalam pola biru)
# Foto 01/04/06: kerucut V, cincin kaki, luar putih berusuk tegak lembut (±64 rusuk), dalam glasir pola Sakura / Wave biru navy,
# bibir bergaris coklat tua.
def ramen_bowl(pat='sakura'):
    out = [(0, .004, 0, 'biscuit'), (.036, .004, .0, 'biscuit'), (.038, 0, .001, 'biscuit'), (.0425, 0, .001, 'ceramic'), (.0432, .0155, .002, 'ceramic'),
           (.0465, .0175, .004, 'ceramic'), (.0795, .0555, .03, 'ceramic'), (.1066, .0935, .0016, 'rim'), (.1032, .0945, .0016, pat), (.039, .022, .03, pat), (0, .0145, 0, pat)]
    P = densify(fillet(out, 5), .012); KR = next(i for i, p in enumerate(P) if p[2] == 'rim')
    def mod(r, z, th, k):
        if .019 < z < .091 and r > .045 and k < KR:
            f = min(1, (z - .019) / .012, (.091 - z) / .006); return r + .0024 * f * abs(math.sin(32 * th)) ** .7 - .0012 * f, z   # rusuk cembung, lembah tajam
        return r, z
    def uvb(o):
        me = o.data; me.uv_layers.new(name='UVMap'); uv = me.uv_layers.active.data
        for p in me.polygons:
            s = me.materials[p.material_index].get('uvs', 1.0)
            for li in p.loop_indices:
                co = me.vertices[me.loops[li].vertex_index].co; r = math.hypot(co.x, co.y); sl = math.hypot(r, co.z - .0145); k = math.sqrt(sl / max(r, 1e-5))
                uv[li].uv = (co.x * k / s, co.y * k / s)
    revolve(P, 288, mod=mod, name='mangkuk', uv=uvb, ang=50)   # C123: 288 segmen (9 per periode rusuk) -> < 40 rb segitiga

# ================================================================ 5 · BED PILLOW · 70 x 50 x 17 (katun putih, piping keliling, label hitam)
def bed_pillow(W=.70, D=.50, T_=.19):
    """C123: bantal bulu 70 x 50, tebal ±17 cm (foto 02/03: profil penuh, sisi hampir tegak di jahitan, puncak datar lebar, 'telinga' di
    sudut). Dibangun dengan cloth pressure (tools/glb/upholstery.py, tidak diubah): dua lembar dijahit (kotak tipis 12 %) -> dikembangkan,
    alas ditekan rata (bantal diletakkan), piping Ø5,6 mm di jahitan tengah, label hitam di sisi pendek kanan (foto 02/03)."""
    sys.path.insert(0, os.path.join(os.path.abspath(root), 'tools', 'glb')); import upholstery as UPH
    UPH.ROOT = root; UPH.PARTS.clear(); UPH.MATS.clear()
    o = UPH.cushion(-W / 2, W / 2, -D / 2, D / 2, 0, T_, 'plastic', axis='z', P=PIL_P, bend=PIL_B, face=.022, start=PIL_S, keep=1.0, seed=3, name='bantal')
    me = o.data; c = T_ / 2
    for v in me.vertices:   # alas tertekan: separuh bawah dipipihkan 18 % dan menapak rata (smooth max dengan lantai)
        if v.co.z < c:
            z = c - (c - v.co.z) * .82; k = .007; v.co.z = .5 * (z + math.sqrt(z * z + k * k))
    me.update()
    ring = max(UPH._slice_rings(me, c), key=len)
    dm = o.modifiers.new('dm', 'DECIMATE'); dm.ratio = PIL_KEEP; apply_mod(o, 'dm')
    me.materials.clear(); me.materials.append(M('pillow'))
    for p in me.polygons: p.use_smooth = True
    uvbox(o); PARTS.append(o)
    tube(ring, .0028, 'piping', seg=10, name='piping', closed=True, ang=80)
    # label hitam di jahitan sisi pendek kanan, dekat sudut depan
    k = min(range(len(ring)), key=lambda i: (ring[i][0] - W / 2) ** 2 + (ring[i][1] + D / 2 - .075) ** 2)
    p0 = V(ring[k]); tg = (V(ring[(k + 2) % len(ring)]) - V(ring[k - 2])); tg.z = 0; tg.normalize(); nn = V((tg.y, -tg.x, 0))
    if nn.x < 0: nn = -nn
    rot = Mx(((tg.x, nn.x, 0, 0), (tg.y, nn.y, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))
    rbox(.03, .0012, .011, .0004, .0004, 'label', xf=T(*(p0 + nn * .0034)) @ rot @ T(0, 0, -.0055), nc=2, ne=1, name='label')
PIL_P, PIL_B, PIL_S, PIL_KEEP = 9.0, 1.0, .12, .45

# ================================================================ 6 · BIDET SPRAY · 13 x 6,5 x 34 (hitam doff + selang spiral kilap + katup dinding)
def bidet():
    # gagang tegak
    revolve(fillet([(0, .158, 0, 'bdmatte'), (.0072, .158, .001, 'bdmatte'), (.0075, .172, 0, 'bdmatte'), (.0105, .172, .001, 'bdmatte'),
                    (.0105, .19, .001, 'bdmatte'), (.0122, .19, .0015, 'bdmatte'), (.0136, .3, 0, 'bdmatte'), (0, .3, 0, 'bdmatte')], 4), 48, name='gagang')
    revolve(fillet([(0, .1906, 0, 'bdmatte'), (.0158, .1906, .0012, 'bdmatte'), (.0158, .2045, .0012, 'bdmatte'), (0, .2045, 0, 'bdmatte')], 3), 48, name='dudukan')
    # kepala miring 18 derajat ke kanan-atas
    d = V((math.cos(math.radians(18)), 0, math.sin(math.radians(18)))); base = V((-.013, 0, .303))
    xf = T(*base) @ Mx(((d.z, 0, d.x, 0), (0, 1, 0, 0), (-d.x, 0, d.z, 0), (0, 0, 0, 1)))   # sumbu lokal Z -> d
    revolve(fillet([(0, 0, 0, 'bdmatte'), (.0104, 0, .005, 'bdmatte'), (.0129, .011, 0, 'bdmatte'), (.0129, .058, .002, 'bdmatte'), (.0106, .058, .0, 'bdface'),
                    (.0102, .0568, 0, 'bdface'), (0, .0568, 0, 'bdface')], 5), 64, xf=xf, name='kepala')   # C123: Ø kepala = 0,94 Ø gagang atas, panjang 2,25 Ø (foto 01/06)
    revolve([(0, .0569, 'hole'), (.00075, .0569, 'hole'), (.00075, .0574, 'hole'), (0, .0574, 'hole')], 8, xf=xf, name='nosel')
    for k in range(10):
        a = 2 * math.pi * k / 10; revolve([(0, .0569, 'hole'), (.0007, .0569, 'hole'), (.0007, .0574, 'hole'), (0, .0574, 'hole')], 8, c=(.0056 * math.cos(a), .0056 * math.sin(a), 0), xf=xf, name='lubang')
    # tuas di atas kepala (cangkang busur 110 derajat, celah tipis) + kenop poros di sisi depan
    lv = bmesh.new(); ring = []
    for zz in (.016, .05):
        for k in range(13): a = math.radians(-55 + 110 * k / 12); ring.append((zz, a))
    vs = {}
    for zz, a in ring:
        for rr in (.0132, .0146): vs[(zz, a, rr)] = lv.verts.new((rr * math.cos(a), rr * math.sin(a), zz))
    angs = [math.radians(-55 + 110 * k / 12) for k in range(13)]
    for rr in (.0132, .0146):
        for k in range(12): lv.faces.new((vs[(.016, angs[k], rr)], vs[(.016, angs[k + 1], rr)], vs[(.05, angs[k + 1], rr)], vs[(.05, angs[k], rr)]))
    for zz in (.016, .05):
        for k in range(12): lv.faces.new((vs[(zz, angs[k], .0132)], vs[(zz, angs[k + 1], .0132)], vs[(zz, angs[k + 1], .0146)], vs[(zz, angs[k], .0146)]))
    for a in (angs[0], angs[-1]): lv.faces.new((vs[(.016, a, .0132)], vs[(.05, a, .0132)], vs[(.05, a, .0146)], vs[(.016, a, .0146)]))
    obj(lv, 'bdmatte', 'tuas', xf=xf @ R(180, 'Z'), ang=40)   # busur di -X lokal = atas kepala
    revolve(fillet([(0, 0, 0, 'bdmatte'), (.0052, 0, .001, 'bdmatte'), (.0052, .006, .0015, 'bdmatte'), (0, .006, 0, 'bdmatte')], 3), 32,
            xf=T(-.0075, -.0122, .302) @ R(90, 'X'), name='kenop')
    # lengan dudukan ke katup + katup + flens dinding
    tube([(.0145, 0, .1975), (.086, 0, .1975)], .0023, 'bdmatte', seg=12, name='lengan')
    revolve(fillet([(0, .124, 0, 'bdmatte'), (.0062, .124, .0008, 'bdmatte'), (.0062, .136, 0, 'bdmatte'), (.0082, .136, .001, 'bdmatte'), (.0082, .152, .001, 'bdmatte'),
                    (.0103, .152, .001, 'bdmatte'), (.0103, .204, .001, 'bdmatte'), (0, .204, 0, 'bdmatte')], 3), 48, c=(.088, 0, 0), name='katup')
    revolve([(0, .2034, 'bdmatte'), (.0118, .2034, 'bdmatte'), (.0118, .2185, 'bdmatte'), (0, .2185, 'bdmatte')], 6, c=(.088, 0, 0), name='mur', ang=25)
    tube([(.088, .0, .196), (.088, .034, .196)], .0072, 'bdmatte', seg=24, name='pipa')
    revolve(fillet([(0, 0, 0, 'bdmatte'), (.026, 0, .002, 'bdmatte'), (.026, .006, .003, 'bdmatte'), (0, .008, 0, 'bdmatte')], 4), 64, xf=T(.088, .042, .196) @ R(90, 'X'), name='flens')
    # selang spiral: sumbu turun di bawah gagang, busur di bawah, naik ke katup; pitch melebar di busur agar lilitan tidak menembus
    rc, rw, Ra = .02, .0042, .044; cz = rc + rw + Ra
    def axis_pt(s):
        L1 = .148 - cz; L2 = math.pi * Ra
        if s <= L1: return V((0, 0, .148 - s)), V((0, 0, -1)), .0094
        s -= L1
        if s <= L2: a = math.pi + s / Ra; return V((Ra + Ra * math.cos(a), 0, cz + Ra * math.sin(a))), V((-math.sin(a), 0, math.cos(a))), .0094 / (1 - rc / Ra) * 1.05
        s -= L2; return V((2 * Ra, 0, cz + s)), V((0, 0, 1)), .0094
    Ltot = (.148 - cz) + math.pi * Ra + .03; pts = [V((0, 0, .159)), V((0, 0, .152))]; s = 0; ph = 0; Y = V((0, 1, 0))
    while s < Ltot:
        p, t, pitch = axis_pt(s); nb = t.cross(Y); ramp = min(1, s / .012, (Ltot - s) / .012)
        pts.append(p + (Y * math.cos(ph) + nb * math.sin(ph)) * rc * ramp); ds = pitch / 28; s += ds; ph += 2 * math.pi / 28
    pts += [V((2 * Ra, 0, cz + .045)), V((.088, 0, .118)), V((.088, 0, .126))]
    tube(pts, rw, 'bdgloss', seg=10, name='selang', ang=70)

# ================================================================ 7 · BOTOL MINUM PINTAR · Ø6,6 x 25,4 (badan hitam powder coat, tutup UVC + cincin LED biru)
def bottle():
    """C123: foto 01 (diukur sub-piksel): T/Ø = 3,96, tutup 0,151 T dan Ø 0,83 badan, leher di jahitan 0,826, badan lurus sampai 0,66 T
    lalu menyempit bentuk S sepanjang 0,19 T; foto 02/03: cincin stainless di bawah tutup tampak sebagai garis terang di jahitan;
    foto 05/06: cincin LED biru di tepi atas tutup. Ø6,5 (spesifikasi) x 25,5."""
    H, Rb_, Rn, Rc = .255, .0325, .0268, .0271
    zs = H - .151 * H; zt0 = zs - .19 * H
    P = [(0, .002, 0, 'btbody'), (.0292, .002, .0, 'btbody'), (.0302, 0, .001, 'btbody'), (Rb_, .0045, .004, 'btbody')]
    for k in range(17):
        z = zt0 + (zs - .0012 - zt0) * k / 16; f = k / 16; f = f * f * (3 - 2 * f); P.append((Rb_ - (Rb_ - Rn) * f, z, 0, 'btbody'))
    P += [(Rn - .0002, zs - .0009, .0003, 'steel'), (Rn - .0003, zs - .0001, .0002, 'steel'), (Rc - .0006, zs - .0001, 0, 'btcap'), (Rc, zs + .0009, .0005, 'btcap'),
          (Rc, H - .0028, .0026, 'btcap'), (Rc - .0016, H, .0004, 'led'), (Rc - .0042, H, .0004, 'btcap'), (Rc - .0048, H - .0007, .0, 'btcap'), (0, H - .0007, 0, 'btcap')]
    revolve(fillet(P, 6), 128, name='botol', ang=40)

# ================================================================ 8 · PLATE · Ø27 x 2,4 (porselen putih, bibir lebar 18 %, cincin kaki)
def plate():
    """C123: foto 06 (atas, 2500 px): dasar datar sampai 0,585 R, dinding sumur 0,585-0,67 R, bibir lebar 0,33 R melandai naik ke tepi;
    tinggi 2,9 cm (spesifikasi); cincin kaki Ø 0,57 R tanpa glasir."""
    P = [(0, .0035, 0, 'biscuit'), (.072, .0035, .0015, 'biscuit'), (.0745, 0, .0012, 'biscuit'), (.081, 0, .0012, 'ceramic'), (.087, .006, .004, 'ceramic'),
         (.1305, .0236, .003, 'ceramic'), (.1352, .0278, .0019, 'ceramic'), (.1336, .029, .0016, 'ceramic'), (.0905, .0178, .0055, 'ceramic'),
         (.079, .0098, .009, 'ceramic'), (0, .0092, 0, 'ceramic')]
    revolve(fillet(P, 8), 160, name='piring', ang=50)

# ================================================================ 9 · TISSUE BOX · 20 x 12,5 x 9,5 (akrilik asap transparan + tutup bambu bercelah)
def tissue_box():
    """C123: spesifikasi 23,5 x 13,5 x 10; foto 02 (depan, elevasi ±15 deg): T/L = 0,43, tebal tutup 0,09 T, celah 0,52 L x ±0,25 D;
    foto 01/05/06: badan akrilik asap tembus pandang (alpha blend - three r147 andal, lapisan tumpuk = asap pekat seperti foto),
    tumpukan tisu terlihat di dalam (garis lembar), tutup bambu terang dengan sisi lebih gelap, tisu menyembul dari celah (foto 02-04)."""
    W, D, H, rc, t, tl = .235, .135, .10, .012, .0025, .009
    Hw = H - tl
    rings = []
    for k in range(4):   # tepi bawah membulat 2 mm
        ph = math.pi / 2 * k / 3; ins = .002 * (1 - math.sin(ph)); rings.append((rring(W - 2 * ins, D - 2 * ins, rc - ins, 8, (10, 6)), .002 * (1 - math.cos(ph)), 'acryl'))
    rings += [(rring(W, D, rc, 8, (10, 6)), Hw - .0006, 'acryl'), (rring(W - .0008, D - .0008, rc - .0004, 8, (10, 6)), Hw, 'acryl'),
              (rring(W - 2 * t + .0008, D - 2 * t + .0008, rc - t + .0004, 8, (10, 6)), Hw, 'acryl'), (rring(W - 2 * t, D - 2 * t, rc - t, 8, (10, 6)), Hw - .0006, 'acryl'),
              (rring(W - 2 * t, D - 2 * t, rc - t, 8, (10, 6)), .004, 'acryl')]
    loft(rings, ['acryl'], 'kotak', ang=40)
    lid = rbox(W + .0004, D + .0004, tl, rc + .0002, .0028, 'bamboo', z0=Hw + .0002, nc=10, ne=3, ns=(12, 6), name='tutup', fin=False)
    plug = rbox(W - 2 * t - .0016, D - 2 * t - .0016, .0067, rc - t - .0008, .0008, 'bamboo', z0=Hw - .0057, nc=8, ne=2, ns=(12, 6), name='sumbat', fin=False)
    for o in (lid, plug):
        cut(o, [(stadium_bm(.122, .034, Hw - .02, H + .03, 0, 0, 16, axis='Z'), 'bamboo')], ang=40)
        o.data.materials.append(M('bambooe')); ie = len(o.data.materials) - 1
        for p in o.data.polygons:
            if abs(p.normal.z) < .6: p.material_index = ie   # sisi tutup & dinding celah: bambu lebih gelap (foto 01/06)
        uvbox(o)
    # tumpukan tisu di dalam (foto 02: garis lembar mendatar terlihat menembus akrilik)
    rbox(W - 2 * t - .004, D - 2 * t - .004, .076, rc - t - .002, .0025, 'tissue', z0=.0042, nc=6, ne=2, ns=(10, 6), name='tumpukan tisu')
    # tisu menyembul dari celah (foto 02-04): lembar tipis naik dari celah lalu melebar seperti kipas, tepi atas berombak, lipatan
    bm = bmesh.new(); N, n = 16, 64; G = []
    for k in range(N + 1):
        tt = k / N; row = []
        ax = .042 + .016 * tt ** 1.3; ay = .0045 + .011 * math.sin(math.pi * min(1, tt * 1.3)) * (1 - .6 * tt)
        for i in range(n):
            th = 2 * math.pi * i / n; cx, cy = math.cos(th), math.sin(th)
            x = ax * cx; y = ay * cy + .009 * tt * math.sin(3.1 * x / ax + 1.2) + .004 * tt * math.sin(7 * x / ax)   # lipatan berombak
            z = Hw - .004 + .058 * tt + tt ** 3 * (.011 * math.cos(2.4 * x / ax) + .006 * math.sin(5.3 * x / ax + .7) - .012 * (x / ax) ** 2)
            tw = .35 * tt; row.append(bm.verts.new((.004 * tt + x * math.cos(tw) - y * math.sin(tw), x * math.sin(tw) + y * math.cos(tw), z)))
        G.append(row)
    for k in range(N):
        for i in range(n): j = (i + 1) % n; bm.faces.new((G[k][i], G[k][j], G[k + 1][j], G[k + 1][i]))
    for row, rev in ((G[0], True), (G[-1], False)):   # tutup: pita tipis dijahit sisi ke sisi (tanpa kipas pusat)
        fs = [(row[0], row[1], row[n - 1]), (row[n // 2 - 1], row[n // 2], row[n // 2 + 1])]
        fs += [(row[i], row[i + 1], row[n - i - 1], row[n - i]) for i in range(1, n // 2 - 1)]
        for f in fs: bm.faces.new(f[::-1] if rev else f)
    obj(bm, 'tissuepf', 'tisu', ang=70)

# ================================================================ 10 · CHARGER 120W · 5,6 x 3,0 x 7,9 (PC putih kilap, dudukan pin, pin EU krom)
def charger():
    """C123: foto 01 (lurus depan): badan L:T = 144:152 px, dudukan pin 0,52 L x 0,24 L, pin 0,28 L (selongsong putih 40 % + ujung logam),
    jarak pin 0,27 L; foto 03/05: muka samping sempit berpanel abu dengan port USB-A (lidah oranye) di bawah. Spesifikasi 10,2 x 6 x 2,7
    (panjang total termasuk pin) -> badan 6,2 x 2,8 x 6,55 + dudukan 1,5 + pin 1,8 = 9,9 cm."""
    W, D, H = .062, .028, .0655
    body = rbox(W, D, H, .0042, .0026, 'pcwhite', z0=0, nc=8, ne=4, ns=(8, 4), name='badan', fin=False)
    # panel abu port di muka samping kanan (+X), sedikit masuk; port USB-A melintang di bawah
    pw, ph = D - .0044, H - .0075
    def slab(x0, x1, w, h, zc, r):   # pelat bersudut bulat di bidang YZ, tebal x0..x1
        bm = bmesh.new(); pts = rring(h, w, r, 6, (6, 6)); va = [bm.verts.new((x0, v, u + zc)) for u, v in pts]; vb = [bm.verts.new((x1, v, u + zc)) for u, v in pts]
        for i in range(len(pts)): j = (i + 1) % len(pts); bm.faces.new((va[i], va[j], vb[j], vb[i]))
        bm.faces.new(va[::-1]); bm.faces.new(vb); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return bm
    cut(body, [(slab(W / 2 - .0006, W / 2 + .01, pw + .0008, ph + .0008, H / 2, .003), 'pcwhite')], ang=40)
    panel = obj(slab(W / 2 - .0012, W / 2 - .0002, pw, ph, H / 2, .0026), 'pcgrey', 'panel', ang=40)
    zp = .0135
    def port_bm(g=0.0):   # rongga USB-A 12,5 (melintang, arah Y) x 4,6 mm sedalam 9 mm
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts: v.co = V((W / 2 - .009 + (v.co.x + .5) * .012, v.co.y * (.0125 + 2 * g), zp + v.co.z * (.0046 + 2 * g)))
        return bm
    cut(body, [(port_bm(), 'hole')], ang=40); cut(panel, [(port_bm(.0004), 'pcgrey')], ang=40)
    rbox(.0072, .0084, .0013, .0003, .0002, 'orange', xf=T(W / 2 - .0046, 0, zp - .0008), nc=2, ne=1, name='lidah')
    # dudukan colokan (Europlug) + 2 pin bulat: selongsong putih lalu ujung logam
    rbox(.033, .02, .015, .0065, .0022, 'pcwhite', z0=H - .001, nc=8, ne=3, ns=(6, 4), name='dudukan pin')
    z0 = H + .014
    for x in (-.009, .009):
        revolve(fillet([(0, z0 - .002, 0, 'pcwhite'), (.0022, z0 - .002, 0, 'pcwhite'), (.0022, z0 + .0072, 0, 'chrome'), (.0022, z0 + .0158, .0018, 'chrome'),
                        (0, z0 + .0182, 0, 'chrome')], 6), 32, c=(x, 0, 0), name='pin')

# ================================================================ 11 · FOLDING UMBRELLA · Ø7,2 x 30,4 (terlipat: kain krem 10 lipatan, tali, gagang + tombol)
def umbrella():
    """C123: panjang lipat 28 cm (spesifikasi); foto 01 (diukur sepanjang sumbu miring): gagang 0,29 L, Ø gagang = 0,57 Ø gulungan,
    Ø gulungan 0,234 L, tali 2,4 cm berpusat 0,34 L dari ujung bawah, tombol di 0,25 panjang gagang dari bawahnya."""
    # C123 ulang (pemilik 5 Des: "bentuk2nya terlalu bulat/oval, seharusnya lebih mengotak dan memiliki radius / edging ... yang pas.
    # posisinya juga jangan berdiri lurus, harusnya tilt sedikit"). Foto 01: gulungan = prisma 10 panel DATAR bersudut membulat (rusuk
    # hitam di sudut), ujung bawah RATA dengan radius tepi ±8 mm (bukan kubah), bahu atas membulat ±6 mm, gagang silinder bertepi
    # radius kecil; produk berdiri miring ±15° bertumpu pada tepi bawah.
    N, segl = 10, 14; seg = N * segl; Rb = .0325; k_ = .193 / .215; S = lambda z: z * k_   # gulungan lama 21,5 -> 19,3 cm
    Lb = S(.215); zh0, zh1, Rh = Lb + .0068, .28, .0185
    rc = .0045; a_in = (Rb - rc) * math.cos(math.pi / N); hh_ = a_in * math.tan(math.pi / N); sct = 2 * math.pi / N
    def shape(th):
        """jari-jari relatif (poligon 10 sisi ⊕ lingkaran rc) / Rb; sudut (rusuk) di th = 2πk/N, tengah panel sedikit cekung."""
        phi = abs((th % sct) - sct / 2); phi = sct / 2 - phi                 # 0 = sudut (rusuk), sct/2 = tengah panel
        ph = sct / 2 - phi; A = a_in + rc
        if math.tan(ph) <= hh_ / A: rr = A / math.cos(ph)
        else:
            ux, uy = math.cos(ph), math.sin(ph); b = ux * a_in + uy * hh_; rr = b + math.sqrt(max(b * b - (a_in * a_in + hh_ * hh_) + rc * rc, 0))
        dip = .012 * math.cos(math.pi * ph / sct) ** 2                         # panel kain sedikit cekung di antara rusuk
        notch = .022 * math.exp(-(phi / .02) ** 2)                            # celah gelap tipis di rusuk
        return rr / Rb, dip, notch
    zt = S(.212)
    P = [(0, 0, 0, 'umb'), (Rb, 0, .008, 'umb')]
    P += [(Rb, S(.204) * k / 12, 0, 'umb') for k in range(1, 12)]
    P += [(Rb, S(.208), .006, 'umb'), (.0222, S(.2115), .002, 'umb'), (.0207, S(.2135), 0, 'umbrib'), (.006, Lb, 0, 'umbrib'), (0, Lb, 0, 'umbrib')]
    def mod(r, z, th, k):
        if z > zt: return r, z
        f, dip, notch = shape(th); tw = min(1, max(0, (z - .004) / .008), max(0, (zt - z) / .006))   # panel cekung & celah hanya di dinding
        return r * f * (1 - tw * (dip + notch)), z
    P = fillet(P, 5)
    def fmat(i, k, mk):
        z = P[k][1]
        return 'umbrib' if (mk == 'umb' and i % segl == 0 and .012 < z < S(.206)) else mk
    revolve(P, seg, mod=mod, fmat=fmat, name='kain', uv=uv_cyl, ang=55)
    def smod(r, z, th, k):   # tali mengikuti penampang poligon
        f, dip, notch = shape(th); return r * f * (1 - dip * .5), z
    revolve(fillet([(.0303, .083, 0, 'umb'), (.0347, .083, .0012, 'umb'), (.0347, .107, .0012, 'umb'), (.0303, .107, 0, 'umb')], 3), seg, loop=True, mod=smod, name='tali', uv=uv_cyl, ang=55)
    for k in range(N):   # ujung rangka hitam di atas gulungan
        a = 2 * math.pi * k / N; revolve([(0, S(.2075), 'umbrib'), (.0023, S(.208), 'umbrib'), (.0023, S(.2138), 'umbrib'), (0, S(.2142), 'umbrib')], 10, c=(.0245 * math.cos(a), .0245 * math.sin(a), 0), name='ujung rangka')
    revolve([(0, Lb - .002, 'umbrib'), (.0064, Lb - .002, 'umbrib'), (.0064, zh0 + .001, 'umbrib'), (0, zh0 + .001, 'umbrib')], 24, name='tangkai')
    revolve(fillet([(0, zh0, 0, 'umbh'), (Rh, zh0, .003, 'umbh'), (Rh, (zh0 + zh1) / 2, 0, 'umbh'), (Rh, zh1, .0045, 'umbh'), (0, zh1, 0, 'umbh')], 6), 64, name='gagang')   # silinder, tepi radius 3 / 4,5 mm
    zb = zh0 + .25 * (zh1 - zh0) + .004
    revolve(fillet([(0, 0, 0, 'btn'), (.0068, 0, .0008, 'btn'), (.0068, .0016, .001, 'btn'), (0, .0019, 0, 'btn')], 3), 40,
            xf=T(0, -Rh + .0006, zb) @ R(90, 'X') @ Mx.Diagonal((1, 1.4, 1, 1)), name='tombol')
    for sz in (1, -1):   # tanda segitiga atas/bawah
        bm = bmesh.new(); h = .0026; vs = [bm.verts.new(p) for p in ((-.0018, 0, -sz * h / 2), (.0018, 0, -sz * h / 2), (0, 0, sz * h / 2), (-.0018, .0008, -sz * h / 2), (.0018, .0008, -sz * h / 2), (0, .0008, sz * h / 2))]
        bm.faces.new(vs[:3]); bm.faces.new(vs[3:][::-1])
        for i in range(3): j = (i + 1) % 3; bm.faces.new((vs[i], vs[j], vs[3 + j], vs[3 + i]))
        obj(bm, 'btnmark', 'tanda', xf=T(0, -Rh - .0018, zb + sz * .0034), ang=30)
    tilt(15)

def tilt(deg):
    """miringkan seluruh produk (puncak ke +X / kanan dari depan), rotasi diterapkan ke mesh (normal kustom ikut)."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in PARTS: o.matrix_world = R(deg, 'Y') @ o.matrix_world; o.select_set(True)
    bpy.context.view_layer.objects.active = PARTS[0]; bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)

# ================================================================ 12 · STORAGE TRAY · S 20x14x7 · M 24x18x10 · L 26,5x18x11 (PP putih, pegangan lubang stadion)
def storage_tray(size='s'):
    W, D, H = {'s': (.20, .14, .07), 'm': (.24, .18, .10), 'l': (.265, .18, .11)}[size]
    hw, hh = {'s': (.052, .017), 'm': (.064, .02), 'l': (.07, .022)}[size]
    R0, tp, be, t = .026, .006, .011, .0025
    rr = lambda w, d, r: rring(w, d, r, 10, (10, 8))
    rings = []
    wb, db, rb = W - 2 * tp, D - 2 * tp, R0 - tp
    for k in range(6):
        ph = math.pi / 2 * k / 5; ins = be * (1 - math.sin(ph)); rings.append((rr(wb - 2 * ins, db - 2 * ins, rb - ins), be * (1 - math.cos(ph)), 'trayw'))
    lip = .0045
    rings += [(rr(W, D, R0), H - lip, 'trayw'), (rr(W + .002, D + .002, R0 + .001), H - lip * .55, 'trayw'), (rr(W + .0016, D + .0016, R0 + .0008), H - .0004, 'trayw'),
              (rr(W - .001, D - .001, R0 - .0005), H, 'trayw'), (rr(W - 2 * t - .0006, D - 2 * t - .0006, R0 - t), H - .0012, 'trayw'), (rr(W - 2 * t, D - 2 * t, R0 - t), H - lip, 'trayw')]
    wi, di, ri = wb - 2 * t, db - 2 * t, rb - t
    for k in range(6):
        ph = math.pi / 2 * k / 5; ins = (be - t) * (1 - math.cos(ph)); rings.append((rr(wi - 2 * ins, di - 2 * ins, ri - ins), t + (be - t) * (1 - math.sin(ph)), 'trayw'))
    o = loft(rings, ['trayw'], 'tray', fin=False)
    zc = H - .012 - hh / 2
    xw = lambda z: W / 2 - tp * (1 - (z - be) / (H - lip - be))
    cut(o, [(stadium_bm(hw, hh, s * (xw(zc) - .02), s * (xw(zc) + .02), 0, zc, 14), 'trayw') for s in (1, -1)], ang=40, ddist=1.2e-4)
    for s in (1, -1):   # bibir membulat di sekeliling lubang pegangan (foto 05/06)
        r = hh / 2; L = hw / 2 - r; pts = []
        for k in range(13): a = -math.pi / 2 + math.pi * k / 12; pts.append((L + r * math.cos(a), r * math.sin(a)))
        for k in range(13): a = math.pi / 2 + math.pi * k / 12; pts.append((-L + r * math.cos(a), r * math.sin(a)))
        tube([(s * (xw(zc + v) + .0002), u, zc + v) for u, v in pts], .0012, 'trayw', seg=8, name='bibir pegangan', closed=True)

# ================================================================ 13 · DRINKING GLASS · Ø8,4 x 13,4 (tumbler keramik putih tirus)
def drinking_glass():
    """C123: tinggi 12 cm (spesifikasi); foto 01/03: T/Ø atas = 1,65, Ø bawah/atas = 0,73; foto 05: bibir menebal (pita ±8 mm, +0,6 mm)
    membulat, dinding ±3,5 mm, dasar bercincin."""
    H, Rt, Rb = .12, .0364, .0266
    # C123 ulang (pemilik 5 Des: "masih tidak mirip, terlebih lagi ada outline di paling atas"): foto 05/06 = dinding luar tirus LURUS
    # sampai bibir (tanpa pita/penebalan), bibir 3 mm membulat penuh, dalam & luar satu glasir (tanpa garis material), sudut bawah R 5 mm.
    wt = .003; rin = lambda z: Rb + (Rt - Rb) * z / H - wt
    P = [(0, .003, 0, 'cup'), (.0165, .003, .0012, 'cup'), (.018, 0, .001, 'cup'), (Rb, 0, .005, 'cup')]   # kaki cincin Ø3,6 cm
    for k in range(1, 6):
        z = H * k / 6; P.append((Rb + (Rt - Rb) * z / H, z, 0, 'cup'))
    P += [(Rt, H, .00145, 'cup'), (rin(H), H, .00145, 'cup')]
    for k in range(5, 0, -1):
        z = .009 + (H - .009) * k / 6; P.append((rin(z), z, 0, 'cup'))
    P += [(rin(.009), .009, .008, 'cup'), (0, .009, 0, 'cup')]
    revolve(fillet(P, 8), 128, name='gelas', ang=45)

# ================================================================ 14 · EARPHONE USB-C · flat-lay 13 x 13 x 2 (foto 01: 2 earbud, kabel melingkar, remote, colokan USB-C)
def earbud(pos, mirror=1):
    """earbud model 'pro': kepala bulat, tangkai, eartip silikon + cincin abu + jaring hitam, ventilasi oval hitam.
    Lokal: tangkai -Z, eartip +X (x mirror), muka ventilasi -Y. Lalu diletakkan rebah (muka ke atas)."""
    lay = T(*pos) @ R(12, 'X') @ R(-90, 'X') @ Mx.Diagonal((mirror, 1, 1, 1))   # rebah, tangkai turun menyentuh alas
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=24, radius=1)
    for v in bm.verts: v.co = V((v.co.x * .0102, v.co.y * .0094, v.co.z * .0099))
    obj(bm, 'epw', 'kepala', xf=lay, ang=80)
    stem = [V((-.001 + .0007 * k / 12, 0, -.004 - .028 * k / 12)) for k in range(13)]
    tube([lay @ p for p in stem], 1, 'epw', seg=20, rs=[.0031 - .0005 * k / 12 for k in range(13)], name='tangkai')
    revolve(fillet([(0, -.0002, 0, 'epw'), (.0026, -.0002, .0005, 'epw'), (.0026, .0035, 0, 'epw'), (0, .0035, 0, 'epw')], 3), 20, xf=lay @ T(-.0003, 0, -.0355), name='ujung tangkai')
    tipx = lay @ T(.0066, -.0042, .0012) @ R(-38, 'Z') @ R(90, 'Y')   # eartip menyerong ke dalam-depan (foto 05/06: lubang jaring terlihat)
    revolve(fillet([(0, -.002, 0, 'epgrey'), (.0046, -.002, .0005, 'epgrey'), (.0046, .0022, 0, 'epgrey'), (0, .0022, 0, 'epgrey')], 3), 32, xf=tipx, name='kerah')
    revolve(fillet([(.0029, .0012, 0, 'eptip'), (.0048, .0012, .001, 'eptip'), (.0064, .0045, .002, 'eptip'), (.0058, .0085, .002, 'eptip'), (.0042, .0098, .0008, 'eptip'),
                    (.0029, .0098, .0006, 'eptip'), (.0029, .0012, 0, 'eptip')], 4)[:-1], 40, loop=True, xf=tipx, name='eartip')
    revolve([(0, .0072, 'epmesh'), (.0029, .0072, 'epmesh'), (.0029, .0074, 'epmesh'), (0, .0074, 'epmesh')], 24, xf=tipx, name='jaring')
    rbox(.0034, .0086, .0012, .0016, .0005, 'epmesh', xf=lay @ T(0, -.0089, -.0035) @ R(90, 'X') @ T(0, 0, -.0006), nc=6, ne=2, name='ventilasi')
    return lay @ V((-.0003, 0, -.0352))
def earphone():
    zc = .0011; zb = .0101
    L = earbud((-.022, .043, zb), 1); Rr = earbud((.021, .033, zb), -1)
    # colokan USB-C (badan putih + ujung logam), rebah menghadap +Y
    rbox(.0102, .022, .0062, .0026, .0018, 'epw', xf=T(-.002, -.006, 0), nc=6, ne=3, name='colokan')
    rbox(.0084, .0084, .0026, .0011, .0008, 'steel', xf=T(-.002, .0082, .0018), nc=4, ne=2, name='ujung usb-c')
    rbox(.0034, .0055, .0034, .0012, .0012, 'epw', xf=T(-.002, -.0194, .0014), nc=4, ne=2, name='pelindung')
    # remote di kabel kanan
    rbox(.0062, .026, .0048, .0024, .0019, 'epw', xf=T(.021, -.024, 0), nc=6, ne=3, name='remote')
    sp = V((-.001, -.056, zc + .0013))
    revolve(fillet([(0, -.006, 0, 'epw'), (.0024, -.006, .0008, 'epw'), (.0024, .006, .0008, 'epw'), (0, .006, 0, 'epw')], 3), 20, xf=T(*sp) @ R(-90, 'X'), name='pembagi')
    def Bz(c, n=30):
        out = []
        for k in range(n + 1):
            t = k / n; m = len(c) - 1; out.append(sum((V(c[i]) * (math.comb(m, i) * t ** i * (1 - t) ** (m - i)) for i in range(m + 1)), V((0, 0, 0))))
        return out
    Lp = V(L); Rp = V(Rr)
    tube(Bz([(Lp.x, Lp.y, Lp.z), (Lp.x, Lp.y - .01, zc), (Lp.x, Lp.y - .04, zc), (Lp.x, -.05, zc), (sp.x - .004, sp.y + .002, zc), (sp.x, sp.y + .006, zc)], 40), .00105, 'epcable', seg=8, name='kabel kiri')
    tube([(Rp.x, Rp.y, Rp.z), (Rp.x, Rp.y - .006, zc), (Rp.x, -.0108, zc)], .00105, 'epcable', seg=8, name='kabel kanan')
    tube(Bz([(Rp.x, -.0372, zc), (Rp.x, -.05, zc), (sp.x + .006, -.05, zc), (sp.x, sp.y + .006, zc)], 30), .00105, 'epcable', seg=8, name='kabel kanan 2')
    # kabel utama: dari pembagi turun, melingkar penuh (R 6,2 cm), lalu masuk ke colokan dari bawah (melompati kabel kiri)
    main = Bz([(sp.x, sp.y - .006, zc), (sp.x, -.066, zc), (.03, -.066, zc), (.063 * math.cos(math.radians(-40)), .063 * math.sin(math.radians(-40)) - .002, zc)], 16)
    for k in range(1, 33):
        a = math.radians(-40 + 245 * k / 32); main.append(V((.063 * math.cos(a), .063 * math.sin(a) - .002, zc)))
    tail = Bz([tuple(main[-1]), (-.05, -.05, zc), (-.03, -.045, zc), (-.002, -.042, zc), (-.002, -.0205, zc)], 40)
    for p in tail[1:]:
        bump = math.exp(-((p.x - Lp.x) / .004) ** 2) if p.y < -.03 else 0
        main.append(V((p.x, p.y, zc + .0024 * bump)))
    tube(main, .00105, 'epcable', seg=8, name='kabel utama')

# ================================================================ VAZRA baterai isi ulang USB-C (AA Ø14,5 × 50,5 · AAA Ø10,5 × 44,5 mm)
# C123 (pemilik 5 Des: "texturenya masih seperti plastic, dan seharusnya glossy dari besi, kepalanya transparent, yang mengeluarkan
# cahaya putih susu apabila di charge. ada bagian cewek colokan charger type c, dan seharusnya ada text vazra dan lainnya").
# Foto 01/02/06/07/08 (AA & AAA): badan aluminium hitam KILAP; kepala + = cincin opal tembus pandang (menyala putih susu saat dicas,
# foto 06) dengan tonjolan krom; port USB-C betina stadion berbibir krom di muka depan tepat di bawah kepala; cetakan putih di muka
# depan: "+" (±25 % dari atas badan), "VAZRA" tegak dibaca atas → bawah (huruf diputar searah jarum jam, ±37–85 %), "−" (±93 %);
# kutub − = pita + cakram krom. Pasangan berdiri rapat, cetakan menghadap depan (foto 01/07/08).
SPEC.update({
    'vzblk': dict(n='aluminium hitam kilap VAZRA', hx='#2c2c30', me=1, r=.2),
    'vzchr': dict(n='krom kutub VAZRA', hx='#dcdcde', me=1, r=.08),
    'vzhead': dict(n='kepala opal VAZRA (led putih susu saat dicas)', hx='#f4f2ed', r=.25, alpha=.82, emit=('#fff8ee', 1.6)),
    'vzport': dict(n='rongga USB-C', hx='#141414', r=.9),
    'vztongue': dict(n='lidah USB-C', hx='#2c2c2e', r=.5),
    'vzprint': dict(n='cetak putih VAZRA', hx='#efefed', r=.4),
})
FONT_VZ = 'C:/Windows/Fonts/bahnschrift.ttf'   # DIN tegas, terdekat dengan cetakan foto yang ada di komputer ini (Josefin tidak terpasang)
def vz_text(s, track=1.0, bold=.022):
    """teks datar (mesh, bidang XY, tengah di 0) dari font cetak VAZRA. Ditebalkan dengan outset tepi mesh (garis tetap lurus;
    curve.offset Blender melengkungkan garis lurus huruf), karena cetakan foto lebih tebal dari Bahnschrift Regular."""
    cu = bpy.data.curves.new('teks', 'FONT'); cu.body = s; cu.size = 1.0; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.space_character = track
    if os.path.exists(FONT_VZ): cu.font = bpy.data.fonts.load(FONT_VZ, check_existing=True)
    o = bpy.data.objects.new('teks', cu); bpy.context.collection.objects.link(o)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
    bm = bmesh.new(); bm.from_mesh(me); bpy.data.meshes.remove(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    if bold:   # dilasi 2D: tiap titik tepi digeser keluar sepanjang miter dua tepi batasnya (lubang huruf ikut menyempit)
        mv = {}
        for v in bm.verts:
            ns = []
            for e in v.link_edges:
                if len(e.link_faces) != 1: continue
                f = e.link_faces[0]; a, b = e.verts; d = (b.co - a.co).to_2d(); n = V((-d.y, d.x)).normalized()
                if n.dot((a.co - f.calc_center_median()).to_2d()) < 0: n = -n
                ns.append(n)
            if len(ns) < 2: continue
            m = (ns[0] + ns[1]); c = max(m.length / 2, .45)
            mv[v] = m.normalized() * bold / c
        for v, d in mv.items(): v.co.x += d.x; v.co.y += d.y
    mn = V([min(v.co[k] for v in bm.verts) for k in range(2)] + [0]); mx = V([max(v.co[k] for v in bm.verts) for k in range(2)] + [0])
    bmesh.ops.translate(bm, verts=bm.verts[:], vec=-(mn + mx) / 2)
    # iris melintang (teks Y = keliling silinder) tiap .08 unit (±.5 mm, sagita < .005 mm): segitiga panjang tidak menembus ke dalam badan
    hy = (mx.y - mn.y) / 2; n = max(2, int(2 * hy / .08))
    for i in range(1, n):
        g = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=g, plane_co=(0, -hy + 2 * hy * i / n, 0), plane_no=(0, 1, 0))
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    return bm, mx.x - mn.x, mx.y - mn.y
def vz_print(s, x, r, zc, length=None, height=None, track=1.0, off=.00009):
    """cetak s di muka depan silinder (sumbu Z, jari-jari r, pusat x): dibaca atas → bawah, huruf tegak menghadap kanan."""
    bm, L, Hh = vz_text(s, track)
    k = min(length / L if length else 1e9, height / Hh if height else 1e9)
    for v in bm.verts:
        tx, ty = v.co.x * k, v.co.y * k               # teks X → turun (−Z), teks Y → kanan (+X), normal → depan (−Y)
        wx = ty; wz = zc - tx; wy = -math.sqrt(max(r * r - wx * wx, 0)) - off
        v.co = V((x + wx, wy, wz))
    bm.normal_update()                                  # muka teks datar terbuka: semua normal ke depan (-Y), tanpa recalc
    for f in bm.faces:
        if f.normal.y > 0: f.normal_flip()
    o = obj(bm, 'vzprint', name='cetak', uv=None, fin=False, recalc=False, clean=False)
    for p in o.data.polygons: p.use_smooth = False
    return o
def vz_battery(x, aa=True):
    r, H = (.00725, .0505) if aa else (.00525, .0445)
    nub, hh, hb = (.0012, .0035, .0022) if aa else (.001, .003, .0019)
    zt = H - nub - hh                                   # atas badan hitam = bawah kepala opal
    prof = [(0, 0, 'vzchr'), (r * .80, 0, 'vzchr'), (r * .96, .0003, 'vzchr'), (r, .0008, 'vzchr'),
            (r, hb, 'vzblk'), (r, zt - .0002, 'vzblk'),
            (r, zt, 'vzhead'), (r, zt + hh - .0004, 'vzhead'), (r * .95, zt + hh, 'vzhead'),
            (r * .40, zt + hh, 'vzchr'), (r * .38, zt + hh + nub * .85, 'vzchr'), (r * .32, zt + hh + nub, 'vzchr'), (0, zt + hh + nub, 'vzchr')]
    body = revolve(prof, 72, c=(x, 0, 0), name='baterai')
    # port USB-C betina (8,94 × 3,26 mm; AAA dibatasi 72 % diameter, foto 08 AAA)
    w = min(.0089, 2 * r * .72); ph = w * .365; pz = zt - .0006 - ph / 2 - (.0012 if aa else .001); dep = .0034 if aa else .0028
    pts = []
    for kk in range(13): a = -math.pi / 2 + math.pi * kk / 12; pts.append((w / 2 - ph / 2 + ph / 2 * math.cos(a), ph / 2 * math.sin(a)))
    for kk in range(13): a = math.pi / 2 + math.pi * kk / 12; pts.append((-w / 2 + ph / 2 + ph / 2 * math.cos(a), ph / 2 * math.sin(a)))
    bm = bmesh.new(); y0, y1 = -r - .002, -r + dep
    va = [bm.verts.new((x + u, y0, pz + v)) for u, v in pts]; vb = [bm.verts.new((x + u, y1, pz + v)) for u, v in pts]
    for i in range(len(pts)): j = (i + 1) % len(pts); bm.faces.new((va[i], va[j], vb[j], vb[i]))
    bm.faces.new(va[::-1]); bm.faces.new(vb); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    cut(body, [(bm, 'vzport')])
    rim = []                                            # bibir krom mengikuti lengkung badan
    for u, v in pts[:-1]:
        q = min(abs(u) + .0002, r); rim.append(V((x + u * 1.04, -math.sqrt(max(r * r - (u * 1.04) ** 2, 0)) - .00005, pz + v * 1.1)))
    tube(rim, .00022, 'vzchr', seg=6, closed=True, name='bibir port')
    rbox(w * .62, dep * .55, ph * .26, .0002, .0001, 'vztongue', xf=T(x, -r + dep * .55 / 2 + dep * .4, pz - ph * .13), name='lidah')
    # cetakan (posisi dari foto 08: badan dari atas)
    Lb = zt - hb
    vz_print('+', x, r, zt - Lb * .25, height=r * .34)
    vz_print('VAZRA', x, r, zt - Lb * .61, length=Lb * .46, height=r * .62, track=1.25)
    vz_print('-', x, r, zt - Lb * .93, length=r * .30)   # minus: hyphen (glyph U+2212 tidak ada di Bahnschrift)
    return body
def vz_batteries(n, aa=True):
    r = .00725 if aa else .00525
    for i in range(n): vz_battery((i - (n - 1) / 2) * (2 * r + .0003), aa)

BUILD = {
    'vazra-rechargeable-usb-type-c-aa-battery-baterai': lambda: vz_batteries(2, True), 'vazra-rechargeable-usb-type-c-aa-battery-baterai|4-pcs': lambda: vz_batteries(4, True),
    'vazra-rechargeable-usb-type-c-aaa-battery-baterai': lambda: vz_batteries(2, False), 'vazra-rechargeable-usb-type-c-aaa-battery-baterai|4-pcs': lambda: vz_batteries(4, False),
    'trash-bin-each': trash_bin, 'clothes-hanger-each': hanger, 'powerbank-each': powerbank,
    'ramen-bowl-each': ramen_bowl, 'ramen-bowl-each|wave': lambda: ramen_bowl('wave'),
    'bed-pillow-each': bed_pillow, 'bidet-spray-each': bidet, 'botol-minum-pintar-each': bottle, 'plate-each': plate,
    'tissue-box-each': tissue_box, 'charger-each': charger, 'folding-umbrella-each': umbrella,
    'storage-tray-each': lambda: storage_tray('s'), 'storage-tray-each|m': lambda: storage_tray('m'), 'storage-tray-each|l': lambda: storage_tray('l'),
    'drinking-glass-each': drinking_glass, 'earphone-each': earphone,
}

ids = list(BUILD) if which == ['all'] else which
for key in ids:
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear(); IMGS.clear(); PARTS.clear()
    BUILD[key]()
    pid, var = (key.split('|') + [None])[:2]
    bpy.ops.object.select_all(action='DESELECT')
    for o in PARTS: o.select_set(True)
    bpy.context.view_layer.objects.active = PARTS[0]; bpy.ops.object.join(); ob = bpy.context.active_object; ob.name = pid
    zmin = min((ob.matrix_world @ v.co).z for v in ob.data.vertices)
    if abs(zmin) > 1e-5: ob.data.transform(T(0, 0, -zmin))   # alas tepat di z = 0
    out = os.path.join(root, 'assets/items', pid, 'model.glb' if not var else 'model-' + var + '.glb'); os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_apply=True, export_extras=True)
    print('LIFE', key, 'cm', [round(x * 100, 1) for x in ob.dimensions], 'zmin', round(zmin * 1000, 2), 'mm', 'tris', sum(len(p.vertices) - 2 for p in ob.data.polygons),
          'mats', len(ob.data.materials), round(os.path.getsize(out) / 1024), 'KB', flush=True)
