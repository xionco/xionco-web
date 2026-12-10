# ASHARA 34 · ranjang elektrik adjustable (tanpa baris ukuran di toko → taksiran dari foto: kasur King 180 × 200,
# rangka 200 × 222 × 105). Rangka kotak berlapis kulit sintetis abu hangat: dinding keliling 10 cm setinggi 30 cm (kasur
# masuk di dalam bingkai, plint tersembunyi), kepala ranjang panel polos 10 cm setinggi 105 cm selebar rangka. Kasur putih
# 24 cm dilengkungkan mengikuti posisi foto 01 (kepala naik 42°, punuk lutut, kaki datar) di atas dek mekanisme gelap;
# 4 bantal putih bersandar di bagian kepala. Model statis (pose foto), kasur & bantal role baked (tidak ikut varian kain).
import os, math, importlib.util


def _H():
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_batchd.py')
    s = importlib.util.spec_from_file_location('uph_batchd', p); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m


def build(U):
    H = _H()
    L = U.leather('#8e8a86'); K = 'plastic'
    WHITE = 'lib:fabric-linen#ecebe7@baked'
    W, Dm, Wm = 2.00, 2.00, 1.80               # lebar rangka, panjang & lebar kasur
    rim, zr = .10, .30                          # tebal dinding bingkai, tinggi bingkai
    yfoot = -1.11; yhb = yfoot + rim + Dm + .002   # muka depan bingkai, muka depan kepala ranjang
    # --- bingkai (dinding keliling) + plint + dek gelap
    U.rbox(-W / 2 + .03, W / 2 - .03, yfoot + .03, yhb - .03, 0, .03, K, r=.003, name='plinth')
    U.rbox(-W / 2, W / 2, yfoot, yfoot + rim, .025, zr, L, r=.02, name='rim')
    U.rbox(-W / 2, W / 2, yhb - rim * .5, yhb, .025, zr, L, r=.02, name='rim')
    for sx in (-1, 1):
        x0, x1 = (-W / 2, -W / 2 + rim) if sx < 0 else (W / 2 - rim, W / 2)
        U.rbox(x0, x1, yfoot + rim - .02, yhb - rim * .5 + .02, .025, zr, L, r=.02, name='rim')
    U.rbox(-W / 2 + rim - .005, W / 2 - rim + .005, yfoot + rim - .005, yhb - rim * .5 + .005, .2, .27, K, r=.004, name='deck')
    # --- kepala ranjang
    U.rbox(-W / 2, W / 2, yhb, yhb + .10, .025, 1.05, L, r=.025, name='headboard')
    U.rbox(-W / 2 + .03, W / 2 - .03, yhb + .02, yhb + .08, 0, .03, K, r=.003, name='plinth')
    # --- kasur lengkung (pose foto 01)
    segs = [(.50, 0, 0), (.17, 0, 22), (.17, 22, -16), (.15, -16, 0), (.22, 0, 0), (.27, 0, 42)]
    segs.append((Dm - sum(s[0] for s in segs) + .01, 42, 42))
    sp, Ls = H.spine_from_angles(segs)
    y0 = yfoot + rim + .002; zb = .27; T = .24
    mat = U.rbox(-Wm / 2, Wm / 2, y0, y0 + Dm, zb, zb + T, WHITE, r=.04, seg=4, name='mattress')
    H.slice_axis(mat, 1, .02); H.bend(mat, sp, y0, zb, oy=y0, oz=zb); H.smooth_by_angle(mat, 30)
    # dek mekanisme di bawah kasur: pelat lengkung gelap + isi gelap sampai dek (terlihat di bawah bagian yang naik)
    pl = U.rbox(-Wm / 2 + .03, Wm / 2 - .03, y0 + .01, y0 + Dm - .01, zb - .025, zb, K, r=.004, name='plate')
    H.slice_axis(pl, 1, .02); H.bend(pl, sp, y0, zb, oy=y0, oz=zb)
    prof = []
    n = 120
    for k in range(n + 1):
        (py, pz), a = sp(Ls * k / n); prof.append((y0 + py, zb + pz - .02))
    prof += [(prof[-1][0], .265), (prof[0][0], .265)]
    H.loft(U, prof, Wm - .12, K, plane='yz', off=-(Wm - .12) / 2, r=0, name='mech')
    # --- bantal di bagian kepala (bersandar di kasur yang miring 40°)
    def on_head(s, x, w, h, t, lean_extra=0.0, name='pillow'):
        (py, pz), a = sp(s); ny, nz = -math.sin(a), math.cos(a)
        cy = y0 + py + (T + t / 2 + .02) * ny; cz = zb + pz + (T + t / 2 + .02) * nz
        U.cushion(x - w / 2, x + w / 2, cy - h / 2, cy + h / 2, cz - t / 2, cz + t / 2, WHITE, axis='z', P=5, bend=.5, face=.03,
                  start=.45, lean=-(a + lean_extra), name=name)
    on_head(1.74, -.42, .66, .46, .16, .22)
    on_head(1.74, .42, .66, .46, .16, .22)
    on_head(1.50, -.20, .50, .34, .13, .2, 'pillow_s')
    on_head(1.50, .26, .50, .34, .13, .2, 'pillow_s')
