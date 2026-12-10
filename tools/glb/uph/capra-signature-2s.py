# CAPRA SIGNATURE 2S · 130 × 80 × 70 (xionco.shop) · sofa 2 dudukan keluarga CAPRA (Signature): cangkang bingkai faux
# leather karamel, jok abu 2 dudukan + 2 bantal sandaran, 2 bantal panjang 60 × 30, bantal kotak khaki oranye + bantal kotak abu,
# kaki mindi cat hitam miring keluar. Builder bersama: uph/_capra.py.
import importlib.util, os
_s = importlib.util.spec_from_file_location('_capra', os.path.join(os.path.dirname(os.path.abspath(__file__)), '_capra.py'))
C = importlib.util.module_from_spec(_s); _s.loader.exec_module(C)

def build(U):
    C.sofa(U, 1.30, .80, .70, 2, [('grey', .32, .42, .5), ('orange', .10, .48, -.22)])
