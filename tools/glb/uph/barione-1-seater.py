# BARIONE 1 Seater · 80 × 80 × 82 (xionco.shop) · kursi lengan modern: lengan blok ±10 cm dengan puncak melengkung-S
# (rendah ±58 cm di depan sepanjang ±50 cm, naik ke ±70 cm di belakang), welt di tepi atas lengan; plint dudukan sampai bawah;
# dudukan ketat 14 cm (tinggi dudukan 45, lebar 60); sandaran ketat bertufting biskuit 4 × 3 dengan kancing, menonjol ±10 cm
# di atas rangka sandaran (aturan C115). Kaki baja hitam meruncing persegi 15 cm dengan pelat atas, masuk ±2 cm dari tepi.
# Kain Vienna (foto 05: #6e7074 · abu medium kebiruan).
import bpy, bmesh, math, mathutils
V = mathutils.Vector

W, D, H = .80, .80, .82
AW = .10                      # tebal lengan (lebar dudukan 60)
ZB, ZS = .15, .45             # bawah badan (kaki 15 cm) · tinggi dudukan
ZA_LO, ZA_HI = .585, .70      # puncak lengan depan / belakang


def arm_profile(n=14):
    """Profil lengan (y, z) berlawanan jarum jam; puncak depan rendah → lengkung S → puncak belakang tinggi."""
    y0, y1 = -D / 2, D / 2; rc = .035
    top = [(y0, ZB), (y1, ZB), (y1, ZA_HI), (.22, ZA_HI)]
    for i in range(1, n):
        t = i / n; s = t * t * (3 - 2 * t); top.append((.22 - .20 * t, ZA_HI - (ZA_HI - ZA_LO) * s))
    top.append((.02, ZA_LO))
    for i in range(0, 7):                                     # sudut depan-atas bulat
        a = math.pi / 2 * i / 6; top.append((y0 + rc - rc * math.sin(a), ZA_LO - rc + rc * math.cos(a)))
    return top


def arm(U, F, xa, xb):
    prof = arm_profile()
    bm = bmesh.new(); vs = [bm.verts.new((xa, y, z)) for y, z in prof]; f = bm.faces.new(vs)
    ex = bmesh.ops.extrude_face_region(bm, geom=[f]); nv = [e for e in ex['geom'] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(xb - xa, 0, 0), verts=nv); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new('arm'); bm.to_mesh(me); bm.free()
    o = U._obj(me, F, 'arm', smooth=True, uv=False)
    md = o.modifiers.new('bv', 'BEVEL'); md.width = .016; md.segments = 4; md.limit_method = 'ANGLE'; md.angle_limit = math.radians(25)
    md.use_clamp_overlap = True; U._apply(o, 'bv')
    for p in o.data.polygons: p.use_smooth = max(abs(c) for c in p.normal) < .999
    U.uvbox(o, o.data.materials[0].get('uvs', 1.0))
    # welt di tepi atas (luar & dalam): ikuti profil depan+atas, digeser ke tengah lengkung bevel
    pts2 = _offset([(-D / 2, ZB + .02)] + [p for p in reversed(prof) if p[1] > ZB + .001 and p[0] < D / 2 - 1e-6] + [(D / 2 - .02, ZA_HI)], .0045)
    for x in (xa + .0045, xb - .0045):
        U.tube([(x, y, z) for y, z in pts2], .0032, F, name='welt')


def _offset(pts, d):
    """Geser polyline 2D (y, z) ke dalam badan sejauh d (normal kiri dari arah jalan = ke dalam untuk urutan depan→belakang)."""
    out = []
    for i, (y, z) in enumerate(pts):
        a = V((*pts[max(0, i - 1)], 0)); b = V((*pts[min(len(pts) - 1, i + 1)], 0)); t = (b - a).normalized()
        n = V((t.y, -t.x, 0)); out.append((y + n.x * d, z + n.y * d))
    return out


def tufts(o, x0, x1, z0, z1, cols=4, rows=3, depth=.016, pw=.55, btn=.006, bsig=.011):
    """Tufting biskuit: tiap sel menggembung, lembah lembut di garis kolom/baris dalam + lekuk kancing di persilangan
    (muka depan digeser ke belakang +Y; bobot menurut normal sehingga sisi & belakang tak tersentuh)."""
    me = o.data; me.update()
    cw, ch = (x1 - x0) / cols, (z1 - z0) / rows
    xs = [x0 + cw * k for k in range(1, cols)]; zs = [z0 + ch * k for k in range(1, rows)]
    for v in me.vertices:
        c = v.co; w = max(0.0, min(1.0, (-v.normal.y - .3) / .4))
        if w <= 0: continue
        ux = min(1.0, min(abs(c.x - x) for x in xs) / (cw / 2)); uz = min(1.0, min(abs(c.z - z) for z in zs) / (ch / 2))
        puff = (math.sin(math.pi / 2 * ux) * math.sin(math.pi / 2 * uz)) ** pw
        bt = max(math.exp(-(((c.x - x) ** 2 + (c.z - z) ** 2) / bsig ** 2)) for x in xs for z in zs)
        v.co.y += w * (depth * (1 - puff) + btn * bt)
    me.update()


def build(U):
    F = U.fabric('#6f7276', 'linen')
    xi = W / 2 - AW
    for sx in (-1, 1):
        arm(U, F, *((-W / 2, -xi) if sx < 0 else (xi, W / 2)))
    yb = D / 2 - .085                                                    # muka depan rangka sandaran
    U.rbox(-xi - .003, xi + .003, yb, D / 2, ZB, H - .10, F, r=.02, name='backframe')      # 10 cm di bawah puncak bantal
    U.rbox(-xi - .003, xi + .003, -D / 2 + .012, yb + .01, ZB, ZS - .135, F, r=.018, name='plinth')
    U.cushion(-xi + .002, xi - .002, -D / 2 + .012, yb - .14, ZS - .145, ZS, F, axis='z', P=5, bend=1.5, start=.72, face=.03,
              keep=.4, name='seat')
    # sandaran bertufting: tanpa decimate dulu, alur & kancing, lalu decimate
    yt0, yt1, zt0 = yb - .165, yb + .005, ZS - .03
    o = U.cushion(-xi + .004, xi - .004, yt0, yt1, zt0, H, F, axis='y', P=5, bend=1.2, start=.62, face=.025, keep=1, lean=.1,
                  name='back')
    tufts(o, -xi + .004, xi - .004, ZS + .005, H - .01)
    dm = o.modifiers.new('dm', 'DECIMATE'); dm.ratio = .4; dm.use_collapse_triangulate = False; U._apply(o, 'dm')
    # kaki baja hitam: pelat atas + batang persegi meruncing + glide
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = sx * (W / 2 - .042), sy * (D / 2 - .042)
            U.rbox(cx - .022, cx + .022, cy - .022, cy + .022, ZB - .006, ZB + .002, 'black', r=.002, name='plate')
            o = U.lathe([(0, .004), (.007 * 1.414, .006), (.012 * 1.414, ZB - .006), (0, ZB - .006)], 'black', seg=4, c=(0, 0, 0), name='leg')
            o.data.transform(mathutils.Matrix.Translation((cx, cy, 0)) @ mathutils.Matrix.Rotation(math.pi / 4, 4, 'Z'))
            for p in o.data.polygons: p.use_smooth = False
            U.lathe([(0, 0), (.0085, 0), (.0085, .006), (0, .006)], 'plastic', seg=16, c=(cx, cy, 0), name='glide')
