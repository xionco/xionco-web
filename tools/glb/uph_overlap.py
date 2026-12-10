# Pemeriksa bagian jok yang saling menembus (C123, 5 Des 2026: pemilik "bantal2 masih banyak yang menimpa dan hilang detail").
# blender -b --factory-startup --python tools/glb/uph_overlap.py -- <root situs> <id> [<id> ...]
# Membangun ulang produk dari tools/glb/uph/<id>.py TANPA mengekspor, lalu melaporkan pasangan bagian yang permukaannya
# berpotongan (BVHTree.overlap) beserta jumlah segitiga yang bertabrakan. Bantal/bolster/sandaran yang saling menembus = cacat.
import bpy, sys, os, importlib.util, itertools
from mathutils.bvhtree import BVHTree
argv = sys.argv[sys.argv.index('--') + 1:]
root = os.path.abspath(argv[0]); ids = argv[1:]
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
import upholstery as U
U.ROOT = root
SOFT = ('seat', 'back', 'pillow', 'bolster', 'cushion')
for pid in ids:
    bpy.ops.wm.read_factory_settings(use_empty=True); U.PARTS.clear(); U.MATS.clear()
    spec = importlib.util.spec_from_file_location('uph_' + pid.replace('-', '_'), os.path.join(here, 'uph', pid + '.py'))
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod); mod.build(U)
    obs = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.name != 'rev_cam']
    dg = bpy.context.evaluated_depsgraph_get(); trees, verts = {}, {}
    for o in obs:
        ev = o.evaluated_get(dg); me = ev.to_mesh()
        vs = [o.matrix_world @ v.co for v in me.vertices]; verts[o.name] = vs[::3]
        trees[o.name] = BVHTree.FromPolygons(vs, [p.vertices[:] for p in me.polygons]); ev.to_mesh_clear()
    from mathutils import Vector
    DIRS = [Vector((.577, .577, .577)), Vector((-.6, .2, .77)).normalized()]
    def inside(t, v):   # paritas sinar: jumlah potong ganjil di dua arah = di dalam (mesh tertutup)
        votes = 0
        for d in DIRS:
            o, n = v.copy(), 0
            for _ in range(64):
                hit = t.ray_cast(o, d)
                if hit[0] is None: break
                n += 1; o = hit[0] + d * 1e-5
            votes += n % 2
        return votes == len(DIRS)
    def depth(a, b):   # titik a di dalam b → kedalaman = jarak ke permukaan b terdekat (m)
        t, d = trees[b], []
        for v in verts[a]:
            if inside(t, v): d.append(t.find_nearest(v)[3])
        return (max(d) if d else 0.0), len(d) / max(1, len(verts[a]))
    bad = []
    for a, b in itertools.combinations(obs, 2):
        if not (a.name.startswith(SOFT) or b.name.startswith(SOFT)): continue
        if a.name.startswith('welt') or b.name.startswith('welt'): continue
        if not trees[a.name].overlap(trees[b.name]): continue
        da, fa = depth(a.name, b.name); db, fb = depth(b.name, a.name)
        bad.append((max(da, db), a.name, b.name, fa, fb))
    bad.sort(reverse=True)
    print('OVERLAP %s pasangan=%d (kedalaman tembus maks, cm · %% titik di dalam)' % (pid, len(bad)), flush=True)
    for dmax, a, b, fa, fb in bad[:30]: print('   %5.1f cm  %-14s x %-14s  %4.1f%% / %4.1f%%' % (dmax * 100, a, b, fa * 100, fb * 100), flush=True)
