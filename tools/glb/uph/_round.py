# Helper bentuk bulat untuk furnitur jok prosedural (dimuat lewat importlib oleh tools/glb/uph/<id>.py):
#   round_cushion  bantal bundar (cloth pressure seperti U.cushion, tapi kisi kotak dipetakan ke cakram SEBELUM simulasi)
#   arc_wall       dinding sandaran melengkung (sektor cincin, tepi dibevel) untuk kursi tub/barrel
#   ring_welt      welt/piping lingkaran penuh;  edge_welts  welt di tepi atas/bawah bantal bermahkota
import bpy, bmesh, math, mathutils
V = mathutils.Vector


def round_cushion(U, cx, cy, R, z0, z1, mk, P=5.0, bend=.8, start=.5, face=.03, keep=.35, name='rcushion'):
    T = z1 - z0
    bm = U._grid_box(2 * R, 2 * R, T * start, face)
    for v in bm.verts:   # kotak → cakram (pemetaan eliptis, muka tetap quad)
        u, w = max(-1, min(1, v.co.x / R)), max(-1, min(1, v.co.y / R))
        v.co.x, v.co.y = R * u * math.sqrt(1 - w * w / 2), R * w * math.sqrt(1 - u * u / 2)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    mt = U.M(mk); o.data.materials.append(mt); U.uvbox(o, mt.get('uvs', 1.0))
    ss = o.modifiers.new('ss', 'SUBSURF'); ss.subdivision_type = 'SIMPLE'; ss.levels = 2; ss.render_levels = 2
    c = o.modifiers.new('cloth', 'CLOTH'); s = c.settings
    s.use_pressure = True; s.uniform_pressure_force = P; s.effector_weights.gravity = 0.0; s.bending_stiffness = bend; s.quality = 5
    sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = 150; dg = None
    for f in range(1, 151):
        sc.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); ev = o.evaluated_get(dg)
        zs = [v.co.z for v in ev.data.vertices]
        if max(zs) - min(zs) >= T: break
    me2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
    o = bpy.data.objects.new(name, me2); bpy.context.collection.objects.link(o)
    lo = [min(v.co[k] for v in me2.vertices) for k in range(3)]; hi = [max(v.co[k] for v in me2.vertices) for k in range(3)]
    for v in me2.vertices:
        for k, tgt in enumerate((2 * R, 2 * R, T)): v.co[k] = (v.co[k] - (lo[k] + hi[k]) / 2) * (tgt / max(1e-6, hi[k] - lo[k]))
    if keep < 1:
        dm = o.modifiers.new('dm', 'DECIMATE'); dm.ratio = keep; dm.use_collapse_triangulate = False; U._apply(o, 'dm')
    for p in o.data.polygons: p.use_smooth = True
    o.data.transform(mathutils.Matrix.Translation((cx, cy, (z0 + z1) / 2))); o.data.update(); U.PARTS.append(o)
    return o


def edge_welts(U, o, mk, z0, z1, top=True, bottom=True, r=.0035, frac=.96):
    """Welt di garis tepi atas/bawah bantal bermahkota: tingkat terluar yang lebarnya masih ≥ frac × lebar maksimum."""
    vs = [v.co for v in o.data.vertices]; n = 48; ext = []
    c = V([(min(p[k] for p in vs) + max(p[k] for p in vs)) / 2 for k in range(3)])
    for i in range(n):
        za, zb = z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n
        rs = [math.hypot(p.x - c.x, p.y - c.y) for p in vs if za <= p.z < zb]; ext.append((max(rs) if rs else 0, (za + zb) / 2))
    m = max(e for e, _ in ext); lv = [z for e, z in ext if e >= frac * m]; out = []
    for zz in ([max(lv)] if top else []) + ([min(lv)] if bottom else []):
        for ring in U._slice_rings(o.data, zz): out.append(U.tube(ring, r, mk, closed=True, name='welt'))
    return out


def ring_welt(U, cx, cy, R, z, mk, r=.004, seg=128):
    return U.tube([(cx + R * math.cos(2 * math.pi * i / seg), cy + R * math.sin(2 * math.pi * i / seg), z) for i in range(seg)], r, mk,
                  closed=True, name='welt')


def arc_wall(U, Ro, t, half, z0, z1, mk, seg=72, bevel=.018, cy=0.0, name='wall'):
    """Dinding melengkung: sektor cincin (jari luar Ro, tebal t) berpusat di belakang (+Y), ±half rad dari sumbu +Y, z0..z1.
    Tepi tajam (atas, bawah, ujung) dibevel — muka lengkung tetap halus."""
    bm = bmesh.new(); Ri = Ro - t; rows = []
    for i in range(seg + 1):
        a = -half + 2 * half * i / seg; s, c = math.sin(a), math.cos(a)
        rows.append([bm.verts.new((R * s, cy + R * c, z)) for R, z in ((Ro, z0), (Ro, z1), (Ri, z1), (Ri, z0))])
    for i in range(seg):
        A, B = rows[i], rows[i + 1]
        for k in range(4): bm.faces.new((A[k], B[k], B[(k + 1) % 4], A[(k + 1) % 4]))
    bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = U._obj(me, mk, name, smooth=True, uv=False)
    md = o.modifiers.new('bv', 'BEVEL'); md.width = bevel; md.segments = 4; md.limit_method = 'ANGLE'
    md.angle_limit = math.radians(30); md.use_clamp_overlap = True; U._apply(o, 'bv')
    for p in o.data.polygons: p.use_smooth = True
    U.uvbox(o, o.data.materials[0].get('uvs', 1.0)); return o
