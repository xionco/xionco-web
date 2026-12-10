# Helper bersama batch A (sf2s-x58, sf3s-142/124/042/027/x74/x07) — dipakai lewat importlib dari file produk:
#   import importlib.util, os
#   _s = importlib.util.spec_from_file_location('_batchA', os.path.join(os.path.dirname(__file__), '_batchA.py'))
#   B = importlib.util.module_from_spec(_s); _s.loader.exec_module(B)
# Isi: prism (profil 2D diekstrusi + bevel → sandaran miring, lengan bersudut, bolster segitiga), welt di sepanjang tepi.
import bpy, bmesh, math, mathutils
V = mathutils.Vector


def _smooth_by_angle(o, deg=32):
    me = o.data
    for p in me.polygons: p.use_smooth = True
    try:
        me.set_sharp_from_angle(angle=math.radians(deg))
    except Exception:
        pass


def prism(U, prof, a0, a1, mk, axis='x', r=.015, seg=4, name='prism', smooth=32):
    """Profil 2D `prof` [(u, v), …] (berlawanan/searah jarum jam bebas) diekstrusi sepanjang `axis` dari a0 ke a1, lalu
    tepi dibevel r (hanya sudut > 25°). axis 'x' → prof = (y, z); 'y' → (x, z); 'z' → (x, y)."""
    def P(u, v, a):
        return {'x': (a, u, v), 'y': (u, a, v), 'z': (u, v, a)}[axis]
    bm = bmesh.new()
    A = [bm.verts.new(P(u, v, a0)) for u, v in prof]
    Bv = [bm.verts.new(P(u, v, a1)) for u, v in prof]
    n = len(prof)
    for i in range(n):
        bm.faces.new((A[i], A[(i + 1) % n], Bv[(i + 1) % n], Bv[i]))
    bm.faces.new(A[::-1]); bm.faces.new(Bv)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = U._obj(me, mk, name, smooth=False, uv=False)
    if r > .0005:
        md = o.modifiers.new('bv', 'BEVEL'); md.width = r; md.segments = seg; md.limit_method = 'ANGLE'
        md.angle_limit = math.radians(25); md.use_clamp_overlap = True; md.harden_normals = False
        U._apply(o, 'bv')
    # n-gon tutup → segitiga agar ekspor/decimate rapi
    bm = bmesh.new(); bm.from_mesh(o.data)
    big = [f for f in bm.faces if len(f.verts) > 4]
    if big: bmesh.ops.triangulate(bm, faces=big)
    bm.to_mesh(o.data); bm.free()
    _smooth_by_angle(o, smooth)
    U.uvbox(o, o.data.materials[0].get('uvs', 1.0))
    return o


def welt(U, pts, mk, r=.0035, closed=False):
    """welt/piping Ø 7 mm di sepanjang titik."""
    return U.tube(pts, r, mk, closed=closed, name='welt')


def rounded_rect_pts(x0, x1, y0, y1, rad, n=6):
    """titik keliling persegi panjang bersudut bulat (bidang u,v) — untuk profil prism."""
    rad = min(rad, (x1 - x0) / 2 - 1e-5, (y1 - y0) / 2 - 1e-5)
    cs = [(x1 - rad, y1 - rad, 0), (x0 + rad, y1 - rad, 90), (x0 + rad, y0 + rad, 180), (x1 - rad, y0 + rad, 270)]
    out = []
    for cx, cy, a in cs:
        for k in range(n + 1):
            t = math.radians(a + 90 * k / n); out.append((cx + rad * math.cos(t), cy + rad * math.sin(t)))
    return out


def soft_block(U, x0, x1, y0, y1, z0, z1, mk, r=.04, rpos=None, rneg=None, crown=0.0, bulge=0.0, side=0.0, noise=.0015,
               seed=0, face=None, name='softblock'):
    """Blok jok padat (busa + Dacron) yang dipetakan dari kubus berpetak rapat ke kotak bersudut bulat:
    r = jari-jari tepi (bisa per sisi: rpos=(rx+, ry+, rz+), rneg=(rx-, ry-, rz-)), crown = gembung muka atas (m),
    bulge = gembung muka depan (−y), side = gembung muka samping (±x), noise = gelombang halus acak ≤ 2 mm (variasi per bantal,
    pengganti cloth-brush di CLI). Dipakai untuk blok dudukan monolit, lengan empuk, bantal sandaran boks."""
    import random
    rng = random.Random(seed)
    W, D, T = x1 - x0, y1 - y0, z1 - z0
    h = (W / 2, D / 2, T / 2)
    rp = list(rpos or (r, r, r)); rn = list(rneg or (r, r, r))
    for k in range(3):
        rp[k] = max(1e-4, min(rp[k], h[k] * .98)); rn[k] = max(1e-4, min(rn[k], h[k] * .98))
    f = face or max(.008, min(.02, min(rp + rn) / 3.2))
    bm = U._grid_box(W, D, T, f)
    ph = [rng.uniform(0, 6.28) for _ in range(6)]
    for v in bm.verts:
        p = v.co.copy(); q = [0.0, 0.0, 0.0]; d = [0.0, 0.0, 0.0]
        for k in range(3):
            lo, hi = -h[k] + rn[k], h[k] - rp[k]
            c = min(max(p[k], lo), hi); rr = rp[k] if p[k] > c else rn[k]
            q[k] = c; d[k] = (p[k] - c) / rr
        L = math.sqrt(sum(x * x for x in d))
        o = [q[k] + (d[k] / L * (rp[k] if d[k] > 0 else rn[k]) if L > 1e-9 else 0) for k in range(3)]
        u = [o[k] / h[k] for k in range(3)]
        bell = lambda a: max(0.0, 1 - a * a)
        o[2] += crown * bell(u[0]) * bell(u[1]) * max(0.0, u[2]) ** 2
        o[1] -= bulge * bell(u[0]) * bell(u[2]) * max(0.0, -u[1]) ** 2
        o[0] += side * bell(u[1]) * bell(u[2]) * (abs(u[0]) ** 2) * (1 if u[0] > 0 else -1)
        if noise:
            n = (math.sin(u[0] * 3.1 + ph[0]) * math.sin(u[1] * 2.3 + ph[1]) + .6 * math.sin(u[0] * 7.3 + u[2] * 5.1 + ph[2]) * math.sin(u[1] * 6.1 + ph[3]))
            nn = V(d).normalized() if L > 1e-9 else V((0, 0, 1))
            for k in range(3): o[k] += nn[k] * noise * n * .6
        v.co = V(o)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    lo = [min(v.co[k] for v in me.vertices) for k in range(3)]; hi = [max(v.co[k] for v in me.vertices) for k in range(3)]
    tgt = ((x0, x1), (y0, y1), (z0, z1))
    for v in me.vertices:
        for k in range(3):
            v.co[k] = tgt[k][0] + (v.co[k] - lo[k]) / max(1e-9, hi[k] - lo[k]) * (tgt[k][1] - tgt[k][0])
    o = U._obj(me, mk, name, smooth=True, uv=True)
    return o


def tilt(o, ang, pivot, axis='X'):
    """putar mesh objek `ang` rad di sekitar titik pivot (variasi bantal sandaran / sandaran miring)."""
    M = mathutils.Matrix.Translation(pivot) @ mathutils.Matrix.Rotation(ang, 4, axis) @ mathutils.Matrix.Translation(-V(pivot))
    o.data.transform(M); o.data.update(); return o


def inset_poly(pts, d):
    """offset poligon cembung ke dalam sejauh d (miter) — untuk welt di tepi muka ujung prism."""
    n = len(pts); A = 0
    for i in range(n):
        A += pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1]
    s = 1 if A > 0 else -1                                    # CCW → normal dalam = kiri
    lines = []
    for i in range(n):
        (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % n]
        dx, dy = x1 - x0, y1 - y0; L = math.hypot(dx, dy) or 1e-9
        nx, ny = -dy / L * s, dx / L * s
        lines.append(((x0 + nx * d, y0 + ny * d), (dx, dy)))
    out = []
    for i in range(n):
        (p, u), (q, v) = lines[i - 1], lines[i]
        den = u[0] * v[1] - u[1] * v[0]
        if abs(den) < 1e-12: out.append(q); continue
        t = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / den
        out.append((p[0] + u[0] * t, p[1] + u[1] * t))
    return out


def prism_welts(U, prof, a0, a1, mk, axis='x', r=.02, wr=.0032):
    """welt di kedua muka ujung prism (mengikuti profil, di tengah lengkung bevel r)."""
    o = r * .29
    ip = inset_poly(prof, o)
    for a in (a0 + o, a1 - o):
        P = [{'x': (a, u, v), 'y': (u, a, v), 'z': (u, v, a)}[axis] for u, v in ip]
        welt(U, P, mk, r=wr, closed=True)
