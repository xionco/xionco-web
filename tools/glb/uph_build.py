# Pembangun furnitur jok (C120): tiap produk = tools/glb/uph/<id>.py berisi build(U) memakai pustaka upholstery.py.
# blender -b --factory-startup --python tools/glb/uph_build.py -- <root situs> <id> [<id> ...] [--review] [--out model.glb]
#   hasil: assets/items/<id>/model.glb  ·  gambar tinjau: data/source/uph-review/<id>-*.png (tidak online)
import bpy, sys, os, importlib.util, time
argv = sys.argv[sys.argv.index('--') + 1:]
root = os.path.abspath(argv[0]); flags = [a for a in argv[1:] if a.startswith('--')]; ids = [a for a in argv[1:] if not a.startswith('--')]
outname = 'model.glb'
if '--out' in argv: outname = argv[argv.index('--out') + 1]; ids = [i for i in ids if i != outname]
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
import upholstery as U
U.ROOT = root
for pid in ids:
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True); U.PARTS.clear(); U.MATS.clear()
    spec = importlib.util.spec_from_file_location('uph_' + pid.replace('-', '_'), os.path.join(here, 'uph', pid + '.py'))
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    mod.build(U)
    out = os.path.join(root, 'assets', 'items', pid, outname)
    ob, tris = U.finish(pid, out, getattr(mod, 'BUDGET', 90000))
    msg = 'UPH %s cm %s tris %d %dKB %.0fs' % (pid, [round(x * 100, 1) for x in ob.dimensions], tris, os.path.getsize(out) / 1024, time.time() - t0)
    if '--review' in flags:
        rd = os.path.join(root, 'data', 'source', 'uph-review'); os.makedirs(rd, exist_ok=True)
        U.review(ob, os.path.join(rd, pid))
    print(msg, flush=True)
