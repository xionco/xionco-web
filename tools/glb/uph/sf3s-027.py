# SF3S 027 · 195 × 80 × 80 (xionco.shop) · sofa modular boucle 3 modul (sudut kiri · tengah tanpa lengan · sudut kanan):
# tiap modul = blok dudukan monolit (atas ±46 cm) + blok sandaran tegak tebal ±23 cm setinggi penuh; modul sudut punya lengan
# setinggi sandaran yang muka dalamnya miring di bawah dudukan (dari depan: trapesium melebar ke atas, sudut atas-dalam
# membulat besar). Kaki puk hitam kecil masuk dari tepi tiap modul. Kain boucle (foto: putih gading keabuan #dcd6d1).
import importlib.util, os, math
_s = importlib.util.spec_from_file_location('_batchA', os.path.join(os.path.dirname(__file__), '_batchA.py'))
B = importlib.util.module_from_spec(_s); _s.loader.exec_module(B)


def arm_xz(xo, sgn, zf, zs, H, wt=.23, wb=.09, rin=.10, rout=.035, n=7):
    """profil (x, z) lengan modul sudut; xo = sisi luar, sgn = arah ke dalam (+1 kiri, −1 kanan)."""
    pts = [(xo, zf), (xo + sgn * wb, zf), (xo + sgn * wt, zs)]
    for k in range(n + 1):                                   # sudut atas-dalam membulat besar
        t = math.radians(90 * k / n)
        pts.append((xo + sgn * (wt - rin + rin * math.cos(t)), H - rin + rin * math.sin(t)))
    for k in range(n + 1):                                   # sudut atas-luar
        t = math.radians(90 + 90 * k / n)
        pts.append((xo + sgn * (rout + rout * math.cos(t)), H - rout + rout * math.sin(t)))
    if sgn < 0: pts = pts[::-1]
    return pts


def build(U):
    W, D, H = 1.95, .80, .80
    F = U.fabric('#dcd6d1', 'boucle')
    fh, zs = .02, .46              # kaki puk, atas dudukan
    bt = .235                      # tebal sandaran
    yb = D / 2 - bt                # muka depan sandaran
    wc, g = .68, .006              # lebar modul sudut, celah antar modul
    wm = W - 2 * wc - 2 * g
    mods = [(-W / 2, -W / 2 + wc, 'L'), (-wm / 2, wm / 2, 'M'), (W / 2 - wc, W / 2, 'R')]
    for i, (x0, x1, kind) in enumerate(mods):
        for sx in (x0 + .04 + .018, x1 - .04 - .018):                      # kaki: masuk 4 cm dari tepi modul
            for sy in (-D / 2 + .04 + .018, D / 2 - .04 - .018):
                U.lathe([(0, 0), (.017, 0), (.018, .002), (.018, fh + .002), (0, fh + .002)], 'plastic', seg=24, c=(sx, sy, 0), name='leg')
        U.rbox(x0 + .02, x1 - .02, -D / 2 + .02, D / 2 - .02, fh, fh + .015, 'plastic', r=.003)   # alas tersembunyi
        a0, a1 = x0, x1
        if kind == 'L':
            B.prism(U, arm_xz(x0, 1, fh, zs, H), -D / 2, D / 2, F, axis='y', r=.045, seg=4, name='arm'); a0 = x0 + .09
        if kind == 'R':
            B.prism(U, arm_xz(x1, -1, fh, zs, H), -D / 2, D / 2, F, axis='y', r=.045, seg=4, name='arm'); a1 = x1 - .09
        # blok dudukan monolit (sampai bawah; sisi tersembunyi masuk ke lengan miring)
        B.soft_block(U, a0, a1, -D / 2, yb + .03, fh, zs, F, r=.04, rpos=(.04, .04, .045), rneg=(.04, .05, .015),
                     crown=.01, bulge=.008, side=.003, seed=3 + i, face=.02, name='seat')
        # blok sandaran tegak setinggi penuh (sudut atas membulat), di modul sudut menyatu dengan lengan
        b0, b1 = (x0 + .12, x1) if kind == 'L' else ((x0, x1 - .12) if kind == 'R' else (x0, x1))
        B.soft_block(U, b0, b1, yb, D / 2, fh + .01, H, F, r=.04, rpos=(.04, .04, .07), rneg=(.04, .08, .02),
                     crown=.004, bulge=.01, side=.0, seed=11 + i, face=.02, name='back')
