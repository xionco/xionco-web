# SF3S 042 · 195 × 80 × 80 (xionco.shop) · sofa "club" klasik: lengan track tipis tegak (±13 cm, hampir setinggi sandaran,
# welt di tepi muka & atas lengan), panel depan dasar dengan jahitan tengah, 2 bantal duduk boks lepas ber-welt atas–bawah,
# sandaran tight menerus (jahitan tengah, punggung atas tebal ±12 cm, muka miring ±18°) ber-welt di tepi atas,
# kaki puk plastik hitam kecil. Kain Vienna linen (foto: abu sedang #7c7b7b).
import importlib.util, os
_s = importlib.util.spec_from_file_location('_batchA', os.path.join(os.path.dirname(__file__), '_batchA.py'))
B = importlib.util.module_from_spec(_s); _s.loader.exec_module(B)


def build(U):
    W, D, H = 1.95, .80, .80
    F = U.fabric('#7c7b7b', 'linen')
    fh = .035                      # kaki puk
    aw, za = .13, .77             # lebar & tinggi lengan (foto: lengan hampir setinggi sandaran)
    zd = .265                      # tinggi dek (atas panel depan)
    zs = .47                       # atas bantal duduk
    U.legs4(W, D, 'plastic', kind='round', h=fh, inset=.035, r=.022)
    U.rbox(-W / 2 + .04, W / 2 - .04, -D / 2 + .04, D / 2 - .04, fh, fh + .02, 'plastic', r=.003)   # alas tersembunyi
    r = .012; o = r * .3
    for sx in (-1, 1):                                            # lengan track: kotak tegak, tepi hampir tajam
        xa, xb = (-W / 2, -W / 2 + aw) if sx < 0 else (W / 2 - aw, W / 2)
        U.rbox(xa, xb, -D / 2, D / 2, fh, za, F, r=r, name='arm')
        for x in (xa + o, xb - o):                                # welt: tepi muka depan + tepi atas memanjang + tepi belakang
            B.welt(U, [(x, -D / 2 + o, fh + .004), (x, -D / 2 + o, za - o), (x, D / 2 - o, za - o), (x, D / 2 - o, fh + .004)], F)
    xi = W / 2 - aw
    for sx in (-1, 1):                                            # panel depan dasar, 2 bagian → jahitan tengah
        xa, xb = (-xi, -.001) if sx < 0 else (.001, xi)
        U.rbox(xa, xb, -D / 2 + .004, .12, fh + .01, zd, F, r=.012, name='deck')
    # sandaran tight: profil (y, z) — punggung tegak, atas rata 12 cm, muka miring ke depan-bawah, menembus dek di bawah bantal
    yt, ysb = D / 2 - .12, .115                                   # tepi depan-atas, muka sandaran setinggi dudukan
    run = (yt - ysb) / (H - zs)
    prof = [(D / 2, fh + .01), (D / 2, H), (yt, H), (ysb, zs), (ysb - run * (zs - zd + .02), zd - .02), (ysb - run * (zs - zd + .02), fh + .01)]
    B.prism(U, prof, -xi + .001, xi - .001, F, axis='x', r=.022, seg=4, name='back')
    ys = lambda z: ysb + (z - zs) * run                           # muka sandaran pada tinggi z
    B.welt(U, [(0, ys(z) - .0004, z) for z in (zs - .02, H - .03)], F, r=.0016)                  # jahitan tengah sandaran
    ww = .0025
    B.welt(U, [(-xi + .004, D / 2 - ww, H - ww), (xi - .004, D / 2 - ww, H - ww)], F)          # welt tepi atas belakang
    B.welt(U, [(-xi + .004, yt + .004, H - .004), (xi - .004, yt + .004, H - .004)], F)        # welt tepi atas depan
    for sx in (-1, 1):                                            # 2 bantal duduk boks lepas, welt atas & bawah
        xa, xb = (-xi + .004, -.003) if sx < 0 else (.003, xi - .004)
        U.cushion(xa, xb, -D / 2 + .006, ysb - .005, zd, zs, F, axis='z', P=5, bend=8, face=.03, start=.9,
                  piping='box', name='seat', seed=sx)
