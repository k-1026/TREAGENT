import bpy, bmesh, math
from mathutils import Vector

sc = bpy.data.scenes['harangi_model']
VL = sc.view_layers[0]
O = bpy.data.objects

def B(p): x, y, z = p; return Vector((x, -z, y))           # three(Y-up, +Z 앞) -> blender(Z-up, -Y 앞)
def BS(s): x, y, z = s; return Vector((x, z, y))
M = lambda n: bpy.data.materials['hr_' + n]

def link(obj, parent, pos=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0)):
    sc.collection.objects.link(obj)
    if parent: obj.parent = parent
    obj.location = B(pos); obj.scale = BS(scale)
    rx, ry, rz = rot; obj.rotation_euler = (rx, -rz, ry)
    return obj
def empty(name, parent, pos):
    e = bpy.data.objects.new(name, None); e.empty_display_size = 0.1
    return link(e, parent, pos)
def from_bm(name, bm, mats):
    for f in bm.faces: f.smooth = True
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    return bpy.data.objects.new(name, me)
def sphere(name, r, m, parent, pos, scale=(1, 1, 1), seg=32, ring=18, rot=(0, 0, 0), keep_lower=False):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=r)
    if keep_lower: bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > r * 0.02], context='VERTS')
    o = from_bm(name, bm, m if isinstance(m, list) else [m])
    return link(o, parent, pos, scale, rot)
def cone(name, r1, r2, h, m, parent, pos, seg=24, scale=(1, 1, 1), rot=(0, 0, 0), caps=True):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=caps, segments=seg, radius1=r1, radius2=r2, depth=h)
    o = from_bm(name, bm, m if isinstance(m, list) else [m])
    for p in o.data.polygons: p.use_smooth = abs(p.normal.z) < 0.9
    return link(o, parent, pos, scale, rot)
def tube(name, pts, r, m, parent, radii=None, caps=True):
    cu = bpy.data.curves.new(name + '_c', 'CURVE'); cu.dimensions = '3D'
    cu.bevel_depth = r; cu.bevel_resolution = 5; cu.use_fill_caps = caps; cu.resolution_u = 14
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for i, (bp, p) in enumerate(zip(sp.bezier_points, pts)):
        bp.co = B(p); bp.handle_left_type = bp.handle_right_type = 'AUTO'
        bp.radius = (radii[i] / r) if radii else 1
    tmp = bpy.data.objects.new(name + '_tmp', cu); sc.collection.objects.link(tmp)
    VL.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(VL.depsgraph))
    bpy.data.objects.remove(tmp); bpy.data.curves.remove(cu)
    me.name = name; me.shade_smooth(); me.materials.clear()
    for mm in (m if isinstance(m, list) else [m]): me.materials.append(mm)
    o = bpy.data.objects.new(name, me); return link(o, parent)
def torus(name, R, r, m, parent, pos, seg=32, tseg=10, scale=(1, 1, 1), rot=(0, 0, 0)):
    bm = bmesh.new(); rings = []
    for i in range(seg):
        a = 2 * math.pi * i / seg; ring = []
        for j in range(tseg):
            b = 2 * math.pi * j / tseg
            ring.append(bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))))
        rings.append(ring)
    for i in range(seg):
        for j in range(tseg):
            bm.faces.new((rings[i][j], rings[(i + 1) % seg][j], rings[(i + 1) % seg][(j + 1) % tseg], rings[i][(j + 1) % tseg]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = from_bm(name, bm, [m]); return link(o, parent, pos, scale, rot)
def kill(prefixes):
    for o in list(sc.collection.all_objects):
        if any(o.name.startswith(p) for p in prefixes): bpy.data.objects.remove(o, do_unlink=True)
