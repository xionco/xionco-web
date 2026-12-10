# SF3S 124 · 200 × 100 × 70 (xionco.shop) · sofa modular 2 modul di atas baki kayu oak: tiap modul = papan dasar kayu
# (±3,6 cm) di atas plint masuk, panel samping kayu luar setinggi ±36 cm, lengan blok empuk lebar ±26 cm setinggi sandaran
# (sudut atas depan membulat besar), blok dudukan tebal monolit (atas ±44 cm, dalam ±62 cm), bantal sandaran tebal
# menggembung. Kain Vienna linen (foto: krem/ivory #ddd6ca).
import importlib.util, os
_s = importlib.util.spec_from_file_location('_batchA', os.path.join(os.path.dirname(__file__), '_batchA.py'))
B = importlib.util.module_from_spec(_s); _s.loader.exec_module(B)


def arm_profile(y0, y1, z0, z1, rf=.10, rb=.06, n=8):
    """profil (y, z) lengan: bawah persegi, sudut atas depan membulat rf, atas belakang rb."""
    import math
    pts = [(y0, z0), (y1, z0)]
    for k in range(n + 1):                                  # atas belakang
        t = math.radians(90 * k / n); pts.append((y1 - rb + rb * math.cos(t), z1 - rb + rb * math.sin(t)))
    for k in range(n + 1):                                  # atas depan
        t = math.radians(90 + 90 * k / n); pts.append((y0 + rf + rf * math.cos(t), z1 - rf + rf * math.sin(t)))
    return pts


def build(U):
    W, D, H = 2.00, 1.00, .70
    F = U.fabric('#ddd6ca', 'linen')
    WD = 'oak'
    zp, zb = .028, .064            # atas plint, atas papan dasar
    pw, aw = .022, .26             # tebal panel samping kayu, lebar lengan
    zs = .445                      # atas dudukan
    ysb = .12                      # muka sandaran setinggi dudukan
    for sx in (-1, 1):
        x_out, x_mid = sx * W / 2, sx * .003
        lo, hi = min(x_out, x_mid), max(x_out, x_mid)
        U.rbox(lo + .04, hi - .04, -D / 2 + .04, D / 2 - .04, 0, zp + .002, WD, r=.003, name='plinth')     # plint masuk
        U.rbox(lo, hi, -D / 2, D / 2, zp, zb, WD, r=.004, name='slab')                                       # papan dasar
        xp0, xp1 = (x_out, x_out - sx * pw)
        U.rbox(min(xp0, xp1), max(xp0, xp1), -D / 2, D / 2, zb - .002, .36, WD, r=.004, name='sidepanel')   # panel samping kayu
        xa0, xa1 = x_out - sx * pw, x_out - sx * (pw + aw)                                                   # lengan blok
        B.prism(U, arm_profile(-D / 2 + .004, D / 2, zb, H), min(xa0, xa1), max(xa0, xa1), F, axis='x', r=.06, seg=6, name='arm')
        xi0, xi1 = xa1, x_mid                                                                                # area dudukan modul
        s0, s1 = min(xi0, xi1) + .003, max(xi0, xi1) - .003
        U.rbox(s0, s1, .20, D / 2 - .01, zb, .40, F, r=.03, name='backframe')                               # rangka sandaran (rendah)
        # blok dudukan monolit: tepi bulat ±4,5 cm, crown & gembung depan halus (foto: kotak empuk, tanpa jahitan tengah)
        B.soft_block(U, s0, s1, -D / 2 + .006, ysb + .04, zb, zs, F, r=.045, rpos=(.045, .05, .055), rneg=(.045, .06, .02),
                     crown=.012, bulge=.012, side=.004, seed=1 + sx, face=.022, name='seat')
        # bantal sandaran boks tebal: atas membulat, muka depan menggembung, sedikit miring (beda tiap modul)
        o = B.soft_block(U, s0 + .004, s1 - .004, ysb - .015, D / 2 - .03, zs - .07, H - .016, F, r=.05, face=.022,
                         rpos=(.05, .05, .07), rneg=(.05, .06, .03), crown=.006, bulge=.018, side=.004, seed=5 + sx, name='back')
        B.tilt(o, -(.05 if sx < 0 else .075), ((s0 + s1) / 2, D / 2 - .03, zs - .07))
