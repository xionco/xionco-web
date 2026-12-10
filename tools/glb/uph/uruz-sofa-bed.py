# URUZ Sofa Bed · 220 × 100 × 70 (xionco.shop) · sofa bed beludru: lengan pahatan tebal 22 cm sampai lantai (profil
# samping: tinggi 70 di belakang, turun melengkung ke depan, muka depan tegak dengan sudut atas radius besar), sandaran
# ketat membungkus dari lengan ke lengan (tanpa bantal sandaran → aturan C115 tidak berlaku), satu bantal dudukan panjang
# tebal, di bawahnya laci tempat tidur tarik (muka mundur 2 cm, celah sambungan), plint tersembunyi; 2 bantal lumbar.
# Kain foto 01: Aurora beludru abu hangat.
import os, math, importlib.util


def _H():
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_batchd.py')
    s = importlib.util.spec_from_file_location('uph_batchd', p); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m


def _arc(cy, cz, r, a0, a1, n=8):
    return [(cy + r * math.cos(math.radians(a0 + (a1 - a0) * k / n)), cz + r * math.sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]


def build(U):
    H = _H()
    W, D, Ht = 2.20, 1.00, .70
    F = U.fabric('#8e8986', 'velvet')
    aw = .22; xi = W / 2 - aw                       # lebar lengan, muka dalam lengan
    yf, yb = -D / 2, D / 2
    # --- lengan: profil samping (y, z) diekstrusi selebar lengan, tepi samping dibulatkan besar
    prof = [(yf + .03, 0), (yb - .03, 0)]
    prof += _arc(yb - .07, .07, .07, -90, 0, 4)[1:]          # bawah belakang
    prof += _arc(yb - .11, Ht - .11, .11, 0, 90, 10)[1:]       # puncak belakang
    # garis atas turun melengkung ke depan
    for k in range(1, 9):
        t = k / 9; y = (yb - .11) + (yf + .17 - (yb - .11)) * t
        z = Ht - (Ht - .60) * (t ** 1.6)
        prof.append((y, z))
    prof += _arc(yf + .17, .60 - .17, .17, 90, 180, 10)[1:]    # sudut depan atas radius besar
    prof += _arc(yf + .03, .03, .03, 180, 270, 3)[1:-1]        # bawah depan
    for sx in (-1, 1):
        x0 = -W / 2 if sx < 0 else xi
        H.round_extrude(U, prof, x0, x0 + aw, .09, F, n=8, dfac=lambda y, z: .3 + .7 * min(1, z / .12), name='arm')
    # --- sandaran ketat (profil: muka depan condong ke belakang, puncak membulat)
    bp = [(.27, 0), (yb - .01, 0), (yb - .01, .56)]
    bp += _arc(yb - .13, .56, .12, 0, 90, 7)[1:]
    bp += _arc(.37, .60, .08, 90, 170, 5)[1:]
    bp += [(.30, .40)]
    H.smooth_by_angle(H.loft(U, bp, 2 * xi + .04, F, plane='yz', off=-xi - .02, r=.02, seg=3, name='back'), 30)
    # --- plint tersembunyi + laci tempat tidur
    U.rbox(-xi + .04, xi - .04, yf + .08, .25, 0, .035, 'plastic', r=.003, name='plinth')
    U.rbox(-xi + .003, xi - .003, yf + .045, .30, .03, .245, F, r=.025, name='drawer')
    # --- bantal dudukan panjang
    seat = U.cushion(-xi + .002, xi - .002, yf + .025, .31, .24, .45, F, axis='z', P=5, bend=2, face=.035, start=.75, keep=1, name='seat')
    H.conform(seat, -xi + .002, xi - .002, yf + .025, .31, .24, .438, r=.055, amount=.65, crown=.012, rz=.02)
    H.decimate(U, seat, .35)
    # --- 2 bantal lumbar bersandar
    for k, cx in enumerate((-.40, .40)):
        U.cushion(cx - .24, cx + .24, .18, .31, .435, .665, F, axis='y', P=5, bend=.5, face=.03, start=.45, lean=.30, name='pillow', seed=k)
    H.floor_all(U)
