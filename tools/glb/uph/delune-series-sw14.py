# DELUNE SERIES SW14 · 85 × 85 × 73 (xionco.shop) · kursi tub bundar: alas drum silinder Ø 85 sampai lantai (tanpa kaki),
# dinding sandaran melengkung ±170° di belakang (tebal ±8,5 cm, rata dengan sisi drum, ujung dipotong tegak bertepi bulat),
# bantal dudukan bundar bermahkota ±10 cm (toko: tebal 5,5 cm = busa inti; dudukan 40 cm → 42 di puncak mahkota, sesuai foto) dengan welt atas & bawah, welt di sambungan atas drum.
# Kain fabric 54 % polyester / 26 % katun / 20 % linen, abu sedang (foto 01/05: #727271 … #8f8f8f).
import importlib.util, os, math
_s = importlib.util.spec_from_file_location('_round', os.path.join(os.path.dirname(os.path.abspath(__file__)), '_round.py'))
R = importlib.util.module_from_spec(_s); _s.loader.exec_module(R)


def build(U):
    H, Rd = .73, .4205
    F = U.fabric('#7c7c7b', 'linen')
    zd = .32                                   # atas drum
    U.lathe([(0, 0), (Rd - .022, 0), (Rd - .008, .004), (Rd - .001, .016), (Rd, .03), (Rd, zd - .012), (Rd - .003, zd - .003),
             (Rd - .012, zd), (0, zd)], F, seg=128, name='drum')
    R.ring_welt(U, 0, 0, Rd + .0005, zd - .014, F, r=.0038)
    R.arc_wall(U, Rd + .0012, .085, math.radians(86), zd - .03, H, F, seg=96, bevel=.02, name='backwall')
    o = R.round_cushion(U, 0, -.01, Rd - .01, zd - .006, .42, F, P=5, bend=.8, start=.45, face=.03, keep=.4, name='seat')
    R.edge_welts(U, o, F, zd - .006, .42)
