# Foto & video ulasan -> assets/reviews/<id>/ (Ledger Draft 11 K6).
# Membaca data/source/ulasan/media-jobs.json (dibuat tools/reviews/build.mjs).
# Foto: <base>.webp (sisi panjang maks 1080, q80) + <base>-t.webp (sisi pendek 240, q70). Video: disalin apa adanya.
# Yang sudah ada dilewati. python -I tools/reviews/media.py
import json, os, shutil, sys
from PIL import Image, ImageOps

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC = os.path.join(ROOT, "data", "source", "ulasan")
OUT = os.path.join(ROOT, "assets", "reviews")
jobs = json.load(open(os.path.join(SRC, "media-jobs.json"), encoding="utf8"))
done = skip = bad = 0
for j in jobs:
    src = os.path.join(SRC, j["src"])
    d = os.path.join(OUT, j["pid"])
    os.makedirs(d, exist_ok=True)
    try:
        if j["vid"]:
            dst = os.path.join(d, j["base"] + ".mp4")
            if os.path.exists(dst): skip += 1; continue
            shutil.copyfile(src, dst); done += 1; continue
        big, th = os.path.join(d, j["base"] + ".webp"), os.path.join(d, j["base"] + "-t.webp")
        if os.path.exists(big) and os.path.exists(th): skip += 1; continue
        im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
        b = im.copy(); b.thumbnail((1080, 1080), Image.LANCZOS); b.save(big, "WEBP", quality=80, method=5)
        w, h = im.size; s = 240 / min(w, h)
        t = im.resize((max(1, round(w * s)), max(1, round(h * s))), Image.LANCZOS) if s < 1 else im
        t.save(th, "WEBP", quality=70, method=5)
        done += 1
    except Exception as e:
        bad += 1; print("gagal", j["src"], e, file=sys.stderr)
print(f"selesai {done}, lewati {skip}, gagal {bad}")
