# SF3S X24 · 200 × 100 × 70 (xionco.shop) · sofa modular blok rendah & dalam (lounge), semua jok kain dengan piping:
# 2 lengan blok lebar 26 cm (welt mengelilingi panel samping), 2 blok dudukan sampai plint (welt atas & bawah),
# rangka sandaran jok (8 cm lebih rendah dari bantal), 2 bantal sandaran boks miring ber-welt, plint gelap tersembunyi
# (celah bayangan ±2 cm), + 2 bantal hias (lumbar kiri, persegi kanan) seperti foto. Kain Vienna linen (foto: abu muda).
import importlib.util, os, math
_s = importlib.util.spec_from_file_location('_batchB', os.path.join(os.path.dirname(__file__), '_batchB.py'))
B = importlib.util.module_from_spec(_s); _s.loader.exec_module(B)


def build(U):
    W, D, H = 2.00, 1.00, .70
    F = U.fabric('#c9c8c4', 'linen')
    zp, zs, za = .022, .39, .55                 # atas plint, atas dudukan, atas lengan
    aw = .26
    xi = W / 2 - aw
    U.rbox(-W / 2 + .035, W / 2 - .035, -D / 2 + .035, D / 2 - .035, 0, zp, 'plastic', r=.002, name='plinth')
    for sx in (-1, 1):                          # lengan blok ber-welt (panel samping)
        xa, xb = (-W / 2, -xi) if sx < 0 else (xi, W / 2)
        B.side_cushion(U, xa, xb, -D / 2, D / 2, zp, za, F, P=5, bend=3, face=.03, start=.9, keep=.2, piping='box', name='arm')
    U.rbox(-xi, xi, D / 2 - .14, D / 2 - .002, zp, H - .08, F, r=.03, name='backframe')             # rangka sandaran
    tb, lean = .20, .10
    zbk, ztk, yrear = zs - .03, H + .006, D / 2 - .132
    ys = B.back_front_y(zs - .05, zbk, ztk, yrear, tb, lean) + .004
    g = .003
    for sx, P, yaw in ((-1, 4.8, 0.0), (1, 5.2, 1.2)):
        xa, xb = (-xi + g, -g) if sx < 0 else (g, xi - g)
        U.cushion(xa, xb, -D / 2 + .004, ys, zp, zs, F, axis='z', P=P, bend=3, face=.03, start=.92, keep=.2, piping='box', name='seat')
        o = B.back_cushion(U, xa + .004, xb - .004, zbk, ztk, yrear, tb, lean, F, P=P, bend=2.5, face=.03, start=.8, keep=.3,
                           piping='box', name='back')
    # bantal hias: lumbar 50 × 30 (kiri, bersandar miring) dan persegi 45 × 45 (kanan, tegak di sandaran)
    yb = B.back_front_y(zs + .12, zbk, ztk, yrear, tb, lean)
    o = U.cushion(-xi + .03, -xi + .53, yb - .13, yb - .01, zs - .01, zs + .29, F, axis='y', P=5, bend=.5, face=.03, start=.35,
                  lean=.45, keep=.35, name='pillow')
    B.turn(o, (-xi + .28, yb - .07, zs + .14), yaw=14)
    o = U.cushion(xi - .47, xi - .05, yb - .14, yb - .01, zs - .02, H - .012, F, axis='y', P=5, bend=.5, face=.03, start=.35,
                  lean=.36, keep=.35, name='pillow')
    B.turn(o, (xi - .26, yb - .07, zs + .15), yaw=-8)
    B.thin_pipes(U, 0, .25)                     # piping ringan (anggaran segitiga)
