# CAPRA DELUXE 2S · 144 × 90 × 70 (xionco.shop) · sofa 2 dudukan keluarga CAPRA: cangkang bingkai faux leather karamel,
# jok faux leather abu 2 dudukan + 2 bantal sandaran, 2 bantal panjang 60 × 30, bantal kotak khaki oranye + bantal kotak abu
# (isi paket toko), kaki mindi cat hitam miring keluar. Builder bersama: uph/_capra.py.
import importlib.util, os
_s = importlib.util.spec_from_file_location('_capra', os.path.join(os.path.dirname(os.path.abspath(__file__)), '_capra.py'))
C = importlib.util.module_from_spec(_s); _s.loader.exec_module(C)

def build(U):
    C.sofa(U, 1.44, .90, .70, 2, [('grey', .36, .42, .5), ('orange', .12, .48, -.22)])
