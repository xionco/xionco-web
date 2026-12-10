# NORA Bludot · 48 × 60 × 82, dudukan 45 (xionco.shop) · kursi makan kaki tunggal: rangka baja powder coat hitam doff
# (baki dudukan 2,5 cm, pelat punggung + sayap samping berbentuk U yang memegang bantal sandaran — lebih rendah 8 cm dari
# bantal, aturan C115), tiang Ø 6 cm dengan pelat dudukan, alas piringan Ø 41 cm berleher kerucut. Bantal dudukan & sandaran
# blok tebal kulit sintetis Cherooke Snow (foto 01: putih).
import os, importlib.util


def _H():
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_batchd.py')
    s = importlib.util.spec_from_file_location('uph_batchd', p); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m


def build(U):
    H = _H()
    W, D, Ht, zs = .48, .60, .82, .455
    L = U.leather('#e9e8e5'); K = 'dark'
    zt0, zt1 = .345, .37                       # baki baja
    # rangka baja: baki dudukan, pelat punggung + sayap
    U.rbox(-W / 2, W / 2, -D / 2 + .004, D / 2, zt0, zt1, K, r=.003, name='tray')
    zf1 = Ht - .08
    U.rbox(-W / 2, W / 2, D / 2 - .008, D / 2, zt1 - .002, zf1, K, r=.002, name='backplate')
    for sx in (-1, 1):
        U.rbox(sx * W / 2 - (.008 if sx > 0 else 0), sx * W / 2 + (0 if sx > 0 else .008), .195, D / 2, zt1 - .002, zf1, K, r=.002, name='wing')
    # tiang + alas piringan
    U.rbox(-.1, .1, -.1, .1, zt0 - .008, zt0, K, r=.002, name='mount')
    U.lathe([(0, .0), (.202, 0), (.205, .004), (.205, .014), (.198, .02), (.07, .022), (.045, .04), (.031, .06), (.031, zt0 - .008), (0, zt0 - .008)], K, seg=64, name='pedestal')
    # bantal kulit: dudukan & sandaran (blok, tepi tegas)
    yb = .20
    seat = U.cushion(-W / 2 + .002, W / 2 - .002, -D / 2, yb + .03, zt1, zs, L, axis='z', P=7, bend=10, face=.025, start=.75, keep=1, name='seat')
    H.conform(seat, -W / 2 + .002, W / 2 - .002, -D / 2, yb + .03, zt1, zs - .008, r=.022, amount=.8, crown=.008, rz=.006)
    H.decimate(U, seat, .45)
    bw = W / 2 - .009
    back = U.cushion(-bw, bw, yb, D / 2 - .008, zs - .01, Ht, L, axis='y', P=7, bend=10, face=.025, start=.8, keep=1, name='back')
    H.conform(back, -bw, bw, yb, D / 2 - .008, zs - .01, Ht, r=.022, amount=.8, crown=.006, crown_axis='y', rz=.01)
    H.decimate(U, back, .45)
