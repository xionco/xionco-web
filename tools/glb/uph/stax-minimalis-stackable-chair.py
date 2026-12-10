# STAX Minimalis Stackable Chair · 45 × 45 × 73, dudukan 43, rangka 4 × 2 cm (xionco.shop) · kursi tumpuk kayu sungkai
# terang, gaya zen: semua batang lurus 4 × 2 cm. Kaki depan di sudut rangka; kaki belakang = tiang sandaran tegak, lebih
# sempit dari dudukan (agar bisa ditumpuk), naik sampai 73 cm dengan palang atas 5 cm. Papan dudukan 2,5 cm di atas apron
# 4 cm, menjorok 2 cm dari kaki (aturan C116). Kayu terang ('ash'); serat mengikuti panjang tiap batang.
def build(U):
    WD = 'ash'; R = .002
    W, D, Ht, zs = .45, .45, .73, .43
    ov = .02                       # papan menjorok dari kaki
    tb, ta = .025, .04             # tebal papan, tinggi apron
    fx, fy = W / 2 - ov, -D / 2 + ov          # muka luar kaki depan
    bx, by = W / 2 - .035, D / 2 - ov          # muka luar tiang belakang (lebih sempit)
    za1 = zs - tb; za0 = za1 - ta
    # kaki depan 2 (x) × 4 (y)
    for sx in (-1, 1):
        x0, x1 = sorted((sx * fx, sx * (fx - .02)))
        U.rbox(x0, x1, fy, fy + .04, 0, za1, WD, r=R, name='leg')
    # tiang belakang 2 (x) × 4 (y) sampai puncak
    for sx in (-1, 1):
        x0, x1 = sorted((sx * bx, sx * (bx - .02)))
        U.rbox(x0, x1, by - .04, by, 0, Ht, WD, r=R, name='post')
    # palang atas sandaran 5 × 2
    U.rbox(-bx + .02, bx - .02, by - .03, by - .01, Ht - .05, Ht - .003, WD, r=R, name='toprail')
    # apron: depan, belakang, samping (samping dari kaki depan ke tiang belakang)
    U.rbox(-fx + .02, fx - .02, fy, fy + .02, za0, za1, WD, r=R, name='apron')
    U.rbox(-bx + .02, bx - .02, by - .035, by - .015, za0, za1, WD, r=R, name='apron')
    for sx in (-1, 1):
        x0, x1 = sorted((sx * fx, sx * (fx - .02)))
        U.rbox(x0, x1, fy + .04, by - .04, za0, za1, WD, r=R, name='apron')
    # papan dudukan (tiang belakang menembus papan = takik)
    U.rbox(-W / 2, W / 2, -D / 2, D / 2, za1, zs, WD, r=.003, name='seat')
