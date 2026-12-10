# Helper bersama batch B (C120 · 26 Nov 2026) — dimuat lewat importlib dari file produk batch B.
# Tidak mengubah upholstery.py; hanya menghitung kotak & memanggil U.*.
# Pemakaian di file produk:
#   import importlib.util, os
#   _s = importlib.util.spec_from_file_location('_batchB', os.path.join(os.path.dirname(__file__), '_batchB.py'))
#   B = importlib.util.module_from_spec(_s); _s.loader.exec_module(B)
import math


def back_geom(zbot, ztop, yrear, t, lean):
    """Kotak tegak (h, yc, zc) untuk bantal sandaran miring — lihat back_cushion."""
    s, c = math.sin(lean), math.cos(lean)
    h = (ztop - zbot - t * s) / c
    zc = zbot + t / 2 * s + h / 2 * c
    yc = yrear - (t / 2 * c + h / 2 * s)
    return h, yc, zc


def back_cushion(U, x0, x1, zbot, ztop, yrear, t, lean, mk, **kw):
    """Bantal sandaran miring: titik terendah (sudut belakang-bawah) di z = zbot, titik tertinggi (sudut depan-atas)
    di z = ztop, muka belakang paling belakang (sudut belakang-atas) di y = yrear. t = tebal bantal, lean (rad).
    Menghitung kotak tegak untuk U.cushion(axis='y', lean=lean) sehingga setelah dimiringkan pas di batas itu."""
    h, yc, zc = back_geom(zbot, ztop, yrear, t, lean)
    return U.cushion(x0, x1, yc - t / 2, yc + t / 2, zc - h / 2, zc + h / 2, mk, axis='y', lean=lean, **kw)


def back_front_y(zq, zbot, ztop, yrear, t, lean):
    """y muka depan bantal sandaran (dari back_cushion) pada tinggi zq — untuk menempatkan dudukan / rangka."""
    s, c = math.sin(lean), math.cos(lean)
    h, yc, zc = back_geom(zbot, ztop, yrear, t, lean)
    z = (zq - zc - t / 2 * s) / c
    return yc - t / 2 * c + z * s


def wood_tray(U, W, D, z0, z1, mk, rim=.03, r=.004, inset=0.0):
    """Baki/plint kayu: 4 papan tepi dengan sambungan terlihat (serat per komponen) + papan dasar tersembunyi."""
    x0, x1, y0, y1 = -W / 2 + inset, W / 2 - inset, -D / 2 + inset, D / 2 - inset
    U.rbox(x0, x1, y0, y0 + rim, z0, z1, mk, r=r, name='rail_f')
    U.rbox(x0, x1, y1 - rim, y1, z0, z1, mk, r=r, name='rail_b')
    U.rbox(x0, x0 + rim, y0 + rim + .001, y1 - rim - .001, z0, z1, mk, r=r, name='rail_l')
    U.rbox(x1 - rim, x1, y0 + rim + .001, y1 - rim - .001, z0, z1, mk, r=r, name='rail_r')
    U.rbox(x0 + rim, x1 - rim, y0 + rim, y1 - rim, z0 + (z1 - z0) * .35, z0 + (z1 - z0) * .55, mk, r=.001, name='deck')


def side_cushion(U, x0, x1, y0, y1, z0, z1, mk, **kw):
    """Bantal/blok lengan dengan tebal di sumbu x (pengganti axis='x' pustaka, yang memutar dalam→tinggi).
    Dibuat sebagai bantal axis='y' di titik asal (lebar = dalam lengan, tebal = lebar lengan), lalu diputar 90° di Z.
    Piping (bila ada) ikut diputar → welt mengelilingi panel samping lengan."""
    import math as _m, mathutils as _mu
    dx, dy, dz = x1 - x0, y1 - y0, z1 - z0
    n0 = len(U.PARTS)
    o = U.cushion(-dy / 2, dy / 2, -dx / 2, dx / 2, -dz / 2, dz / 2, mk, axis='y', **kw)
    mw = _mu.Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)) @ _mu.Matrix.Rotation(_m.pi / 2, 4, 'Z')
    for ob in U.PARTS[n0:]:
        ob.data.transform(mw); ob.data.update()
    return o


def tuft(U, o, c, n, ua, va, ulim, vlim, nu, nv, dep=.012, w=.009, dmin=0.0, mode='grid', edge=.04, keep=.35):
    """Tufting pada satu muka bantal (setelah U.cushion(..., keep=1)), lalu decimate.
    c = titik pusat bantal; n = normal muka (keluar); ua, va = sumbu bidang muka; ulim/vlim = batas muka (relatif c);
    nu × nv sel. mode 'grid' = biscuit (alur antar sel + kancing di simpul dalam), 'buttons' = kancing saja di simpul dalam.
    Hanya verteks dengan (p−c)·n > dmin yang ditekan; memudar `edge` m dari tepi muka."""
    import mathutils as _mu
    c, n, ua, va = (_mu.Vector(x) for x in (c, n, ua, va))
    u0, u1 = ulim; v0, v1 = vlim
    us = [u0 + i * (u1 - u0) / nu for i in range(1, nu)]
    vs = [v0 + j * (v1 - v0) / nv for j in range(1, nv)]
    for vt in o.data.vertices:
        q = vt.co - c; d = q.dot(n)
        if d <= dmin: continue
        m = min(1.0, (d - dmin) / .012)
        u, v = q.dot(ua), q.dot(va)
        fu = max(0.0, min(1.0, min(u - u0, u1 - u) / edge)); fv = max(0.0, min(1.0, min(v - v0, v1 - v) / edge))
        du = min([abs(u - x) for x in us]) if us else 9; dv = min([abs(v - y) for y in vs]) if vs else 9
        btn = math.exp(-(du * du + dv * dv) / (1.6 * w) ** 2)
        if mode == 'grid':
            line = max(math.exp(-(du / w) ** 2) if us else 0, math.exp(-(dv / w) ** 2) if vs else 0)
            a = max(.55 * line, btn)
        else:
            a = btn
        vt.co -= n * (dep * a * m * fu * fv)
    o.data.update()
    if keep < 1:
        dm = o.modifiers.new('dm', 'DECIMATE'); dm.ratio = keep; dm.use_collapse_triangulate = False; U._apply(o, 'dm')
        for p in o.data.polygons: p.use_smooth = True
    return o


def groove(o, c, n, levels, dep=.003, w=.0035):
    """Alur jahitan (bevel-seam, video-upholstery §4): verteks dekat bidang (p−c)·n = level ditarik ke dalam
    (menuju sumbu bantal) sedalam dep. Pakai pada bantal keep=1 SEBELUM decimate. levels = daftar offset dari pusat."""
    import mathutils as _mu
    c, n = _mu.Vector(c), _mu.Vector(n).normalized()
    for vt in o.data.vertices:
        q = vt.co - c; s = q.dot(n)
        a = max((math.exp(-((s - L) / w) ** 2) for L in levels), default=0)
        if a < .02: continue
        r = q - n * s
        if r.length < 1e-6: continue
        vt.co -= r.normalized() * (dep * a)
    o.data.update(); return o


def decimate(U, o, keep):
    if keep < 1:
        dm = o.modifiers.new('dm', 'DECIMATE'); dm.ratio = keep; dm.use_collapse_triangulate = False; U._apply(o, 'dm')
        for p in o.data.polygons: p.use_smooth = True
    return o


def turn(o, pivot, yaw=0.0, pitch=0.0):
    """Variasi per bantal (video-upholstery §1.11): putar sedikit di sekitar pivot (derajat). yaw = sumbu Z, pitch = sumbu X."""
    import mathutils as _mu
    p = _mu.Vector(pivot)
    m = _mu.Matrix.Translation(p) @ _mu.Matrix.Rotation(math.radians(yaw), 4, 'Z') @ _mu.Matrix.Rotation(math.radians(pitch), 4, 'X') @ _mu.Matrix.Translation(-p)
    o.data.transform(m); o.data.update(); return o


def box_cushion(U, x0, x1, y0, y1, z0, z1, mk, seam=.012, dep=.0028, keep=.32, **kw):
    """Bantal duduk boks dengan alur jahitan boxing atas & bawah (seam mm di bawah/atas muka)."""
    o = U.cushion(x0, x1, y0, y1, z0, z1, mk, axis='z', keep=1, **kw)
    T = z1 - z0
    groove(o, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (0, 0, 1), (T / 2 - seam, -(T / 2 - seam)), dep=dep)
    return decimate(U, o, keep)


def box_back(U, x0, x1, zbot, ztop, yrear, t, lean, mk, seam=.012, dep=.0028, keep=.32, yaw=0.0, **kw):
    """Bantal sandaran miring (back_cushion) + alur jahitan boxing depan & belakang + variasi putar (yaw, derajat)."""
    h, yc, zc = back_geom(zbot, ztop, yrear, t, lean)
    o = back_cushion(U, x0, x1, zbot, ztop, yrear, t, lean, mk, keep=1, **kw)
    s, c = math.sin(lean), math.cos(lean)
    groove(o, ((x0 + x1) / 2, yc, zc), (0, -c, s), (t / 2 - seam, -(t / 2 - seam)), dep=dep)
    if yaw: turn(o, ((x0 + x1) / 2, yc, zc), yaw=yaw)
    return decimate(U, o, keep)


def thin_pipes(U, n0=0, keep=.35):
    """Piping dari U.cushion (tube 12 segi × ±160 titik per cincin) berat: decimate semua objek '*_pipe' sejak PARTS[n0]."""
    for ob in U.PARTS[n0:]:
        if ob.name.split('.')[0].endswith('_pipe') and len(ob.data.polygons) > 200:
            dm = ob.modifiers.new('dm', 'DECIMATE'); dm.ratio = keep; U._apply(ob, 'dm')
            for p in ob.data.polygons: p.use_smooth = True


def tri_count(U):
    return sum(sum(len(p.vertices) - 2 for p in ob.data.polygons) for ob in U.PARTS)
