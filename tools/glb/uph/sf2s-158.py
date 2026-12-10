# SF2S 158 · 160 × 80 × 70 (xionco.shop) · sofa 2 dudukan tanpa lengan, gaya Skandinavia minimalis:
# baki/plint kayu solid (meranti, papan tepi ±4,5 cm) di atas 4 kaki bulat kayu, 2 blok dudukan tebal kotak
# (bersudut lembut) rata dengan tepi baki, 2 bantal sandaran boks miring ±13° bertumpu di belakang dudukan;
# rel sandaran kain tersembunyi di belakang (lebih rendah dari bantal), alur jahitan boxing, variasi kecil per bantal.
# Kain Vienna linen tenun (foto: oatmeal). Kaki masuk 5 cm (aturan pemilik; foto ±9 cm).
import importlib.util, os
_s = importlib.util.spec_from_file_location('_batchB', os.path.join(os.path.dirname(__file__), '_batchB.py'))
B = importlib.util.module_from_spec(_s); _s.loader.exec_module(B)


def build(U):
    W, D, H = 1.60, .80, .70
    F = U.fabric('#c8bea8', 'woven')
    WD = 'oak'
    zl, zt, zs = .11, .155, .365          # tinggi kaki, atas baki, atas dudukan
    U.legs4(W, D, WD, kind='round', h=zl, inset=.05, r=.028)
    B.wood_tray(U, W, D, zl, zt, WD, rim=.035, r=.004)
    g = .004                               # celah antar modul
    for sx, P, yaw in ((-1, 4.8, 0.0), (1, 5.2, 1.5)):       # variasi per bantal (pressure, putar sedikit)
        xa, xb = (-W / 2 + .002, -g) if sx < 0 else (g, W / 2 - .002)
        # blok dudukan monolit (sampai belakang, sandaran bertumpu di atasnya) + alur jahitan boxing
        B.box_cushion(U, xa, xb, -D / 2 + .002, D / 2 - .004, zt, zs, F, P=P, bend=3, face=.03, start=.9, keep=.35, seam=.014, name='seat')
        # bantal sandaran boks miring
        B.box_back(U, xa + .004, xb - .004, zs - .018, H + .012, D / 2 - .002, .17, .23, F, P=P, bend=3, face=.03, start=.86, keep=.35,
                   yaw=yaw, name='back')
    # rel sandaran (kain) tersembunyi: menahan bantal, lebih rendah ±18 cm dari puncak bantal
    U.rbox(-W / 2 + .03, W / 2 - .03, D / 2 - .09, D / 2 - .035, zs - .03, .48, F, r=.012, name='backrail')
