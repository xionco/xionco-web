# OXIMA Side Chair · 47 × 48 × 80, dudukan 46 (xionco.shop) · kursi makan kayu suar solid natural, bentuk "Hiroshima":
# kaki bulat meruncing; kaki depan tegak naik menembus dudukan sampai bawah lengan; kaki belakang serong ke belakang lalu
# naik condong menopang sandaran. Sandaran + lengan satu potong melengkung (denah U): pita punggung lebar ±11 cm yang
# menipis menjadi lengan ±3,5 cm, menurun ke depan. Dudukan papan 2,4 cm sudut membulat, sedikit cekung, menjorok dari kaki
# depan; palang di bawah dudukan (depan/samping/belakang). Kayu terang ('ash').
import os, math, importlib.util


def _H():
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_batchd.py')
    s = importlib.util.spec_from_file_location('uph_batchd', p); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m


def _ss(a, b, x):
    t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)


def build(U):
    H = _H()
    WD = 'ash'; R = .003
    zs = .46
    # --- sandaran + lengan (satu potong, disapu sepanjang denah U)
    a, yb, yf, rc = .229, .224, -.20, .17
    path = H.upath(a, yb, yf, rc, n_side=26, n_arc=18, n_back=16, bulge=0)
    y_lo, y_hi = yf, yb - rc
    path = [(x + (math.copysign(.006, x) * math.sin(math.pi * (y - y_lo) / (y_hi - y_lo)) if y_lo <= y <= y_hi else 0), y) for x, y in path]

    def back_w(y): return _ss(yb - rc - .06, yb - .03, y)     # 0 = lengan, 1 = pita punggung

    def zf(i, s, N):
        x, y = path[i]; k = back_w(y)
        top = .655 + (.80 - .655) * k - .012 * (abs(x) / a) ** 4 * k
        bot = .625 + (.69 - .625) * k + (.69 - .625) * .0
        bot = top - (.03 + (.11 - .03) * k)
        return bot, top

    def tf(i, s, N):
        return .036 + (.022 - .036) * back_w(path[i][1])

    def fl(i, s, N): return .025 * back_w(path[i][1]) ** 2    # pita punggung condong ke belakang
    H.sweep(U, path, zf, tf, WD, flare=fl, nr=8, name='crest', rbot=.009, rtop=.011)
    # --- kaki depan (tegak, naik sampai bawah lengan)
    fx, fy = .229 - .018, -.172
    for sx in (-1, 1):
        H.round_leg(U, (sx * fx, fy, .632), (sx * fx, fy, 0), .0165, .0125, WD)
    # --- kaki belakang: lantai → dudukan (serong ke belakang) → sandaran (condong)
    for sx in (-1, 1):
        H.round_leg(U, (sx * .19, .165, zs - .02), (sx * .195, .228, 0), .0165, .0125, WD)
        H.round_leg(U, (sx * .195, .205, .70), (sx * .19, .165, zs - .02), .014, .0165, WD)
    # --- palang bawah dudukan
    t = .02; zr0, zr1 = .395, zs - .024
    U.rbox(-fx + .012, fx - .012, fy - t / 2, fy + t / 2, zr0, zr1, WD, r=R, name='rail')
    U.rbox(-.178, .178, .165 - t / 2, .165 + t / 2, zr0, zr1, WD, r=R, name='rail')
    for sx in (-1, 1):
        x = sx * .199
        U.rbox(x - t / 2, x + t / 2, fy + .01, .16, zr0, zr1, WD, r=R, name='rail')
    # --- dudukan: papan sudut membulat, cekung 7 mm, menjorok 4 cm di depan kaki depan
    seat_pts = [(x, y) for x, y, _ in H.rrect(-.195, .195, -.228, .172, .05, 0, n=8)]
    seat = H.loft(U, seat_pts, .024, WD, plane='xy', off=zs - .024, r=.006, name='seat')
    H.slice_axis(seat, 0, .03); H.slice_axis(seat, 1, .03)
    for v in seat.data.vertices:
        if v.co.z > zs - .012:
            v.co.z -= .007 * (1 - min(1, (v.co.x / .195) ** 2)) * (1 - min(1, ((v.co.y + .03) / .21) ** 2))
    seat.data.update(); H.smooth_by_angle(seat, 40)
    H.floor_all(U)
