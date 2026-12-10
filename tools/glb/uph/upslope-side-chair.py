# UPSLOPE Side Chair · 48 × 60 × 82, dudukan 45 (xionco.shop) · kursi makan berlengan tipe "tub": cangkang jok U
# (sandaran + lengan satu kesatuan, puncak membulat, tinggi menurun dari punggung ke ujung lengan, dinding sedikit
# melebar ke atas, sudut belakang membulat), bantal dudukan tebal ber-crown menjorok di depan lengan, rangka apron
# walnut + 4 kaki bulat meruncing serong keluar (masuk dari tepi dudukan). Kain foto 01: abu sedang.
import os, math, importlib.util


def _H():
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_batchd.py')
    s = importlib.util.spec_from_file_location('uph_batchd', p); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m


def _ss(a, b, x):
    t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)


def build(U):
    H = _H()
    F = U.fabric('#787878', 'linen'); WD = 'walnut'
    zs, zb = .455, .37                        # atas dudukan, alas cangkang
    a, yb, yf, rc = .222, .25, -.205, .15     # garis luar bawah denah: setengah lebar, punggung, ujung lengan, radius sudut
    zback, zarm, zcorner = .82, .632, .785
    path = H.upath(a, yb, yf, rc, n_side=30, n_arc=16, n_back=18, bulge=.01)
    # sisi lengan sedikit menggembung keluar (bentuk tong seperti foto depan)
    y_lo, y_hi = yf, yb - rc
    path = [(x + (math.copysign(.008, x) * math.sin(math.pi * (y - y_lo) / (y_hi - y_lo)) if y_lo <= y <= y_hi else 0), y) for x, y in path]

    def zf(i, s, N):
        x, y = path[i]
        if y >= yb - rc - 1e-6:                                  # punggung & sudut
            z1 = zback - (zback - zcorner) * (abs(x) / a) ** 3
        else:
            z1 = zarm + (zcorner - zarm) * _ss(yf + .05, yb - rc, y)
        e = .07                                                  # ujung lengan membulat turun ke dudukan
        if y < yf + e:
            ze = zarm + (zcorner - zarm) * _ss(yf + .05, yb - rc, yf + e)
            q = (yf + e - y) / e; z1 = zs + .01 + (ze - zs - .01) * math.sqrt(max(0, 1 - q * q))
        return zb, z1

    def fl(i, s, N):
        return .012 * abs(N[0]) + .045 * max(0, N[1])           # lengan melebar 1,3 cm, punggung condong 4,5 cm

    H.sweep(U, path, zf, .068, F, flare=fl, nr=10, name='shell')
    # dudukan
    seat = U.cushion(-.205, .205, -.30, .19, zb, zs, F, axis='z', P=5, bend=3, face=.025, start=.75, keep=1, name='seat')
    H.conform(seat, -.205, .205, -.30, .19, zb, zs - .012, r=.035, amount=.8, crown=.012, rz=.01)
    H.decimate(U, seat, .45)
    # rangka bawah walnut: apron + kaki bulat meruncing serong
    t, za0 = .02, .325
    fx, fy0, fy1 = .17, -.245, .17
    U.rbox(-fx, fx, fy0, fy0 + t, za0, zb, WD, r=.002, name='apron')
    U.rbox(-fx, fx, fy1 - t, fy1, za0, zb, WD, r=.002, name='apron')
    for sx in (-1, 1): U.rbox(sx * fx - (t if sx > 0 else 0), sx * fx + (0 if sx > 0 else t), fy0, fy1, za0, zb, WD, r=.002, name='apron')
    for sx in (-1, 1):
        H.round_leg(U, (sx * (fx - .012), fy0 + .012, zb), (sx * (fx + .022), fy0 - .02, 0), .02, .012, WD)
        H.round_leg(U, (sx * (fx - .012), fy1 - .012, zb), (sx * (fx + .022), fy1 + .045, 0), .02, .012, WD)
    H.floor_all(U)
