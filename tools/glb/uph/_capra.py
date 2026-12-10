# Pembangun bersama keluarga CAPRA (Deluxe & Signature): 1S / 2S / 3S / ottoman — dimuat lewat importlib oleh tools/glb/uph/capra-*.py.
# Bahasa desain (foto xionco.shop): cangkang "bingkai" faux leather cokelat-karamel tipis (lengan panel ±5,5 cm, panel sandaran,
# rel dasar di bawah dudukan) membentuk kotak tegas; di dalamnya jok faux leather abu muda: dudukan tebal bermahkota, bantal
# sandaran per dudukan bersandar miring (menonjol di atas cangkang), lapisan dalam lengan abu, alas dek abu tipis di atas rel.
# Kaki kayu mindi cat hitam meruncing, miring keluar ke arah sudut (splay). Bantal pelengkap sesuai paket toko: 2 bantal panjang
# (60 × 30) bersandar di lengan; 2S/3S + bantal kotak oranye-khaki & bantal kotak abu.
# Material: jok abu = U.leather (role fabric → ikut warna Customize), cangkang & bantal oranye = leather-faux role baked (tetap).
import math, mathutils
V = mathutils.Vector
Mx = mathutils.Matrix

GREY = '#b8b6b1'      # jok abu muda (foto 01/05: #a5a19c bayangan … #c9c7c3 terang)
TAN = '#a5693f'       # cangkang karamel (foto 05: rel #ab6a39, lengan #955a2d)
ORANGE = '#b4723f'    # bantal kotak khaki/oranye (foto 05)


def mats(U):
    U.SPEC.setdefault('catkaki', ('kayu mindi cat hitam', '#1e1b19', 0, .5, 'baked'))
    return U.leather(GREY), 'lib:leather-faux#%s@baked' % TAN.lstrip('#'), 'lib:leather-faux#%s@baked' % ORANGE.lstrip('#')


def about(o, pivot, R):
    """Putar mesh objek o dengan matriks R (4×4) di sekitar titik pivot."""
    p = V(pivot); o.data.transform(Mx.Translation(p) @ R @ Mx.Translation(-p)); o.data.update(); return o


def center(o):
    vs = [v.co for v in o.data.vertices]; return V([(min(c[k] for c in vs) + max(c[k] for c in vs)) / 2 for k in range(3)])


# ---- C123 (pemilik 5 Des: "bantal2 masih banyak yang menimpa dan hilang detail") — bantal lepas hanya MENEMPEL, tidak menembus.
# Diukur dengan paritas sinar (mesh tertutup); tools/glb/uph_overlap.py memakai cara yang sama untuk laporan.
_RAYS = (V((.577, .577, .577)), V((-.6, .2, .77)).normalized())


def _tree(o):
    from mathutils.bvhtree import BVHTree
    mw = o.matrix_world
    return BVHTree.FromPolygons([mw @ v.co for v in o.data.vertices], [p.vertices[:] for p in o.data.polygons])


def _inside(t, p):
    for d in _RAYS:
        o, n = p.copy(), 0
        for _ in range(64):
            hit = t.ray_cast(o, d)
            if hit[0] is None: break
            n += 1; o = hit[0] + d * 1e-5
        if n % 2 == 0: return False
    return True


def penetration(o, trees, every=3):
    """Kedalaman terdalam (m) titik-titik o yang berada di dalam salah satu mesh pada `trees`."""
    mw, worst = o.matrix_world, 0.0
    vs = o.data.vertices
    for i in range(0, len(vs), every):
        p = mw @ vs[i].co
        for t in trees:
            if _inside(t, p): worst = max(worst, t.find_nearest(p)[3])
    return worst


def settle(o, others, d, tol=.006, step=.004, maxd=.18):
    """Geser o sedikit demi sedikit sampai tembusnya ke `others` ≤ tol (bantal bersandar, bukan menembus). Arah tiap langkah:
    menjauh dari pusat benda yang paling dalam ditembus (bidang datar) + arah dasar d (mis. maju & sedikit naik)."""
    trees, d, moved = [_tree(x) for x in others], V(d).normalized(), 0.0
    cs = [center(x) for x in others]
    while moved < maxd:
        worst, wi = 0.0, -1
        for i, t in enumerate(trees):
            p = penetration(o, [t])
            if p > worst: worst, wi = p, i
        if worst <= tol: break
        away = center(o) - cs[wi]; away.z = 0
        dirv = (away.normalized() if away.length > 1e-4 else V((0, 0, 0))) + d
        o.data.transform(Mx.Translation(dirv.normalized() * step)); o.data.update(); moved += step
    return moved


def splay_legs(U, W, D, ztop, inset_x, inset_y, a=math.radians(12), r0=.022, r1=.012, embed=.02, mk='catkaki'):
    """4 kaki kayu meruncing, miring keluar diagonal. (inset_x, inset_y) = pusat pangkal dari tepi badan; kaki bawah tetap
    masuk ±4–5 cm dari tepi (aturan pemilik C116)."""
    L = (ztop + embed - r1 * math.sin(a)) / math.cos(a)
    prof = [(0, 0), (r1 * .92, 0), (r1, .003), (r0 * .97, L - .004), (r0, L), (0, L)]
    out = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = sx * (W / 2 - inset_x), sy * (D / 2 - inset_y)
            o = U.lathe(prof, mk, seg=24, c=(0, 0, 0), name='leg')
            d = V((sx, sy, 0)).normalized(); axis = V((d.y, -d.x, 0))
            o.data.transform(Mx.Translation((0, 0, -L))); o.data.transform(Mx.Rotation(a, 4, axis))
            o.data.transform(Mx.Translation((cx, cy, ztop + embed))); o.data.update(); out.append(o)
    return out


def vary(o, seed, amp=.0035, freq=7.0):
    """Variasi kecil per bantal (video-upholstery §3: pengganti cloth brush di CLI) — noise sepanjang normal, ≤ 3–5 mm."""
    from mathutils import noise
    off = V((seed * 7.31 + 1.7, seed * 3.17 - 4.2, seed * 5.13 + 2.9)); o.data.update()
    for v in o.data.vertices: v.co += v.normal * amp * noise.noise(v.co * freq + off)
    o.data.update(); return o


def pillow(U, mk, cx, cy, z0, w, h, t, lean=.3, yaw=0.0, ztop=None, name='pillow'):
    """Bantal kotak lepas (40 × 40) bersandar: tebal ke belakang, miring `lean`, diputar `yaw` di sumbu tegak; puncak ≤ ztop."""
    o = U.cushion(cx - w / 2, cx + w / 2, cy - t / 2, cy + t / 2, z0, z0 + h, mk, axis='y', P=5, bend=6, start=.38, face=.025,
                  lean=lean, keep=.45, name=name)
    if yaw: about(o, (cx, cy, z0), Mx.Rotation(yaw, 4, 'Z'))
    if ztop is not None:
        dz = ztop - max(v.co.z for v in o.data.vertices)
        if dz < 0: o.data.transform(Mx.Translation((0, 0, dz))); o.data.update()
    return o


def bolster(U, mk, x0, x1, y0, y1, z0, z1, tilt):
    """Bantal panjang (60 × 30) tegak bersandar di lengan: tebal searah x, panjang searah y, miring `tilt` (rad) di sumbu y."""
    L, t, h = y1 - y0, x1 - x0, z1 - z0
    o = U.cushion(-L / 2, L / 2, -t / 2, t / 2, 0, h, mk, axis='y', P=6, bend=3, start=.45, face=.025, keep=.45, name='bolster')
    o.data.transform(Mx.Rotation(math.pi / 2, 4, 'Z')); o.data.transform(Mx.Rotation(tilt, 4, 'Y'))
    o.data.transform(Mx.Translation(((x0 + x1) / 2, (y0 + y1) / 2, z0))); o.data.update(); return o


def welt(U, o, mk, z0, z1, r=.0035):
    """Welt (piping) di garis pertemuan muka atas & sisi bantal bermahkota: tingkat tertinggi yang lebarnya masih ≥ 96 % lebar maks."""
    vs = [v.co for v in o.data.vertices]; n = 40; ext = []
    for i in range(n):
        za, zb = z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n
        xs = [abs(c.x) + abs(c.y) * 1e-3 for c in vs if za <= c.z < zb]; ext.append((max(xs) if xs else 0, (za + zb) / 2))
    m = max(e for e, _ in ext); zz = max(z for e, z in ext if e >= .96 * m)
    for ring in U._slice_rings(o.data, zz): U.tube(ring, r, mk, closed=True, name='welt')
    return zz


def sofa(U, W, D, H, seats, pillows=()):
    """W, D, H dalam meter. seats = jumlah bantal dudukan (& sandaran). pillows = [('orange'|'grey', x, lean, yaw), …]."""
    G, T, O = mats(U)
    at, bt = .055, .055                  # tebal panel lengan & panel sandaran
    zl, zr = .115, .18                   # bawah cangkang (pangkal kaki) · atas rel dasar
    zarm = H - .06                       # atas lengan & panel sandaran (bantal sandaran menonjol 6 cm, aturan C115)
    zs = .405                            # tinggi dudukan (toko: 40 cm, tebal 18 cm)
    xi = W / 2 - at                      # muka dalam cangkang lengan
    xl = xi - .014                       # muka lapisan dalam abu
    yb = D / 2 - bt                      # muka dalam panel sandaran
    # cangkang karamel
    for sx in (-1, 1):
        xa, xb = (-W / 2, -xi) if sx < 0 else (xi, W / 2)
        U.rbox(xa, xb, -D / 2, D / 2, zl, zarm, T, r=.013, name='arm')
    U.rbox(-xi - .002, xi + .002, yb, D / 2, zl, zarm, T, r=.012, name='backpanel')
    U.rbox(-xi - .002, xi + .002, -D / 2, yb + .002, zl, zr, T, r=.01, name='rail')
    # bagian dalam abu: lapisan lengan & sandaran (bawah bantal dudukan tenggelam di rel → hanya celah gelap tipis)
    for sx in (-1, 1):
        xa, xb = (-xi - .002, -xl) if sx < 0 else (xl, xi + .002)
        U.rbox(xa, xb, -D / 2 + .012, yb + .002, zr - .004, zarm - .018, G, r=.006, name='armlining')
    U.rbox(-xl, xl, yb - .012, yb + .002, zr - .004, zarm - .03, G, r=.005, name='backlining')
    # dudukan & sandaran per dudukan
    cw = 2 * xl / seats; tb = .20
    seats_o, backs_o = [], []
    for k in range(seats):
        xa, xb = -xl + k * cw + (-.003 if k else .002), -xl + (k + 1) * cw - (-.003 if k < seats - 1 else .002)   # dudukan rapat
        o = U.cushion(xa, xb, -D / 2 + .016, yb - .004, zr - .025, zs, G, axis='z', P=7, bend=20, start=.8, face=.03, keep=.25,
                      name='seat')
        vary(o, k); seats_o.append(o)
        # sandaran: kemiringan sedikit berbeda per bantal (3–5°) supaya tidak tampak kembar.
        # C123: pangkal sandaran duduk DI ATAS dudukan (tenggelam 1,5 cm, dulu 3,5 cm → garis pertemuan dudukan-sandaran hilang)
        lean = .14 + (.06 if k % 2 else 0) - (.02 if k == 2 else 0)
        o = U.cushion(xa + .004, xb - .004, yb - .012 - tb - .02, yb - .012 - .02, zs - .015, H, G, axis='y', P=6, bend=10, start=.62,
                      face=.03, lean=lean, keep=.28, name='back')
        vary(o, 10 + k); backs_o.append(o)
    soft = seats_o + backs_o
    # bantal panjang 60 × 30 bersandar di lengan: duduk di atas dudukan (tenggelam 1 cm), lalu digeser maju sampai hanya menempel
    yf = yb - .012 - tb + .02                     # muka depan bantal sandaran (kira-kira)
    for sx in (-1, 1):
        t, L, h = .17, .50, .30
        x0, x1 = (xl - t - .036, xl - .036) if sx > 0 else (-xl + .036, -xl + t + .036)
        o = vary(bolster(U, G, x0, x1, yf - L, yf, zs - .01, zs - .01 + h, sx * .13), 20 + sx)
        settle(o, soft, (0, -1, .15)); soft.append(o)
    # bantal kotak: yang disebut belakangan berdiri di DEPAN (foto 01/05: oranye di depan abu), masing-masing hanya menempel
    for i, (kind, px, lean, yaw) in enumerate(pillows):
        o = pillow(U, O if kind == 'orange' else G, px, yb - .032 - tb - .075 - .09 * i, zs - .008, .33, .33, .115, lean=lean, yaw=yaw,
                   ztop=H - .006)
        settle(o, soft, (0, -1, .12)); soft.append(o)
    splay_legs(U, W, D, zl, .08, .075)


def ottoman(U, W, D, H):
    """Ottoman CAPRA: baki karamel (rel ±6,5 cm + bibir tipis), dek abu, bantal tebal bermahkota dengan welt atas, kaki splay."""
    G, T, O = mats(U)
    zl, zr = .115, .18
    # C123 (pemilik 5 Des: "basenya terlalu lebar, dan ada sisi yang keluar … dudukannya lebih besar supaya fill semua dasaran"):
    # foto 10 — bantal mengisi penuh sampai tepi, baki karamel hanya pita di bawahnya. Bantal = ukuran toko (72 × 72) dan pangkalnya
    # tenggelam ke baki; dek abu tidak perlu lagi. Ukuran baki DIUKUR dari bantal: lebar bantal tepat di ketinggian atas baki
    # dikurangi 6 mm per sisi → muka atas baki selalu tertutup bantal, yang tampak hanya pita karamel di bawahnya (lengkung bawah
    # bantal hasil cloth pressure membuat baki seukuran bantal tetap terlihat di depan).
    o = U.cushion(-W / 2, W / 2, -D / 2, D / 2, zr - .05, H, G, axis='z', P=7, bend=15, start=.72, face=.03, name='seat')
    vary(o, 3)
    near = [v.co for v in o.data.vertices if abs(v.co.z - (zr + .004)) < .006]
    tw = 2 * min(max(abs(c.x) for c in near if abs(c.y) < D * .3), W / 2) - .012
    td = 2 * min(max(abs(c.y) for c in near if abs(c.x) < W * .3), D / 2) - .012
    U.rbox(-tw / 2, tw / 2, -td / 2, td / 2, zl, zr, T, r=.01, name='tray')
    welt(U, o, G, zr, H)
    splay_legs(U, tw, td, zl, .07, .07)
    print('OTTOMAN baki %.1f × %.1f cm (bantal %.0f × %.0f)' % (tw * 100, td * 100, W * 100, D * 100), flush=True)
