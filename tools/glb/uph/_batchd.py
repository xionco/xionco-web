# Helper batch D (C120, 26 Nov 2026) — dipakai file produk tools/glb/uph/<id>.py batch D (GUISE ottoman/bench/kursi, kursi kayu,
# sofa bed, ranjang). Tidak mengubah upholstery.py: hanya membangun di atasnya (U._obj, U._apply, U.rbox, U.cushion).
#   load(U)            → modul ini (dipanggil: H = load() di build)
#   frustum(...)       batang persegi meruncing a→b (kaki tirus/serong, tiang sandaran)
#   rrect(...)         titik persegi bertepi bulat (jalur piping/welt)
#   tuft(...)          tufting grid "biscuit": lekuk kancing + lipatan kanal di atas & sisi bantal (setelah cloth)
#   buttons(...)       kancing bungkus kain di dasar lekuk
#   decimate(o, r)     kurangi segitiga satu bagian
#   bend(o, spine)     lengkungkan bagian lurus mengikuti tulang (kasur ranjang elektrik, sandaran kursi melengkung)
#   loft(...)          pelat profil 2D (poligon XZ / XY) diekstrusi — panel samping, dudukan bentuk, papan sandaran
import bpy, bmesh, math, mathutils
V = mathutils.Vector


def frustum(U, a, b, ta, tb, mk, ta2=None, tb2=None, r=.003, name='leg', seg=2):
    """Batang persegi meruncing dari a (penampang ta × ta2) ke b (tb × tb2). Sumbu penampang mengikuti dunia (x, y)."""
    a, b = V(a), V(b); d = b - a; L = d.length; d.normalize()
    up = V((0, 0, 1)) if abs(d.z) < .9 else V((1, 0, 0))
    n = d.cross(up).normalized(); s = d.cross(n)
    ta2 = ta2 or ta; tb2 = tb2 or tb
    bm = bmesh.new(); vs = []
    for e, t1, t2 in ((0, ta, ta2), (L, tb, tb2)):
        for sw, st in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            vs.append(bm.verts.new(a + d * e + n * sw * t1 / 2 + s * st * t2 / 2))
    for k in range(4): bm.faces.new((vs[k], vs[(k + 1) % 4], vs[4 + (k + 1) % 4], vs[4 + k]))
    bm.faces.new(vs[:4][::-1]); bm.faces.new(vs[4:]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if r: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=seg, affect='EDGES', clamp_overlap=True)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = U._obj(me, mk, name, smooth=False)
    smooth_by_angle(o, 30)          # muka datar tetap rata (tanpa gradasi), hanya bevel yang halus
    return o


def rrect(x0, x1, y0, y1, r, z, n=8):
    """Titik jalur persegi bertepi bulat pada tinggi z (berlawanan jarum jam dari kanan-depan)."""
    pts = []
    for cx, cy, a0 in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)):
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n); pts.append((cx + r * math.cos(a), cy + r * math.sin(a), z))
    return pts


def _ss(e0, e1, x):
    t = min(1, max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t)


def tuft(o, xs, ys, btn=.014, crease=.006, sb=.02, sc=.007, side=True, side_lo=.12, side_hi=.55, edge_btn=0.0,
         plane='z', inner=None):
    """Tufting grid pada bantal `o` (koordinat dunia, setelah U.cushion keep=1).
    xs, ys: garis kanal (posisi dunia) di bidang atas; kancing di tiap persilangan (dalam `inner` bila diberi).
    plane 'z' = muka atas (dudukan/ottoman); 'y' = muka depan (−Y) bantal sandaran: xs = garis tegak (x), ys = garis datar (z).
    side: kanal juga turun di sisi (memudar dari atas ke bawah)."""
    me = o.data; me.update()
    pos = [v.co.copy() for v in me.vertices]; nor = [v.normal.copy() for v in me.vertices]
    if plane == 'z':
        hz = [p.z for p in pos]; h0, h1 = min(hz), max(hz)
    else:
        hz = [-p.y for p in pos]; h0, h1 = min(hz), max(hz)
    pts = [(x, y) for x in xs for y in ys]
    for i, (p, n) in enumerate(zip(pos, nor)):
        if plane == 'z': u, w, nf, na, nb, hh = p.x, p.y, n.z, n.y, n.x, p.z
        else: u, w, nf, na, nb, hh = p.x, p.z, -n.y, n.z, n.x, -p.y
        cu = max((math.exp(-((u - x) / sc) ** 2) for x in xs), default=0)
        cw = max((math.exp(-((w - y) / sc) ** 2) for y in ys), default=0)
        bt = max((math.exp(-((u - x) ** 2 + (w - y) ** 2) / sb ** 2) for x, y in pts), default=0)
        wt = max(0.0, nf) ** 2
        d = wt * (crease * max(cu, cw) + btn * bt)
        if side:
            f = _ss(side_lo, side_hi, (hh - h0) / max(1e-6, h1 - h0))
            d += crease * f * (na * na * cu + nb * nb * cw)
        me.vertices[i].co = p - n * d
    me.update(); return o


def surf_at(o, x, y, plane='z'):
    """Titik permukaan terluar bantal di (x, y) — z teratas (plane z) atau y terdepan (plane y, y = z dunia)."""
    best, bp = 1e9, None
    for v in o.data.vertices:
        if plane == 'z':
            if v.normal.z < .7: continue
            d = (v.co.x - x) ** 2 + (v.co.y - y) ** 2
        else:
            if v.normal.y > -.7: continue
            d = (v.co.x - x) ** 2 + (v.co.z - y) ** 2
        if d < best: best, bp = d, (v.co.copy(), v.normal.copy())
    return bp


def buttons(U, o, xs, ys, mk, r=.008, h=.005, plane='z'):
    out = []
    for x in xs:
        for y in ys:
            p, n = surf_at(o, x, y, plane)
            prof = [(0, -h * .3), (r, -h * .3), (r * .98, h * .35), (r * .7, h * .8), (0, h)]
            b = U.lathe(prof, mk, seg=16, name='button')
            q = n.to_track_quat('Z', 'Y'); b.data.transform(mathutils.Matrix.Translation(p) @ q.to_matrix().to_4x4()); out.append(b)
    return out


def conform(o, x0, x1, y0, y1, z0, z1, r, amount=.7, crown=0.0, crown_axis='z', rz=None):
    """Tarik bantal cloth ke kotak bertepi bulat (sisi busa tegak, sudut radius r) sebanyak `amount` (0..1);
    sisa kerut cloth tetap. crown: muka atas (axis z) / depan (axis y = muka −Y) menggembung di tengah.
    rz: radius tepi bawah/belakang lain (None = r)."""
    c = V(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); h = V(((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2))
    for v in o.data.vertices:
        p = v.co - c
        rr = r
        if rz is not None and ((crown_axis == 'z' and p.z < 0) or (crown_axis == 'y' and p.y > 0)): rr = rz
        ax = 2 if crown_axis == 'z' else 1          # sumbu tebal: radius rr; sumbu lain: radius r (sudut denah tetap)
        rad = [r, r, r]; rad[ax] = rr
        hi = V([max(0, h[i] - rad[i]) for i in range(3)])
        inner = V([max(-hi[i], min(hi[i], p[i])) for i in range(3)])
        dv = p - inner
        if dv.length < 1e-6:
            k = max(range(3), key=lambda i: abs(p[i]) / max(1e-6, h[i])); q = p.copy(); q[k] = math.copysign(h[k], p[k])
        else:
            dn = V([dv[i] / max(1e-6, rad[i]) for i in range(3)]).normalized()
            q = inner + V([dn[i] * rad[i] for i in range(3)])
        if crown:
            if crown_axis == 'z' and q.z > hi.z - 1e-6:
                f = (1 - min(1, (q.x / h.x) ** 2)) * (1 - min(1, (q.y / h.y) ** 2)); q.z += crown * f * min(1, (q.z - hi.z + 1e-4) / max(1e-4, rad[2]))
            if crown_axis == 'y' and q.y < -hi.y + 1e-6:
                f = (1 - min(1, (q.x / h.x) ** 2)) * (1 - min(1, (q.z / h.z) ** 2)); q.y -= crown * f * min(1, (-q.y - hi.y + 1e-4) / max(1e-4, rad[1]))
        v.co = c + p.lerp(q, amount)
    o.data.update(); return o


def upath(a, yb, yf, rc, n_side=24, n_arc=14, n_back=16, bulge=0.0):
    """Garis luar denah U (cangkang kursi): kiri depan (−a, yf) → belakang → kanan depan (a, yf). Sudut belakang radius rc.
    bulge: punggung melengkung keluar (m) di tengah. Hasil [(x, y), ...]."""
    pts = []
    for k in range(n_side): pts.append((-a, yf + (yb - rc - yf) * k / n_side))
    for k in range(n_arc + 1):
        t = math.radians(180 - 90 * k / n_arc); pts.append((-a + rc + rc * math.cos(t), yb - rc + rc * math.sin(t)))
    for k in range(1, n_back):
        x = -a + rc + (2 * a - 2 * rc) * k / n_back; pts.append((x, yb + bulge * (1 - (x / (a - rc)) ** 2)))
    for k in range(n_arc + 1):
        t = math.radians(90 - 90 * k / n_arc); pts.append((a - rc + rc * math.cos(t), yb - rc + rc * math.sin(t)))
    for k in range(1, n_side + 1): pts.append((a, yb - rc + (yf - yb + rc) * k / n_side))
    return pts


def sweep(U, path, zf, t, mk, flare=None, nr=8, name='shell', rbot=0.0, rtop=None):
    """Dinding jok / lengan kayu disapu sepanjang garis luar denah `path` [(x, y)].
    zf(i, s, N) → (z0, z1): alas & puncak penampang di titik i (s = panjang busur 0..1, N = normal keluar (nx, ny)).
    t: tebal ke dalam (angka atau fungsi (i, s, N)); rtop: radius sudut atas (None = setengah tebal → puncak bulat);
    rbot: radius sudut bawah (0 = alas rata). flare(i, s, N) → m dinding miring keluar di puncak. Ujung ditutup rata."""
    P = [V((x, y, 0)) for x, y in path]; n = len(P)
    L = [0.0]
    for i in range(1, n): L.append(L[-1] + (P[i] - P[i - 1]).length)
    bm = bmesh.new(); rings = []
    for i in range(n):
        T = (P[min(n - 1, i + 1)] - P[max(0, i - 1)]); T.z = 0; T.normalize(); N = V((-T.y, T.x, 0))
        s = L[i] / L[-1]; z0, z1 = zf(i, s, (N.x, N.y)); fl = flare(i, s, (N.x, N.y)) if flare else 0.0
        tv = t(i, s, (N.x, N.y)) if callable(t) else t
        tt = min(tv, (z1 - z0) * .95 if not rbot else 1e9)
        h = z1 - z0
        r1 = min(tt / 2 if rtop is None else rtop, h / 2 * .98, tt * .495); r0 = min(rbot, h / 2 * .98, tt * .495)
        prof = []
        def arc(cu, cz, r, a0, a1, k):
            for j in range(k + 1):
                a = math.radians(a0 + (a1 - a0) * j / k); prof.append((cu + r * math.cos(a), cz + r * math.sin(a)))
        # luar-bawah → luar-atas → dalam-atas → dalam-bawah (u: 0 luar, −tt dalam)
        if rbot: arc(-r0, z0 + r0, r0, -90, 0, nr // 2)
        else: prof.append((0.0, z0))
        arc(-r1, z1 - r1, r1, 0, 90, nr // 2); arc(-tt + r1, z1 - r1, r1, 90, 180, nr // 2)
        if rbot: arc(-tt + r0, z0 + r0, r0, 180, 270, nr // 2)
        else: prof.append((-tt, z0))
        pr = prof
        ring = []
        for u, z in pr:
            f = fl * (z - z0) / max(1e-6, z1 - z0)
            q = P[i] + N * (u + f); ring.append(bm.verts.new((q.x, q.y, z)))
        rings.append(ring)
    m = len(rings[0])
    for i in range(n - 1):
        for k in range(m):
            bm.faces.new((rings[i][k], rings[i][(k + 1) % m], rings[i + 1][(k + 1) % m], rings[i + 1][k]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = U._obj(me, mk, name, smooth=True); return o


def round_leg(U, top, bot, rt, rb, mk, seg=24, name='leg'):
    """Kaki bulat meruncing dari titik atas ke titik bawah (bisa serong)."""
    top, bot = V(top), V(bot); d = top - bot; L = d.length
    o = U.lathe([(0, 0), (rb * .94, 0), (rb, .003), (rt, L), (0, L)], mk, seg=seg, c=(0, 0, 0), name=name)
    q = d.normalized().to_track_quat('Z', 'Y')
    o.data.transform(mathutils.Matrix.Translation(bot) @ q.to_matrix().to_4x4()); o.data.update()
    U.uvbox(o, o.data.materials[0].get('uvs', 1.0)); return o


def clamp_floor(o, z=0.0):
    """Kaki serong: ratakan telapak ke lantai (titik di bawah z dinaikkan ke z)."""
    for v in o.data.vertices:
        if v.co.z < z: v.co.z = z
    o.data.update(); return o


def rot_x(o, ang, pivot):
    """Putar bagian di sumbu X dunia lewat titik pivot (ang > 0 = bagian atas condong ke belakang / +Y)."""
    M = mathutils.Matrix.Translation(V(pivot)) @ mathutils.Matrix.Rotation(-ang, 4, 'X') @ mathutils.Matrix.Translation(-V(pivot))
    o.data.transform(M); o.data.update(); return o


def decimate(U, o, ratio):
    if ratio >= 1: return o
    md = o.modifiers.new('dm', 'DECIMATE'); md.ratio = ratio; md.use_collapse_triangulate = False; U._apply(o, 'dm'); return o


def slice_axis(o, axis, step):
    """Tambah loop potongan tiap `step` m sepanjang sumbu (0 x, 1 y, 2 z) agar bisa dilengkungkan."""
    bm = bmesh.new(); bm.from_mesh(o.data)
    lo = min(v.co[axis] for v in bm.verts); hi = max(v.co[axis] for v in bm.verts)
    k = lo + step; no = [0, 0, 0]; no[axis] = 1
    while k < hi - step * .3:
        co = [0, 0, 0]; co[axis] = k
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no)
        k += step
    bm.to_mesh(o.data); bm.free(); o.data.update(); return o


def spine_from_angles(segs, ds=.005):
    """segs: [(panjang, sudut_awal_derajat, sudut_akhir_derajat), ...] → fungsi s → (pos (y, z), sudut rad). Sudut 0 = mendatar ke +Y."""
    S, P, A = [0.0], [(0.0, 0.0)], []
    th = []
    for L, a0, a1 in segs:
        n = max(1, int(L / ds))
        for k in range(n): th.append((L / n, math.radians(a0 + (a1 - a0) * _ss(0, 1, (k + .5) / n))))
    y, z, s = 0.0, 0.0, 0.0; A.append(th[0][1] if th else 0)
    for l, t in th:
        y += l * math.cos(t); z += l * math.sin(t); s += l; S.append(s); P.append((y, z)); A.append(t)
    def f(q):
        q = min(max(q, 0), S[-1]); import bisect; i = min(len(S) - 2, max(0, bisect.bisect_right(S, q) - 1)); t = (q - S[i]) / max(1e-9, S[i + 1] - S[i])
        return (P[i][0] + (P[i + 1][0] - P[i][0]) * t, P[i][1] + (P[i + 1][1] - P[i][1]) * t), A[i + 1]
    return f, S[-1]


def bend(o, spine, y0, z0, oy=0.0, oz=0.0, flip=1):
    """Lengkungkan bagian lurus: koordinat y (mulai y0) = panjang busur sepanjang tulang, z − z0 = jarak tegak lurus tulang.
    Hasil digeser ke (oy, oz). flip = −1 bila panjang dihitung ke arah −Y."""
    for v in o.data.vertices:
        s = (v.co.y - y0) * flip; t = v.co.z - z0
        (py, pz), a = spine(s)
        ny, nz = -math.sin(a), math.cos(a)
        v.co.y = oy + flip * (py + t * ny); v.co.z = oz + pz + t * nz
    o.data.update(); return o


def loft(U, poly, t, mk, plane='xz', off=0.0, r=.004, name='panel', seg=2, clamp=True):
    """Pelat dari poligon 2D (urut, tanpa titik ulang) diekstrusi setebal t.
    plane 'xz': poligon (x, z), tebal ke +Y mulai y = off. 'yz': (y, z), tebal ke +X mulai x = off. 'xy': (x, y), tebal ke +Z mulai z = off."""
    bm = bmesh.new()
    def P(u, w, e):
        if plane == 'xz': return (u, off + e, w)
        if plane == 'yz': return (off + e, u, w)
        return (u, w, off + e)
    a = [bm.verts.new(P(u, w, 0)) for u, w in poly]; b = [bm.verts.new(P(u, w, t)) for u, w in poly]
    n = len(poly)
    bm.faces.new(a[::-1]); bm.faces.new(b)
    for k in range(n): bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if r:
        cap = [e for e in bm.edges if not (len(e.link_faces) == 2 and abs(e.link_faces[0].normal.dot(e.link_faces[1].normal)) > .985)]
        bmesh.ops.bevel(bm, geom=cap, offset=r, segments=seg, affect='EDGES', clamp_overlap=clamp, profile=.5)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = U._obj(me, mk, name, smooth=False)
    for p in o.data.polygons: p.use_smooth = False
    return o


def round_extrude(U, poly, x0, x1, r, mk, n=8, dfac=None, name='round'):
    """Profil 2D (y, z) diekstrusi di sumbu X dari x0 ke x1 dengan tepi samping membulat radius r (seperempat lingkaran,
    profil di-offset ke dalam — bukan bevel, jadi tidak terjepit oleh sisi pendek). dfac(y, z) → 0..1 pengali radius per
    titik (mis. alas yang menapak lantai dibulatkan lebih kecil). Profil harus halus (sudut radius ≥ r)."""
    m = len(poly)
    area = sum(poly[i][0] * poly[(i + 1) % m][1] - poly[(i + 1) % m][0] * poly[i][1] for i in range(m)) / 2
    sgn = 1 if area > 0 else -1                           # CCW → normal dalam = kiri sisi
    inn = []
    for i in range(m):
        p0, p1, p2 = V(poly[i - 1]), V(poly[i]), V(poly[(i + 1) % m])
        e0 = (p1 - p0).normalized(); e1 = (p2 - p1).normalized()
        n0 = V((-e0.y, e0.x)) * sgn; n1 = V((-e1.y, e1.x)) * sgn
        nn = (n0 + n1); nn = nn.normalized() if nn.length > 1e-6 else n1
        c = max(.35, nn.dot(n1)); inn.append(nn / c)
    rings = []
    ks = list(range(n + 1))
    xs = [(x0 + r - r * math.cos(math.radians(90 * k / n)), r - r * math.sin(math.radians(90 * k / n))) for k in ks]
    xs = xs + [(x1 - r + r * math.cos(math.radians(90 * k / n)), r - r * math.sin(math.radians(90 * k / n))) for k in reversed(ks)]
    bm = bmesh.new()
    for x, d in xs:
        ring = []
        for i, (y, z) in enumerate(poly):
            f = dfac(y, z) if dfac else 1.0
            q = V((y, z)) + inn[i] * d * f
            ring.append(bm.verts.new((x if f > 0 or d == 0 else x, q.x, q.y)))
        rings.append(ring)
    for a, b in zip(rings[:-1], rings[1:]):
        for i in range(m): bm.faces.new((a[i], a[(i + 1) % m], b[(i + 1) % m], b[i]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = U._obj(me, mk, name, smooth=True)
    smooth_by_angle(o, 30)
    for p in o.data.polygons:                              # tutup samping rata: tanpa gradasi bayangan
        if abs(p.normal.x) > .9995 and min(abs(p.center.x - x0), abs(p.center.x - x1)) < 1e-4: p.use_smooth = False
    return o


def smooth_by_angle(o, deg=35):
    me = o.data
    for p in me.polygons: p.use_smooth = True
    try:
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(deg))
    except Exception:
        pass
    return o


def floor_all(U, z=0.0):
    """Akhir build: semua titik di bawah lantai (ujung kaki serong/tirus) diratakan ke z = 0 — alas tepat menapak."""
    for o in U.PARTS:
        if o.type != 'MESH': continue
        ch = False
        for v in o.data.vertices:
            if v.co.z < z: v.co.z = z; ch = True
        if ch: o.data.update()
