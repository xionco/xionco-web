# GUISE Ottoman · 55 × 55 × 43 (xionco.shop) · keluarga GUISE (sofa 3 dudukan): badan jok kotak, bagian atas bantal
# tufting grid 3 × 3 dengan 4 kancing (kanal turun di sisi sampai piping), piping keliling, pita bawah, lalu rangka
# kayu walnut: apron 5 cm + 4 kaki persegi tirus serong keluar (masuk dari tepi badan). Kain foto 01: graphite kebiruan.
import os, importlib.util


def _H():
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_batchd.py')
    s = importlib.util.spec_from_file_location('uph_batchd', p); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m


def build(U):
    H = _H()
    W = D = .55; Ht = .43
    F = U.fabric('#5a5f66', 'linen'); WD = 'walnut'
    zb, zp = .16, .285            # bawah badan jok, tinggi piping
    ins = .025                    # rangka kayu masuk dari tepi badan
    # pita bawah (badan) — kotak jok bertepi bulat lembut
    U.rbox(-W / 2 + .002, W / 2 - .002, -D / 2 + .002, D / 2 - .002, zb, zp, F, r=.022, name='band')
    # bantal atas tufting
    top = U.cushion(-W / 2, W / 2, -D / 2, D / 2, zp - .004, Ht, F, axis='z', P=5, bend=3, face=.025, start=.75, keep=1, name='top')
    H.conform(top, -W / 2, W / 2, -D / 2, D / 2, zp - .004, Ht - .012, r=.03, amount=.85, crown=.012, rz=.012)   # sisi busa tegak, crown 1,2 cm
    g = W / 3; xs = [-g / 2, g / 2]; ys = [-g / 2, g / 2]
    H.tuft(top, xs, ys, btn=.012, crease=.0025, sb=.016, sc=.006, side=True, side_lo=.1, side_hi=.5)
    H.buttons(U, top, xs, ys, F, r=.009, h=.006)
    H.decimate(U, top, .45)
    # piping keliling pada jahitan atas/pita
    U.tube(H.rrect(-W / 2 + .001, W / 2 - .001, -D / 2 + .001, D / 2 - .001, .028, zp, n=6), .0042, F, closed=True, name='pipe')
    # rangka kayu: apron + kaki tirus serong
    x0, y0 = W / 2 - ins, D / 2 - ins; t = .022; za0, za1 = .108, zb
    for sy in (-1, 1):
        U.rbox(-x0 + .03, x0 - .03, sy * y0 - t / 2 - sy * t / 2, sy * y0 + t / 2 - sy * t / 2, za0, za1, WD, r=.003, name='apron')
    for sx in (-1, 1):
        U.rbox(sx * x0 - t / 2 - sx * t / 2, sx * x0 + t / 2 - sx * t / 2, -y0 + .03, y0 - .03, za0, za1, WD, r=.003, name='apron')
    lt, lb, sp = .046, .027, .016
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = sx * (x0 - lt / 2), sy * (y0 - lt / 2)
            H.frustum(U, (cx, cy, zb), (cx + sx * sp, cy + sy * sp, 0), lt, lb, WD, r=.003, name='leg')
    H.floor_all(U)
