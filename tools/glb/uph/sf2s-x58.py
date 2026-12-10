# SF2S X58 · 160 × 80 × 70 (xionco.shop; tinggi = puncak bantal persegi) · sofa "cloud" channel boucle (gaya Pumpkin/Togo):
# seluruh badan dari tabung jok gemuk dengan alur dalam: 4 kanal dudukan (depan → belakang, melengkung turun ke lantai,
# atas ±35 cm), 4 kanal sandaran tegak (atas ±57 cm) + potongan sudut belakang diagonal, lengan = 3 tabung melintang yang
# naik bertahap ke belakang (±40 → ±52 cm). Tanpa kaki (alas tersembunyi). Bantal: 2 bola boucle (Ø ±24 & ±20 cm) di kiri,
# 1 bantal persegi ±42 cm di kanan bersandar miring. Kain boucle (foto: abu muda #a4a3a0).
import importlib.util, os, math
_s = importlib.util.spec_from_file_location('_batchA', os.path.join(os.path.dirname(__file__), '_batchA.py'))
B = importlib.util.module_from_spec(_s); _s.loader.exec_module(B)


def tube(B, U, x0, x1, y0, y1, z0, z1, F, rx, ry, rz_top, rz_bot=.03, ryf=None, seed=0, crown=.01, bulge=.006, side=.004, name='channel'):
    """satu kanal jok: blok lunak dengan pembulatan besar di sisi alur → alur dalam antar kanal."""
    return B.soft_block(U, x0, x1, y0, y1, z0, z1, F, rpos=(rx, ry, rz_top), rneg=(rx, ryf or ry, rz_bot), crown=crown,
                        bulge=bulge, side=side, noise=.0025, seed=seed, face=.018, name=name)


def build(U):
    W, D, H = 1.60, .80, .70
    F = U.fabric('#a4a3a0', 'boucle')
    z0 = .006
    zs, zb = .35, .575                         # atas dudukan, atas sandaran
    aw = .265                                  # lebar lengan
    cw = (W - 2 * aw) / 4                      # lebar kanal dudukan
    yf, ybk = -D / 2, .11                      # depan, muka sandaran di dudukan
    U.rbox(-W / 2 + .10, W / 2 - .10, -D / 2 + .10, D / 2 - .10, 0, z0 + .004, 'plastic', r=.002, name='glide')   # alas tersembunyi
    U.rbox(-W / 2 + aw - .02, W / 2 - aw + .02, .05, D / 2 - .06, z0, .30, F, r=.04, name='core')                   # inti (pengisi alur)
    # kanal dudukan: depan → belakang, ujung depan melengkung besar ke bawah
    for k in range(4):
        x0 = -W / 2 + aw + k * cw
        tube(B, U, x0 - .013, x0 + cw + .013, yf, ybk + .08, z0, zs, F, rx=.06, ry=.05, rz_top=.08, rz_bot=.015, ryf=.10, seed=k,
             crown=.022, bulge=.022, side=.008)
    # kanal sandaran tegak, atas membulat; sedikit miring ke belakang
    for k in range(4):
        x0 = -W / 2 + aw + k * cw
        o = tube(B, U, x0 - .013, x0 + cw + .013, ybk - .03, D / 2 + .008, z0 + .02, zb - .006, F, rx=.06, ry=.10, rz_top=.11,
                 ryf=.11, seed=10 + k, crown=.006, bulge=.02, side=.008, name='backchannel')
        B.tilt(o, -.08 - .02 * (k % 2), (0, D / 2 + .008, zb - .006))   # poros atas-belakang; kanal selang-seling beda 1°
    # lengan: 3 tabung melintang, naik bertahap ke belakang
    seg = [(-D / 2, -D / 2 + .225, .405), (-D / 2 + .195, -D / 2 + .435, .465), (-D / 2 + .405, D / 2 - .10, .515)]   # tabung saling menekan (tumpang 3 cm)
    for sx in (-1, 1):
        a0, a1 = (-W / 2, -W / 2 + aw) if sx < 0 else (W / 2 - aw, W / 2)
        for j, (y0, y1, zt) in enumerate(seg):
            tube(B, U, a0, a1, y0, y1, z0, zt, F, rx=.075, ry=.06, rz_top=.12 if j == 0 else .09, rz_bot=.015, ryf=.14 if j == 0 else .06, seed=20 + j + 3 * (sx > 0),
                 crown=.012, bulge=.02 if j == 0 else .006, side=.01, name='arm')
        # potongan sudut belakang: kanal diagonal 45° menutup sudut lengan–sandaran
        cx, cy = sx * (W / 2 - .175), D / 2 - .175
        o = tube(B, U, cx - .13, cx + .13, cy - .11, cy + .11, z0 + .01, zb - .02, F, rx=.06, ry=.08, rz_top=.085, seed=30 + (sx > 0),
                 crown=.006, name='corner')
        B.tilt(o, sx * -math.pi / 4, (cx, cy, 0), axis='Z')
    # bantal: 2 bola boucle di kiri, 1 bantal persegi di kanan bersandar ke sandaran
    def ball(cx, cy, d, seed):
        r = d / 2
        return B.soft_block(U, cx - r, cx + r, cy - r, cy + r, zs - .015, zs - .015 + d, F, rpos=(r * .98,) * 3, rneg=(r * .98,) * 3,
                            noise=.003, seed=seed, face=.014, name='ball')
    ball(-.40, ybk - .13, .245, 41)
    ball(-.17, ybk - .11, .205, 42)
    p = U.cushion(.14, .54, ybk - .15, ybk - .015, zs - .04, zs + .345, F, axis='y', P=5, bend=.6, face=.025, start=.33, lean=.55,
                  name='pillow', seed=43)
    B.tilt(p, .18, (.33, ybk - .09, zs), axis='Y')
    B.tilt(p, -.50, (.33, ybk - .09, zs), axis='Z')
