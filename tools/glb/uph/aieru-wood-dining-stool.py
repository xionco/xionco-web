# AIERU Wood Dining Stool · 50 × 30 × 45 (deskripsi xionco.shop "50cm x 30cm x (T) 45cm") · bangku kayu solid natural:
# dudukan papan tebal 5 cm cekung pelana (ujung lebih tinggi ±1,3 cm), sisi panjang sedikit berpinggang, tepi membulat;
# dua kaki papan trapesium serong keluar (bentuk A, masuk dari ujung dudukan); palang lepas-pasang (detachable stretcher)
# tembus kaki dengan pasak di sisi luar. Kayu terang ('ash'), serat mengikuti panjang tiap komponen.
import os, math, importlib.util


def _H():
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_batchd.py')
    s = importlib.util.spec_from_file_location('uph_batchd', p); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m


def build(U):
    H = _H()
    WD = 'ash'
    W, D, Ht = .50, .30, .45
    zt = .40                                     # alas dudukan (tebal 5 cm di ujung)
    # dudukan: denah persegi bertepi bulat, sisi panjang berpinggang 8 mm
    pts = []
    for x, y, _ in H.rrect(-W / 2, W / 2, -D / 2, D / 2, .035, 0, n=8):
        if abs(x) < W / 2 - .035: y -= math.copysign(.008, y) * (1 - (x / (W / 2 - .035)) ** 2)
        pts.append((x, y))
    # sisipkan titik di sisi panjang agar pinggang mulus
    dense = []
    for i, p in enumerate(pts):
        q = pts[(i + 1) % len(pts)]; dense.append(p)
        if abs(p[1] - q[1]) < 1e-4 and abs(p[0] - q[0]) > .05:
            n = int(abs(q[0] - p[0]) / .025)
            for k in range(1, n):
                x = p[0] + (q[0] - p[0]) * k / n; y = p[1]
                y = math.copysign(D / 2, y) - math.copysign(.008, y) * (1 - (x / (W / 2 - .035)) ** 2)
                dense.append((x, y))
    seat = H.loft(U, dense, Ht - zt, WD, plane='xy', off=zt, r=.016, seg=4, name='seat')
    H.slice_axis(seat, 0, .025)
    for v in seat.data.vertices:                # pelana: tengah turun 1,3 cm, alas tetap rata
        f = (v.co.z - zt) / (Ht - zt)
        if f > 0: v.co.z -= .013 * (1 - (v.co.x / (W / 2)) ** 2) * f
    seat.data.update(); H.smooth_by_angle(seat, 35)
    # kaki papan serong (A): pusat atas x ±.15, telapak ±.205; tebal 4,5 cm; lebar 19 → 24 cm
    for sx in (-1, 1):
        lg = H.frustum(U, (sx * .148, 0, zt + .01), (sx * .207, 0, -.006), .19, .24, WD, ta2=.045, tb2=.045, r=.004, name='leg')
        H.clamp_floor(lg)
    # palang tembus + pasak
    zc = .15
    U.rbox(-.236, .236, -.015, .015, zc - .018, zc + .018, WD, r=.003, name='stretcher')
    for sx in (-1, 1):
        x = sx * .222
        U.rbox(x - .005, x + .005, -.009, .009, zc - .034, zc + .034, WD, r=.0015, name='peg')
