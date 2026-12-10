# SF3S X07 · 225 × 85 × 65 (xionco.shop; tinggi = sandaran, bantal bulat menonjol ±7 cm di atasnya) · sofa boucle 2 modul
# "cloud" membulat: tiap modul = lengan pil luar (±20 cm, setinggi sandaran, depan setengah bulat), blok dudukan tebal
# sangat membulat (atas ±39 cm, hampir menyentuh lantai) dan blok sandaran tebal; sudut belakang lengan–sandaran menyatu
# melengkung. 2 bantal bulat boucle di ujung (kiri taupe, kanan abu tua). Kain boucle (foto: abu muda #b1b1b1).
import importlib.util, os, math
_s = importlib.util.spec_from_file_location('_batchA', os.path.join(os.path.dirname(__file__), '_batchA.py'))
B = importlib.util.module_from_spec(_s); _s.loader.exec_module(B)


def ball(U, B, cx, cy, zc, dia, t, mk, lean=.3, yaw=0.0, seed=0):
    """bantal bulat pipih (cakram boucle): blok lunak dengan jari-jari = setengah ukuran → muka depan lingkaran."""
    r = dia / 2
    U.M(mk)['part'] = 'pillow'                                  # extras part 'pillow' (warna bantal terpisah di panggung)
    o = B.soft_block(U, cx - r, cx + r, cy - t / 2, cy + t / 2, zc - r, zc + r, mk, rpos=(r * .98, t * .48, r * .98),
                     rneg=(r * .98, t * .48, r * .98), noise=.002, seed=seed, face=.014, name='ball')
    B.tilt(o, -lean, (cx, cy, zc - r), axis='X')
    if yaw: B.tilt(o, yaw, (cx, cy, zc), axis='Z')
    return o


def build(U):
    W, D, H = 2.25, .85, .65
    F = U.fabric('#b1b1b1', 'boucle')
    z0, zs = .008, .395            # celah lantai (alas tersembunyi), atas dudukan
    aw, bt = .20, .22              # lebar lengan, tebal sandaran
    yb = D / 2 - bt
    U.rbox(-W / 2 + .14, W / 2 - .14, -D / 2 + .14, D / 2 - .12, 0, z0 + .004, 'plastic', r=.002, name='glide')   # alas/glide tersembunyi
    for i, sx in enumerate((-1, 1)):
        xo, xm = sx * W / 2, sx * .003                       # sisi luar, tengah (celah antar modul 6 mm)
        lo, hi = min(xo, xm), max(xo, xm)
        a0, a1 = (lo, lo + aw) if sx < 0 else (hi - aw, hi)
        # lengan pil: depan setengah bulat, atas membulat besar
        B.soft_block(U, a0, a1, -D / 2 + .025, D / 2, z0, H - .006, F, r=.09, rpos=(.095, .09, .10), rneg=(.095, .098, .04),
                     crown=.004, side=.008, seed=10 + i, face=.02, name='arm')
        s0, s1 = (a1 - .01, hi) if sx < 0 else (lo, a0 + .01)
        # sandaran tebal, sudut atas membulat; ujung luar menyatu ke lengan
        B.soft_block(U, s0 if sx > 0 else a0 + .06, s1 if sx < 0 else a1 - .06, yb, D / 2, z0 + .02, H, F, r=.07,
                     rpos=(.07, .06, .07), rneg=(.07, .09, .03), crown=.004, bulge=.01, seed=20 + i, face=.02, name='back')
        # blok dudukan sangat membulat, sedikit menonjol di depan lengan
        B.soft_block(U, s0 + .004, s1 - .004, -D / 2, yb + .05, z0 + .004, zs, F, r=.1, rpos=(.11, .06, .11),
                     rneg=(.11, .11, .05), crown=.016, bulge=.012, side=.006, seed=30 + i, face=.02, name='seat')
    # bantal bulat di ujung, bersandar ke sandaran & lengan
    ball(U, B, -.665, yb - .055, zs + .17, .34, .13, U.fabric('#776f6d', 'boucle'), lean=.22, yaw=-.18, seed=41)
    ball(U, B, .665, yb - .055, zs + .17, .34, .13, U.fabric('#6a6a6a', 'boucle'), lean=.18, yaw=.22, seed=42)
