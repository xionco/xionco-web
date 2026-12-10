# CAPRA SIGNATURE 1S · 80 × 80 × 70 (xionco.shop) · kursi 1 dudukan keluarga CAPRA (versi Signature lebih ringkas):
# cangkang bingkai faux leather karamel, jok faux leather abu 1 dudukan + 1 bantal sandaran, 2 bantal panjang 60 × 30,
# kaki mindi cat hitam miring keluar. Builder bersama: uph/_capra.py.
import importlib.util, os
_s = importlib.util.spec_from_file_location('_capra', os.path.join(os.path.dirname(os.path.abspath(__file__)), '_capra.py'))
C = importlib.util.module_from_spec(_s); _s.loader.exec_module(C)

def build(U):
    C.sofa(U, .80, .80, .70, 1, ())
