import bpy, bmesh, math
from mathutils import Vector

SCN = 'harangi_v6'
sc = bpy.data.scenes.get(SCN) or bpy.data.scenes.new(SCN)
VL = sc.view_layers[0]

COL = {
    'red': '#d42a2a', 'deep': '#b51f22', 'cream': '#f4d8bd', 'vest': '#f6e3cc', 'ink': '#2a120a', 'ear_in': '#f2c4ac',
    'blue': '#2f63c4', 'white': '#ffffff', 'strap': '#b52e26', 'nose': '#5a2416', 'leaf': '#5fae3e',
    'stem': '#7a3a1a', 'orange': '#f2a23a', 'mouth': '#3a160c',
}

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1]

def mat(n):
    name = 'hr6_' + n
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name); m.use_nodes = True
        b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
        b.inputs['Base Color'].default_value = srgb(COL[n]); b.inputs['Roughness'].default_value = 0.8
        m.diffuse_color = srgb(COL[n])
    return m

def put(obj, parent=None, loc=(0, 0, 0)):
    sc.collection.objects.link(obj)
    if parent: obj.parent = parent
    obj.location = loc
    return obj

def empty(name, parent=None, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None); e.empty_display_size = 0.05
    return put(e, parent, loc)

def bm_obj(name, bm, mats, parent=None, loc=(0, 0, 0), smooth=True):
    for f in bm.faces: f.smooth = smooth
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(mat(m))
    return put(bpy.data.objects.new(name, me), parent, loc)

def ellipsoid(name, r, m, parent=None, loc=(0, 0, 0), seg=48, ring=28, deform=None, mats=None, assign=None):
    """r=(rx,ry,rz). deform(v: Vector)->Vector on unit-scaled coords; assign(face_center, normal)->material index."""
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=1)
    for v in bm.verts:
        p = Vector((v.co.x * r[0], v.co.y * r[1], v.co.z * r[2]))
        if deform: p = deform(p)
        v.co = p
    bm.normal_update()
    if assign:
        for f in bm.faces: f.material_index = assign(f.calc_center_median(), f.normal)
    return bm_obj(name, bm, mats or [m], parent, loc)

def kill_all():
    for o in list(sc.collection.all_objects):
        if o.name.startswith(('v3_', 'v4_', 'v5_', 'v6_')): continue
        bpy.data.objects.remove(o, do_unlink=True)

import numpy as np

def hex3(h):
    return np.array(srgb(h)[:3])  # linear

def tex_ellipsoid(name, r, color_fn, parent=None, loc=(0, 0, 0), deform=None, seg=96, ring=48, W=1024, H=512):
    """색은 텍스처로: u = 경도(앞이 0.5), v = 높이(z). color_fn(X, Y, Z, front) -> (H, W, 3) sRGB 0..1 배열.
    X, Y, Z는 변형 전 타원체 위의 위치, front는 앞쪽 정도(-1 뒤 ~ 1 앞)."""
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=1)
    uvl = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        us = []
        for l in f.loops:
            d = l.vert.co
            lon = math.atan2(d.x, -d.y)
            us.append(lon / (2 * math.pi) + 0.5)
        if max(us) - min(us) > 0.5:
            us = [u + 1 if u < 0.5 else u for u in us]
        for l, u in zip(f.loops, us):
            l[uvl].uv = (u, l.vert.co.z * 0.5 + 0.5)
    for v in bm.verts:
        p = Vector((v.co.x * r[0], v.co.y * r[1], v.co.z * r[2]))
        if deform: p = deform(p)
        v.co = p
    for f in bm.faces: f.smooth = True
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    # 텍스처
    uu = (np.arange(W) + 0.5) / W; vv = (np.arange(H) + 0.5) / H
    U, V = np.meshgrid(uu, vv)
    lon = (U - 0.5) * 2 * np.pi; zn = V * 2 - 1; rr = np.sqrt(np.clip(1 - zn ** 2, 0, 1))
    X = np.sin(lon) * rr * r[0]; Y = -np.cos(lon) * rr * r[1]; Z = zn * r[2]
    rgb = color_fn(X, Y, Z, np.cos(lon) * rr)
    img = bpy.data.images.get(name + '_tex') or bpy.data.images.new(name + '_tex', W, H)
    if img.size[0] != W: img.scale(W, H)
    px = np.ones((H, W, 4), np.float32); px[..., :3] = rgb
    img.pixels.foreach_set(px.ravel())
    img.pack()
    m = bpy.data.materials.get('hr6_' + name) or bpy.data.materials.new('hr6_' + name)
    m.use_nodes = True; nt = m.node_tree
    b = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = 0.8
    t = next((x for x in nt.nodes if x.type == 'TEX_IMAGE'), None) or nt.nodes.new('ShaderNodeTexImage')
    t.image = img; t.interpolation = 'Linear'
    t.extension = 'REPEAT'
    nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    me.materials.append(m)
    return put(bpy.data.objects.new(name, me), parent, loc)

def paint(base, *layers):
    """base: hex. layers: (mask, hex). sRGB 0..1 값을 돌려준다 (이미지는 sRGB로 저장)."""
    def s(h):
        h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    out = None
    for mask, h in layers:
        if out is None: out = np.broadcast_to(s(base), mask.shape + (3,)).copy()
        out[mask] = s(h)
    return out

def shell(name, r, m, keep, parent=None, loc=(0, 0, 0), deform=None, seg=96, ring=48):
    """타원체에서 keep(lon, z_norm)이 참인 면만 남긴 껍데기 (조끼)."""
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=1)
    dead = []
    for f in bm.faces:
        c = f.calc_center_median()
        if not keep(math.atan2(c.x, -c.y), c.z): dead.append(f)
    bmesh.ops.delete(bm, geom=dead, context='FACES')
    for v in bm.verts:
        p = Vector((v.co.x * r[0], v.co.y * r[1], v.co.z * r[2]))
        if deform: p = deform(p)
        v.co = p
    # 두께
    ret = bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.012)
    return bm_obj(name, bm, [m], parent, loc)
