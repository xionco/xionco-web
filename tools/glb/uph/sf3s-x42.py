# SF3S X42 · 195 × 80 × 80 (xionco.shop) · sofa 2 modul (sambungan di tengah), gaya modern minimalis, kain velvet gelap:
# lengan track tipis 7 cm (lebih rendah dari sandaran), plint jok di bawah dudukan, rangka sandaran jok (lebih rendah
# 8 cm dari bantal), per modul 1 bantal duduk dengan kancing halus + 1 bantal sandaran biscuit-tufted 5 × 2 miring,
# bantal guling lengan tufted 2 × 3 di tiap ujung, kaki besi hitam kotak ramping (2 di ujung + sepasang di sambungan).
import importlib.util, os, math
_s = importlib.util.spec_from_file_location('_batchB', os.path.join(os.path.dirname(__file__), '_batchB.py'))
B = importlib.util.module_from_spec(_s); _s.loader.exec_module(B)


def build(U):
    W, D, H = 1.95, .80, .80
    F = U.fabric('#474644', 'velvet')
    zl, zb, zs, za = .16, .27, .44, .70        # kaki, atas plint, atas dudukan, atas lengan
    aw, bw = .07, .15                            # tebal lengan track, tebal guling lengan
    g = .003
    # kaki besi kotak + pelat (masuk 5 cm dari tepi badan; sepasang di sambungan modul)
    for x in (-(W / 2 - .061), -.03, .03, W / 2 - .061):
        for y in (-(D / 2 - .061), D / 2 - .061):
            U.bar((x, y, 0), (x, y, zl), .022, 'black', r=.002)
            U.rbox(x - .035, x + .035, y - .025, y + .025, zl - .006, zl, 'black', r=.002, name='plate')
    for sx in (-1, 1):
        xo, xi = sx * W / 2, sx * (W / 2 - aw)
        U.rbox(min(xo, xi), max(xo, xi), -D / 2, D / 2, zl, za, F, r=.015, name='arm')            # lengan track
        xm0, xm1 = (min(xi, sx * g), max(xi, sx * g))                                               # modul
        U.rbox(xm0, xm1, -D / 2 + .004, D / 2 - .07, zl, zb, F, r=.012, name='plinth')
        U.rbox(xm0, xm1, D / 2 - .07, D / 2, zl, H - .08, F, r=.018, name='backframe')            # rangka sandaran
        # bantal duduk (kancing halus)
        tb, lean = .17, .08
        zbk, ztk = zs - .07, H + .009             # bantal sandaran: bawah tersembunyi di belakang dudukan
        yrear = D / 2 - .035
        ys = B.back_front_y(zs - .04, zbk, ztk, yrear, tb, lean) + .004
        o = U.cushion(xm0, xm1, -D / 2 + .01, ys, zb, zs, F, axis='z', P=5 + .25 * sx, bend=3, face=.03, start=.85, keep=1, name='seat')
        T = zs - zb
        B.tuft(U, o, ((xm0 + xm1) / 2, (-D / 2 + .01 + ys) / 2, (zb + zs) / 2), (0, 0, 1), (1, 0, 0), (0, 1, 0),
               (-(xm1 - xm0) / 2, (xm1 - xm0) / 2), (-(ys + D / 2 - .01) / 2, (ys + D / 2 - .01) / 2), 7, 3,
               dep=.007, w=.008, dmin=T / 2 - .03, mode='buttons', edge=.05, keep=.3)
        # bantal sandaran biscuit-tufted, di antara guling lengan dan sambungan
        xb0, xb1 = (min(sx * (W / 2 - aw - bw), sx * g), max(sx * (W / 2 - aw - bw), sx * g))
        h, yc, zc = B.back_geom(zbk, ztk, yrear, tb, lean)
        o = B.back_cushion(U, xb0, xb1, zbk, ztk, yrear, tb, lean, F, P=5 - .2 * sx, bend=2, face=.03, start=.72, keep=1, name='back')
        s, c = math.sin(lean), math.cos(lean)
        B.tuft(U, o, ((xb0 + xb1) / 2, yc, zc), (0, -c, s), (1, 0, 0), (0, s, c), (-(xb1 - xb0) / 2, (xb1 - xb0) / 2), (-h / 2, h / 2),
               5, 2, dep=.014, w=.009, dmin=tb / 2 - .04, mode='grid', edge=.03, keep=.3)
        if sx > 0: B.turn(o, ((xb0 + xb1) / 2, yc, zc), yaw=1.2)                                  # variasi kecil
        # guling lengan tufted (tebal sumbu x), bersandar di lengan & rangka sandaran
        xg0, xg1 = (min(sx * (W / 2 - aw - bw), xi), max(sx * (W / 2 - aw - bw), xi))
        yg0, yg1, zg0, zg1 = -.10, D / 2 - .072, zs - .015, H - .015
        o = B.side_cushion(U, xg0, xg1, yg0, yg1, zg0, zg1, F,
                           P=5, bend=2, face=.03, start=.72, keep=1, name='bolster')
        B.tuft(U, o, ((xg0 + xg1) / 2, (yg0 + yg1) / 2, (zg0 + zg1) / 2), (-sx, 0, 0), (0, 1, 0), (0, 0, 1),
               (-(yg1 - yg0) / 2, (yg1 - yg0) / 2), (-(zg1 - zg0) / 2, (zg1 - zg0) / 2), 2, 3,
               dep=.012, w=.009, dmin=bw / 2 - .04, mode='grid', edge=.03, keep=.3)
