# SF3S 142 · 210 × 85 × 70 (xionco.shop; tinggi = badan, bantal lempar menonjol ±6 cm di atasnya) · sofa bangku lengkung:
# satu bantal duduk bangku panjang (dasar + lapisan atas, jahitan di ±33 cm, atas ±45 cm) di atas rangka apron kayu oak dengan
# 4 kaki oak meruncing ±10 cm (masuk ±2,5 cm dari ujung rangka), lengan "pil" membulat besar (±21 cm, setinggi sandaran,
# muka depan setengah lingkaran, mundur ±14 cm dari muka dudukan, menggantung di atas apron), sandaran tight membulat
# setinggi 70 cm. 4 bantal lempar: 2 boucle abu di luar (miring ke tengah), 2 linen krem di dalam. Kain Vienna linen
# (foto: krem hangat #cbc0b4).
import importlib.util, os, math
_s = importlib.util.spec_from_file_location('_batchA', os.path.join(os.path.dirname(__file__), '_batchA.py'))
B = importlib.util.module_from_spec(_s); _s.loader.exec_module(B)


def pillow(U, B, cx, w, h, t, z0, yback, mk, yaw=0.0, lean=.30, seed=0, P=5.0):
    """bantal lempar persegi: cloth pressure (start rendah = tepi terjepit, tengah menggembung), bersandar & diputar."""
    y1 = yback; y0 = y1 - t
    o = U.cushion(cx - w / 2, cx + w / 2, y0, y1, z0, z0 + h, mk, axis='y', P=P, bend=.5, face=.025, start=.32, lean=lean,
                  name='pillow', seed=seed)
    if yaw: B.tilt(o, yaw, (cx, (y0 + y1) / 2, z0), axis='Z')
    return o


def build(U):
    W, D, H = 2.10, .85, .70
    F = U.fabric('#cbc0b4', 'linen')
    WD = 'oak'
    zl, zr, zs, zj = .105, .14, .45, .335      # atas kaki, atas apron, atas dudukan, jahitan dudukan
    xs = .957                                  # ujung bangku dudukan / rangka
    aw = .22                                   # tebal lengan
    yb = D / 2 - .23                           # muka sandaran (di dudukan)
    # rangka apron kayu + kaki meruncing (masuk dari ujung rangka)
    U.rbox(-xs, xs, -D / 2 + .012, D / 2 - .05, zl, zr, WD, r=.004, name='apron')
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = sx * (xs - .025 - .02), sy * (D / 2 - .05 - .02) if sy > 0 else -D / 2 + .012 + .025 + .02
            U.lathe([(0, 0), (.013, 0), (.0135, .004), (.019, zl - .004), (.02, zl), (0, zl)], WD, seg=28, c=(cx, cy, 0), name='leg')
    # bantal duduk bangku: dasar monolit + lapisan atas (cloth) dengan tapak sama
    B.soft_block(U, -xs, xs, -D / 2, yb + .04, zr, zj + .004, F, r=.03, rpos=(.04, .03, .012), rneg=(.04, .035, .02),
                 crown=0, bulge=.006, side=.0, seed=2, face=.022, name='seatbase')
    B.soft_block(U, -xs + .002, xs - .002, -D / 2, yb + .04, zj - .002, zs, F, r=.035, rpos=(.04, .035, .03), rneg=(.04, .045, .012),
                 crown=.014, bulge=.006, side=.003, seed=3, face=.022, name='seat')
    B.welt(U, [(-xs + .03, -D / 2 + .004, zj + .001), (xs - .03, -D / 2 + .004, zj + .001)], F, r=.003)   # jahitan dudukan
    # sandaran tight membulat, sedikit miring; menyatu ke lengan
    o = B.soft_block(U, -W / 2 + .10, W / 2 - .10, yb, D / 2 - .012, zr + .01, H - .012, F, r=.06, rpos=(.06, .05, .09),
                     rneg=(.06, .10, .03), crown=.004, bulge=.012, seed=7, face=.022, name='back')
    B.tilt(o, -.07, (0, D / 2 - .012, H - .012))   # poros di atas-belakang → punggung tetap di dalam 85 cm
    # lengan pil: semua tepi membulat besar, depan setengah lingkaran
    for sx in (-1, 1):
        x0, x1 = (-W / 2, -W / 2 + aw) if sx < 0 else (W / 2 - aw, W / 2)
        B.soft_block(U, x0, x1, -D / 2 + .13, D / 2, .27, H - .004, F, r=.09, rpos=(.10, .09, .13), rneg=(.10, .109, .09),
                     crown=.004, side=.01, seed=20 + sx, face=.02, name='arm')
    # bantal lempar: abu boucle di luar (diputar ke tengah), krem linen di dalam
    G = U.fabric('#a0988f', 'boucle'); C = U.fabric('#e3d5c6', 'linen')
    for k in (G, C): U.M(k)['part'] = 'pillow'                 # extras part 'pillow' → panggung bisa mewarnai bantal terpisah
    for sx in (-1, 1):
        pillow(U, B, sx * .69, .43, .40, .15, zs - .05, yb + .02, G, yaw=sx * .38, lean=.34, seed=30 + sx, P=5.2 if sx < 0 else 4.8)
        pillow(U, B, sx * .33, .40, .35, .14, zs - .05, yb + .02, C, yaw=sx * .10, lean=.30 if sx < 0 else .26, seed=40 + sx, P=5)
