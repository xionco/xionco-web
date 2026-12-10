# GUISE Side Chair · 48 × 60 × 82, dudukan 45 (xionco.shop) · kursi makan keluarga GUISE: rangka kayu solid (4 kaki
# persegi tegak sedikit meruncing di sisi dalam, apron 6 cm rata muka kaki), dudukan jok blok tebal ±10 cm dengan crown,
# lebih lebar 2 cm dari rangka di depan & samping (kaki masuk dari tepi badan), sandaran panel jok rata sedikit condong
# ke belakang, berdiri di belakang dudukan di atas kaki belakang. Kain foto 01: abu sedang hangat; kayu oak coating.
import os, importlib.util


def _H():
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_batchd.py')
    s = importlib.util.spec_from_file_location('uph_batchd', p); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m


def build(U):
    H = _H()
    W, D, Ht, zs = .48, .60, .82, .45
    F = U.fabric('#6c6b69', 'linen'); WD = 'oak'
    ov = .02                                   # dudukan menjorok dari rangka (aturan kaki masuk 2–5 cm)
    fx = W / 2 - ov                            # muka luar rangka (x)
    fy0, fy1 = -D / 2 + ov, .24  # muka depan / belakang rangka (y)
    za0, za1 = .29, .355                       # apron
    lt, lb = .04, .03
    # kaki: muka luar tegak, sisi dalam meruncing (geser pusat ke luar saat menyempit)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cxt, cyt = sx * (fx - lt / 2), (fy0 + lt / 2 if sy < 0 else fy1 - lt / 2)
            cxb, cyb = sx * (fx - lb / 2), (fy0 + lb / 2 if sy < 0 else fy1 - lb / 2)
            H.frustum(U, (cxt, cyt, za1), (cxb, cyb, 0), lt, lb, WD, r=.0025, name='leg')
    t = .02
    U.rbox(-fx + lt, fx - lt, fy0, fy0 + t, za0, za1, WD, r=.0025, name='apron')
    U.rbox(-fx + lt, fx - lt, fy1 - t, fy1, za0, za1, WD, r=.0025, name='apron')
    for sx in (-1, 1):
        U.rbox(sx * fx - (t if sx > 0 else 0), sx * fx + (0 if sx > 0 else t), fy0 + lt, fy1 - lt, za0, za1, WD, r=.0025, name='apron')
    # dudukan: blok jok di atas rangka, crown 1 cm, sudut depan lembut
    yb = .215                                  # belakang dudukan (masuk di bawah muka sandaran)
    seat = U.cushion(-W / 2, W / 2, -D / 2, yb, za1, zs, F, axis='z', P=5, bend=3, face=.025, start=.75, keep=1, name='seat')
    H.conform(seat, -W / 2, W / 2, -D / 2, yb, za1, zs - .01, r=.03, amount=.8, crown=.01, rz=.008)
    H.decimate(U, seat, .45)
    # sandaran: panel jok tegak lalu dimiringkan 7° di sekitar tepi bawah belakang
    bw = W / 2 - .008; by0, by1 = .185, .262; bz0, bz1 = .36, Ht - .004
    back = U.cushion(-bw, bw, by0, by1, bz0, bz1, F, axis='y', P=5, bend=3, face=.025, start=.8, keep=1, name='back')
    H.conform(back, -bw, bw, by0, by1, bz0, bz1, r=.028, amount=.85, crown=.008, crown_axis='y', rz=.022)
    H.rot_x(back, .095, (0, by1, bz0))
    H.decimate(U, back, .45)
    H.floor_all(U)
