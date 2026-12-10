# Render tinjau GLB situs berwarna (Workbench, warna tekstur/material) — untuk membandingkan dengan foto xionco.shop (C122).
# blender -b --factory-startup --python tools/glb/audit-render.py -- <root> <outdir> <pid>=<glb relatif> [...]
#   → <outdir>/<pid>-34.png (3/4 depan-kiri, elevasi 12°) dan <pid>-f.png (depan lurus), 640 × 640, latar seperti foto toko.
# Tidak memakai Chrome/WebGL; satu proses Blender untuk semua produk.
import bpy, sys, os, math, mathutils
argv = sys.argv[sys.argv.index('--') + 1:]
root, out = os.path.abspath(argv[0]), os.path.abspath(argv[1]); os.makedirs(out, exist_ok=True)
V = mathutils.Vector

def setup():
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sh = sc.display.shading
    sh.light = 'STUDIO'; sh.color_type = 'MATERIAL'; sh.show_specular_highlight = True
    sh.show_cavity = True; sh.cavity_type = 'WORLD'; sh.curvature_ridge_factor = .6; sh.curvature_valley_factor = .8
    sh.show_shadows = True; sh.shadow_intensity = .35
    sc.display.light_direction = (-.45, -.55, .7)
    sc.render.resolution_x = sc.render.resolution_y = 640; sc.render.film_transparent = False
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); sc.world = w; w.color = (.82, .80, .77)
    sh.background_type = 'WORLD'

for arg in argv[2:]:
    pid, rel = arg.split('=', 1)
    bpy.ops.wm.read_factory_settings(use_empty=True); setup()
    try:
        bpy.ops.import_scene.gltf(filepath=os.path.join(root, rel))
    except Exception as e:
        print('AUDIT', pid, 'GAGAL', e, flush=True); continue
    obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for m in bpy.data.materials:   # warna tampil = Base Color (faktor × rata-rata tekstur warna bila ada); peta kasar/normal tidak dipakai
        if not m.node_tree: continue
        b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not b: continue
        c = list(b.inputs['Base Color'].default_value)[:3]
        lk = b.inputs['Base Color'].links
        if lk and lk[0].from_node.type == 'TEX_IMAGE' and lk[0].from_node.image:
            im = lk[0].from_node.image; px = list(im.pixels[:])
            if px:
                n = len(px) // 4; avg = [sum(px[i::4][:n]) / n for i in range(3)]
                avg = [((a + .055) / 1.055) ** 2.4 if a > .04045 else a / 12.92 for a in avg] if im.colorspace_settings.name == 'sRGB' else avg
                c = [a * f for a, f in zip(avg, c)]
        e = b.inputs.get('Emission Strength'); ec = b.inputs.get('Emission Color')
        m.diffuse_color = (*c, 1); m.metallic = b.inputs['Metallic'].default_value; m.roughness = b.inputs['Roughness'].default_value
    if not obs: print('AUDIT', pid, 'KOSONG', flush=True); continue
    pts = [o.matrix_world @ V(c) for o in obs for c in o.bound_box]
    lo = V((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))); hi = V((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    ctr = (lo + hi) / 2; size = hi - lo; R = max(size.length / 2, .02)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.scene.collection.objects.link(cam); bpy.context.scene.camera = cam
    cam.data.lens = 70; cam.data.clip_start = .001; cam.data.clip_end = 100
    fov = 2 * math.atan(18 / 70)
    for tag, az, el in (('34', -35, 12), ('f', 0, 4)):
        a, e = math.radians(az), math.radians(el)
        d = V((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
        dist = R / math.sin(fov / 2) * 1.04
        cam.location = ctr + d * dist
        cam.rotation_euler = (ctr - cam.location).to_track_quat('-Z', 'Y').to_euler()
        bpy.context.scene.render.filepath = os.path.join(out, '%s-%s.png' % (pid, tag))
        bpy.ops.render.render(write_still=True)
    print('AUDIT', pid, 'cm', [round(x * 100, 1) for x in size], flush=True)
