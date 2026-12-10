# GUISE Storage Bench · 120 × 60 × 43 (xionco.shop) · keluarga GUISE: bangku-peti tanpa kaki terlihat. Badan kotak jok
# sampai lantai (plint gelap tersembunyi masuk 3 cm → garis bayangan), tutup jok tufting grid 5 × 3 dengan 8 kancing,
# kanal turun di sisi tutup, celah sambungan tutup/peti, tutup sedikit lebih lebar dari peti. Kain foto 01: graphite.
import os, importlib.util


def _H():
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_batchd.py')
    s = importlib.util.spec_from_file_location('uph_batchd', p); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m


def build(U):
    H = _H()
    W, D, Ht = 1.20, .60, .43
    F = U.fabric('#5a5f66', 'linen')
    zp, zs, zl = .014, .252, .258          # atas plint, atas peti, bawah tutup
    U.rbox(-W / 2 + .03, W / 2 - .03, -D / 2 + .03, D / 2 - .03, 0, zp + .004, 'plastic', r=.003, name='plinth')
    U.rbox(-W / 2 + .005, W / 2 - .005, -D / 2 + .005, D / 2 - .005, zp, zs, F, r=.014, name='chest')
    lid = U.cushion(-W / 2, W / 2, -D / 2, D / 2, zl, Ht, F, axis='z', P=5, bend=3, face=.03, start=.8, keep=1, name='lid')
    H.conform(lid, -W / 2, W / 2, -D / 2, D / 2, zl, Ht - .01, r=.04, amount=.85, crown=.01, rz=.015)
    gx = W / 5; gy = D / 3
    xs = [-1.5 * gx, -.5 * gx, .5 * gx, 1.5 * gx]; ys = [-gy / 2, gy / 2]
    H.tuft(lid, xs, ys, btn=.011, crease=.0025, sb=.016, sc=.006, side=True, side_lo=.12, side_hi=.55)
    H.buttons(U, lid, xs, ys, F, r=.0085, h=.006)
    H.decimate(U, lid, .4)
