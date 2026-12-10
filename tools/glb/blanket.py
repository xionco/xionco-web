# C113 · Selimut kain + kasur + bantal POEL dibetulkan LANGSUNG di GLB jadi (sudah fit ukuran toko, serat kayu, kompres) —
# bagian lain (rangka, node skala, extras) tidak disentuh. Pemilik (13 Nov): "tidak ada garis putih di atas dan di bawah frame,
# yang biru itu selimut", "120 cm ukuran bantalnya oversize".
#   blender -b --factory-startup -P tools/glb/blanket.py -- <root situs> <path glb relatif> [...]
# - Selimut (rajut biru) disimulasikan dengan Blender Cloth: menutup ±64 % kasur dari kaki, menjuntai 20 cm melewati sisi & kaki,
#   jatuh di atas kasur + rangka (penghalang) → lipatan alami; sisi kasur tidak terlihat. Sprei putih hanya tampak di sisi bantal
#   (seperti foto xionco.shop).
# - Kasur: alas dinaikkan ke dalam rangka (dulu sisi putih tampak di bawah bibir rangka).
# - Bantal: kasur < 150 cm = 1 bantal; lebar maks 70 cm dan muat di kasur (diperkecil seragam).
# Sesudahnya: node tools/compress/compress.js <file>.
import bpy, bmesh, sys, os, math
import numpy as np
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:]
ROOT = os.path.abspath(argv[0]); FILES = argv[1:]
HANG, COVER = .2, .64
DEBUG = os.environ.get('XC_DEBUG') == '1'

def lin(h): h = h.lstrip('#'); return [((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (0, 2, 4)]
TEX = {}
def texmat(name, setname, hx, rough, nstr=.6):
    """C114: material kain bertekstur pustaka (assets/library/textures/<set>: albedo/normal/rough), albedo diwarnai ke hx"""
    if name in TEX: return TEX[name]
    d = os.path.join(os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')), 'assets', 'library', 'textures', setname)   # pustaka selalu dari folder situs
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    a = nt.nodes.new('ShaderNodeTexImage'); a.image = bpy.data.images.load(os.path.join(d, 'albedo.webp'))
    px = np.empty(len(a.image.pixels), dtype=np.float32); a.image.pixels.foreach_get(px); px = px.reshape(-1, 4)
    want = np.array([int(hx.lstrip('#')[i:i + 2], 16) / 255 for i in (0, 2, 4)], dtype=np.float32); mu = px[:, :3].mean(0); px[:, :3] = np.clip(px[:, :3] * (want / np.maximum(mu, 1e-3)), 0, 1)
    im2 = bpy.data.images.new(name + '-tint', a.image.size[0], a.image.size[1]); im2.pixels.foreach_set(px.ravel()); im2.pack(); a.image = im2
    nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    if os.path.exists(os.path.join(d, 'normal.webp')):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(os.path.join(d, 'normal.webp')); n.image.colorspace_settings.name = 'Non-Color'
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = nstr; nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = 0
    # tanpa sheen: ekspor glTF memberi sheenColor putih 1,1,1 -> kain tampak pucat/putih di panggung
    # piksel gambar byte = sRGB, jadi target warna juga sRGB (bukan linear)
    m['role'] = 'baked'; m['lib'] = setname; TEX[name] = m; return m
def uvbox(o, s):   # UV kotak dalam meter (s = ukuran satu ulangan tekstur)
    me = o.data
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    uv = me.uv_layers.active.data; mw = o.matrix_world
    for p in me.polygons:
        n = mw.to_3x3() @ p.normal; ax = max(range(3), key=lambda k: abs(n[k])); a, b = [k for k in range(3) if k != ax]
        for li in p.loop_indices:
            co = mw @ me.vertices[me.loops[li].vertex_index].co; uv[li].uv = (co[a] / s, co[b] / s)
def wbox(objs):
    pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    return Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))), Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))

for rel in FILES:
    f = os.path.join(ROOT, rel)
    TEX.clear(); bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f)   # factory reset menghapus material lama
    sc = bpy.context.scene; bpy.context.view_layer.update()
    ms = [o for o in sc.objects if o.type == 'MESH']
    kas = [o for o in ms if o.name.startswith('kasur')][0]
    sel = [o for o in ms if o.name.startswith('selimut')]
    pil = [o for o in ms if o.name.startswith('bantal')]
    frame = [o for o in ms if o not in sel and o not in pil and o is not kas]
    kmn, kmx = wbox([kas]); W = kmx.x - kmn.x; yc = (kmn.y + kmx.y) / 2
    pc = sum((sum(wbox([p]), Vector()) / 2 for p in pil), Vector()) / max(1, len(pil))
    head = 1 if pc.y > yc else -1
    # bibir rangka: titik rangka tertinggi di bawah atas kasur, di dalam tapak kasur, jauh dari sisi kepala
    zf = kmn.z
    for o in frame:
        mw = o.matrix_world
        for v in o.data.vertices:
            c = mw @ v.co
            if c.z <= kmx.z and kmn.x - .1 < c.x < kmx.x + .1 and kmn.y - .1 < c.y < kmx.y + .1 and abs(c.y - (kmx.y if head == 1 else kmn.y)) > .6: zf = max(zf, c.z)
    # 1. kasur: alas naik ke dalam rangka
    zb = max(kmn.z, zf - .015); inv = kas.matrix_world.inverted(); mw = kas.matrix_world
    for v in kas.data.vertices:
        c = mw @ v.co
        if c.z < zb: v.co = inv @ Vector((c.x, c.y, zb))
    # 2. bantal: 1 bantal bila < 150 cm, lebar nyata
    if W < 1.5 and len(pil) > 1:
        for o in pil[1:]: bpy.data.objects.remove(o, do_unlink=True)
        pil = pil[:1]
        p0 = pil[0]; a, b = wbox([p0]); p0.location.x += (kmn.x + kmx.x) / 2 - (a.x + b.x) / 2
        bpy.context.view_layer.update()
    tgt = min(.70, (W - .16) / max(1, len(pil)))
    for o in pil:
        a, b = wbox([o]); pw = b.x - a.x
        if pw > tgt:
            k = tgt / pw; base = Vector(((a.x + b.x) / 2, (a.y + b.y) / 2, a.z)); o.location = base + (o.location - base) * k; o.scale = o.scale * k
    bpy.context.view_layer.update()
    # 2b. bantal rebah (C114, pemilik: "lebih tiduran, hanya naik sedikit angelnya"): sumbu tipis bantal (PCA) diputar ke atas,
    #     condong 12 derajat ke kaki (sisi kepala sedikit naik), alas bantal menempel di atas kasur dekat ujung kepala
    for o in pil:
        bpy.context.view_layer.update()
        P = np.array([tuple(o.matrix_world @ v.co) for v in o.data.vertices]); c0 = P.mean(0)
        w_, V_ = np.linalg.eigh(np.cov((P - c0).T)); nrm = Vector(V_[:, 0]); nrm = nrm if nrm.z >= 0 else -nrm
        tgt_n = Vector((0, -head * math.sin(math.radians(12)), math.cos(math.radians(12))))
        q = nrm.rotation_difference(tgt_n); M_ = Matrix.Translation(Vector(c0)) @ q.to_matrix().to_4x4() @ Matrix.Translation(-Vector(c0))
        o.matrix_world = M_ @ o.matrix_world; bpy.context.view_layer.update()
        a, b = wbox([o]); hy = kmx.y if head == 1 else kmn.y
        o.location.z += kmx.z - .012 - a.z
        o.location.y += (hy - .04 - b.y) if head == 1 else (hy + .04 - a.y)
    bpy.context.view_layer.update()
    # 3. selimut kain
    mat = sel[0].active_material if sel else None
    for o in sel: bpy.data.objects.remove(o, do_unlink=True)
    fmn, fmx = wbox(frame); fx0, fx1 = max(fmn.x, kmn.x - .05), min(fmx.x, kmx.x + .05)
    BW, BL = (fx1 - fx0) + 2 * HANG, (kmx.y - kmn.y) * COVER + HANG
    foot = kmn.y if head == 1 else kmx.y
    cy = foot - head * HANG + head * BL / 2
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=max(30, int(BW * 55)), y_subdivisions=max(40, int(BL * 55)), size=1, location=((fx0 + fx1) / 2, cy, kmx.z + .012))
    bl = bpy.context.active_object; bl.name = 'selimut'; bl.scale = (BW, BL, 1); bpy.ops.object.transform_apply(scale=True)
    # tepi sisi kepala yang terletak di atas kasur dipaku (selimut nyata tidak melorot ke kaki karena berat juntaian)
    edge = max(v.co.y for v in bl.data.vertices) if head == 1 else min(v.co.y for v in bl.data.vertices)
    vg = bl.vertex_groups.new(name='paku'); vg.add([v.index for v in bl.data.vertices if abs(v.co.y - edge) < .02 and kmn.x + .03 < v.co.x + bl.location.x < kmx.x - .03], 1.0, 'REPLACE')
    for o in [kas] + frame + pil:
        bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True)
        bpy.ops.object.modifier_add(type='COLLISION'); o.collision.thickness_outer = .01; o.collision.cloth_friction = 12; o.collision.use_culling = False   # dua sisi: normal hasil impor bisa terbalik
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = bl; bl.select_set(True)
    bpy.ops.object.modifier_add(type='CLOTH'); cm = bl.modifiers[-1]; st = cm.settings
    st.quality = 8; st.mass = .3; st.tension_stiffness = 15; st.compression_stiffness = 15; st.shear_stiffness = 8; st.bending_stiffness = .4; st.air_damping = 1.5
    cm.collision_settings.distance_min = .01; cm.collision_settings.use_self_collision = False; cm.collision_settings.collision_quality = 3
    st.vertex_group_mass = 'paku'; st.pin_stiffness = 1.0
    bpy.context.view_layer.update()
    sc.frame_start, sc.frame_end = 1, 70
    for fr in range(1, 71):
        sc.frame_set(fr)
        if DEBUG and fr % 10 == 0:
            ev = bl.evaluated_get(bpy.context.evaluated_depsgraph_get()); zs = [(ev.matrix_world @ v.co).z for v in ev.data.vertices]; print('  frame', fr, 'z %.3f..%.3f' % (min(zs), max(zs)), flush=True)
    bpy.context.view_layer.objects.active = bl; bpy.ops.object.modifier_apply(modifier=cm.name)
    for o in [kas] + frame + pil:
        for m in [m for m in o.modifiers if m.type == 'COLLISION']: o.modifiers.remove(m)
    sm = bl.modifiers.new('tebal', 'SOLIDIFY'); sm.thickness = .008; sm.offset = 1
    bpy.ops.object.modifier_apply(modifier='tebal')
    bl.data.materials.append(texmat('selimut rajut biru', 'x-kain-cotton-jersey', '#2f3e58', .9, .8)); uvbox(bl, .22)
    kas.data.materials.clear(); kas.data.materials.append(texmat('sprei katun putih', 'fabric-linen', '#ecebe6', .88, .5)); uvbox(kas, .35)
    for o in pil: o.data.materials.clear(); o.data.materials.append(texmat('bantal katun putih', 'fabric-linen', '#f3f1ec', .85, .45)); uvbox(o, .3)
    for p in bl.data.polygons: p.use_smooth = True
    a, b = wbox([bl])
    print('[selimut]', rel, 'kasur %.2f m, bantal %d (%.2f m), selimut %.2f x %.2f, turun ke z %.3f (bibir %.3f)' % (W, len(pil), tgt, BW, BL, a.z, zf), flush=True)
    bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_extras=True, export_image_format='WEBP', export_apply=True)
