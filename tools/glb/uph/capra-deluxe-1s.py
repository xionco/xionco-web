# CAPRA DELUXE 1S · 85 × 90 × 70 (xionco.shop) · kursi 1 dudukan keluarga CAPRA: cangkang bingkai faux leather karamel
# (lengan panel tipis, rel dasar), jok faux leather abu: 1 dudukan tebal + 1 bantal sandaran, 2 bantal panjang 60 × 30 di lengan,
# kaki mindi cat hitam miring keluar. Dudukan 40 cm (tebal 18), kaki 15 cm. Builder bersama: uph/_capra.py.
import importlib.util, os
_s = importlib.util.spec_from_file_location('_capra', os.path.join(os.path.dirname(os.path.abspath(__file__)), '_capra.py'))
C = importlib.util.module_from_spec(_s); _s.loader.exec_module(C)

def build(U):
    C.sofa(U, .85, .90, .70, 1, ())
