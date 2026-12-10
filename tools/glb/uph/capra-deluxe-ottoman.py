# CAPRA DELUXE OTTOMAN · 72 × 72 × 40 (xionco.shop) · ottoman keluarga CAPRA: baki faux leather karamel (rel tipis) di atas
# kaki mindi cat hitam miring keluar, dek abu, bantal faux leather abu tebal bermahkota dengan welt atas. Builder: uph/_capra.py.
import importlib.util, os
_s = importlib.util.spec_from_file_location('_capra', os.path.join(os.path.dirname(os.path.abspath(__file__)), '_capra.py'))
C = importlib.util.module_from_spec(_s); _s.loader.exec_module(C)

def build(U):
    C.ottoman(U, .72, .72, .40)
