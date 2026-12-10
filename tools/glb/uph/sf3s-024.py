# SF3S 024 · 190 × 80 × 85 (xionco.shop) · sofa modular kotak: 3 blok dudukan sampai lantai (tanpa kaki terlihat),
# 3 bantal sandaran boks (sisi rata, sudut lembut) bersandar miring, lengan blok lebar ±62 cm. Kain Vienna linen (foto: Mid Grey).
def build(U):
    W, D, H = 1.90, .80, .85
    F = U.fabric('#a8a8a8', 'linen')
    aw, zs, zarm = .20, .43, .62          # lebar lengan, tinggi dudukan, tinggi lengan
    yb = D / 2 - .17                      # muka depan rangka sandaran
    U.rbox(-W / 2 + .03, W / 2 - .03, -D / 2 + .03, D / 2 - .03, 0, .012, 'plastic', r=.002)   # alas tersembunyi
    for sx in (-1, 1):                                                                           # lengan blok
        xa, xb = (-W / 2, -W / 2 + aw) if sx < 0 else (W / 2 - aw, W / 2)
        U.rbox(xa, xb, -D / 2, D / 2, .012, zarm, F, r=.028, name='arm')
    U.rbox(-W / 2 + aw - .002, W / 2 - aw + .002, yb, D / 2, .012, H - .13, F, r=.03, name='backframe')   # rangka sandaran (lebih rendah dari bantal)
    xi = W / 2 - aw; n = 3; cw = 2 * xi / n
    for k in range(n):
        xa, xb = -xi + k * cw + .004, -xi + (k + 1) * cw - .004
        # blok dudukan monolit: badan + lapisan atas ber-cloth dengan tapak sama (tidak menjorok)
        U.rbox(xa, xb, -D / 2 + .01, yb, .012, zs - .07, F, r=.02, name='seatbase')
        U.cushion(xa, xb, -D / 2 + .01, yb, zs - .075, zs, F, axis='z', P=5, bend=3, face=.03, start=.75, name='seat', seed=k)
        # bantal sandaran boks: mulai tebal (start .7) + bending 2 → sisi tetap rata, sudut tidak lancip
        U.cushion(xa + .008, xb - .008, yb - .17, yb + .01, zs - .02, H - .005, F, axis='y', P=5, bend=2, face=.03, start=.7, lean=.15, name='back', seed=10 + k)
