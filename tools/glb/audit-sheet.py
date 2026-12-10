# Lembar banding (C122): per baris satu produk → foto toko 01 · 02 · 03 | render 3/4 · depan (dari audit-render.py).
# python -I tools/glb/audit-sheet.py <root> <dir render> <out.jpg> <pid> [...]
import os, sys, glob
from PIL import Image, ImageDraw, ImageFont
root, rd, out, ids = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
T, pad, lab = 260, 6, 22
try: font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 15)
except Exception: font = ImageFont.load_default()
def tile(p):
    c = Image.new('RGB', (T, T), (233, 228, 220))
    if p and os.path.exists(p):
        im = Image.open(p).convert('RGB'); im.thumbnail((T, T)); c.paste(im, ((T - im.width) // 2, (T - im.height) // 2))
    return c
W = 5 * T + 6 * pad; H = len(ids) * (T + lab + pad) + pad
sh = Image.new('RGB', (W, H), (38, 34, 30)); d = ImageDraw.Draw(sh)
for i, pid in enumerate(ids):
    y = pad + i * (T + lab + pad)
    ph = sorted(glob.glob(os.path.join(root, 'data/source/shop-img', pid, '0*')))[:3]
    cells = ph + [None] * (3 - len(ph)) + [os.path.join(rd, pid + '-34.png'), os.path.join(rd, pid + '-f.png')]
    for k, p in enumerate(cells): sh.paste(tile(p), (pad + k * (T + pad), y + lab))
    d.text((pad, y + 3), pid + '    foto toko 01 · 02 · 03   |   model sekarang 3/4 · depan', fill=(230, 218, 196), font=font)
sh.save(out, quality=86); print(out, sh.size)
