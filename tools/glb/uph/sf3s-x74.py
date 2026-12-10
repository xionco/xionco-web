# SF3S X74 · 168 × 80 × 81 (xionco.shop; tinggi = puncak bantal) · sofa platform / daybed: satu blok dudukan tebal tight
# (atas ±44 cm) ber-welt atas–bawah di atas plint hitam yang masuk ±7 cm, bolster segitiga sandaran di kiri-belakang
# (±60 cm, sejajar sandaran), bolster segitiga lengan di kanan (sejajar kedalaman, ±52 cm dari belakang, masuk ±11 cm),
# 2 bantal lepas ±45 cm: kiri bersandar ke bolster belakang, kanan rebah di lereng bolster kanan menghadap ke tengah.
# Kain Vienna linen (foto: arang/charcoal #45423e).
import importlib.util, os, math
_s = importlib.util.spec_from_file_location('_batchA', os.path.join(os.path.dirname(__file__), '_batchA.py'))
B = importlib.util.module_from_spec(_s); _s.loader.exec_module(B)


def build(U):
    W, D, H = 1.68, .80, .81
    F = U.fabric('#45423e', 'linen')
    zb, zp = .028, .44             # atas plint, atas platform
    U.rbox(-W / 2 + .07, W / 2 - .07, -D / 2 + .07, D / 2 - .07, 0, zb + .004, 'plastic', r=.004, name='plinth')   # plint hitam masuk
    # platform tight: tepi bulat 2,5 cm, crown tipis, welt atas & bawah
    rr = .025
    B.soft_block(U, -W / 2, W / 2, -D / 2, D / 2, zb, zp, F, r=rr, rpos=(rr, rr, .028), rneg=(rr, rr, .02), crown=.006, bulge=.004,
                 side=.002, noise=.001, seed=4, face=.022, name='platform')
    o = rr * .29
    for z in (zp - o, zb + o):
        ring = B.rounded_rect_pts(-W / 2 + o, W / 2 - o, -D / 2 + o, D / 2 - o, rr - o, n=5)
        B.welt(U, [(x, y, z) for x, y in ring], F, r=.0032, closed=True)
    # bolster segitiga belakang-kiri (sepanjang x): punggung tegak, atas rata 6 cm, lereng ke depan
    yB = D / 2 - .012; ztop = .675
    profB = [(yB, zp - .01), (yB, ztop), (yB - .065, ztop), (yB - .27, zp - .01)]
    xb0, xb1 = -.62, -.02
    B.prism(U, profB, xb0, xb1, F, axis='x', r=.02, seg=4, name='bolsterB')
    B.prism_welts(U, profB, xb0, xb1, F, axis='x', r=.02)
    # bolster segitiga lengan kanan (sepanjang y): sisi luar tegak, lereng ke dalam
    xo = W / 2 - .11; ztop2 = .67
    profR = [(xo, zp - .01), (xo, ztop2), (xo - .06, ztop2), (xo - .27, zp - .01)]
    yr0, yr1 = D / 2 - .012 - .52, D / 2 - .012
    B.prism(U, profR, yr0, yr1, F, axis='y', r=.02, seg=4, name='bolsterR')
    B.prism_welts(U, profR, yr0, yr1, F, axis='y', r=.02)
    # bantal kiri: bersandar ke lereng bolster belakang
    U.cushion(-.585, -.145, .02, .17, zp - .01, zp + .375, F, axis='y', P=5, bend=.8, face=.025, start=.34, lean=.36,
              name='pillowL', seed=51)
    # bantal kanan: rebah di lereng bolster kanan, menghadap ke kiri-depan (dibuat tegak lalu disandarkan & diputar)
    cx, cy = xo - .30, .12
    p = U.cushion(cx - .23, cx + .23, cy - .075, cy + .075, zp - .01, zp + .41, F, axis='y', P=5.3, bend=.8, face=.025,
                  start=.34, lean=.68, name='pillowR', seed=52)
    B.tilt(p, -.88, (cx, cy, zp), axis='Z')
