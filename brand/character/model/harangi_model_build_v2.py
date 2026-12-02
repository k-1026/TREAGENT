# 하랑이 3D 모형 v2 만들기 (Blender 5.x, 장면 이름 'harangi_model')
# 같은 폴더의 harangi_model_helpers_v2.py를 먼저 읽는다. Blender 텍스트 편집기에서 실행할 때는 HERE를 이 폴더 경로로 바꾼다.
import os
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else '.'
exec(open(os.path.join(HERE, 'harangi_model_helpers_v2.py'), encoding='utf-8').read())
import numpy as np

# 장면 비우기 (빛만 남김)
for o in list(sc.collection.all_objects):
    if o.name != 'hr_sun': bpy.data.objects.remove(o, do_unlink=True)

def spherical_uv(obj):
    me = obj.data
    uvl = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        us = []; vs = []
        for li in p.loop_indices:
            n = me.vertices[me.loops[li].vertex_index].co.normalized()
            us.append(0.5 + math.atan2(n.x, -n.y) / (2 * math.pi)); vs.append(0.5 + math.asin(max(-1, min(1, n.z))) / math.pi)
        if max(us) - min(us) > 0.5: us = [u + 1 if u < 0.5 else u for u in us]
        for li, u, v in zip(p.loop_indices, us, vs): uvl.data[li].uv = (u, v)
def paint(obj, name, W, H, rule, cols):
    v = (np.arange(H) + 0.5) / H; u = (np.arange(W) + 0.5) / W
    U, V = np.meshgrid(u, v)
    a = (U - 0.5) * 2 * np.pi; lat = (V - 0.5) * np.pi
    x = np.cos(lat) * np.sin(a); y = -np.cos(lat) * np.cos(a); z = np.sin(lat)
    idx = rule(x, y, z)
    px = np.zeros((H, W, 4), dtype=np.float32); px[..., 3] = 1
    for i, c in enumerate(cols):
        h = c.lstrip('#'); px[idx == i, :3] = [int(h[k:k + 2], 16) / 255 for k in (0, 2, 4)]
    img = bpy.data.images.get(name) or bpy.data.images.new(name, W, H, alpha=False)
    if img.size[0] != W: img.scale(W, H)
    img.pixels.foreach_set(px.ravel()); img.pack()
    m = bpy.data.materials.get('hr_' + name) or bpy.data.materials.new('hr_' + name)
    m.use_nodes = True; nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tex = next((n for n in nt.nodes if n.type == 'TEX_IMAGE'), None) or nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.9
    obj.data.materials.clear(); obj.data.materials.append(m)
    spherical_uv(obj)

RED, CREAM, DRED = '#e0322b', '#f8dcc4', '#c62a22'

root = empty('harangi', None, (0, 0, 0))
upper = empty('upper', root, (0, 0, 0))

# ── 다리: 짧고 통통, 둥근 발
for i, s in enumerate((-1, 1)):
    p = empty(f'leg_{i}', root, (s * 0.17, 0.27, 0.02))
    sphere(f'leg_{i}_mesh', 0.13, M('red'), p, (0, -0.07, 0), (1, 1.15, 1))
    sphere(f'foot_{i}', 0.135, M('red'), p, (0, -0.2, 0.06), (1, 0.5, 1.3))

# ── 몸통: 서양배 모양, 앞에 큰 크림색 배
body = sphere('body', 0.37, M('red'), upper, (0, 0.52, 0), (1.04, 1.1, 0.92), seg=48, ring=28)
bm = bmesh.new(); bm.from_mesh(body.data)
for v in bm.verts:   # 아래쪽을 조금 더 넓게
    t = max(0.0, -v.co.z / 0.37)
    v.co.x *= 1 + 0.1 * t; v.co.y *= 1 + 0.06 * t
bm.to_mesh(body.data); bm.free()
paint(body, 'body_tex', 512, 256,
      lambda x, y, z: (((-y) > 0) & (x ** 2 / 0.3 + (z + 0.12) ** 2 / 0.48 < 1)).astype(int), [RED, CREAM])

# ── 목둘레 진한 빨강, 짧은 크림 조끼(앞이 트임), 등 뒤 후드
torus('collar', 0.27, 0.065, M('strap'), upper, (0, 0.9, -0.01), seg=40, tseg=12, scale=(1, 0.9, 1))
# 조끼: 몸통을 감싸는 껍질에서 앞을 V로 트고, 목 구멍을 낸다
v = sphere('vest', 0.37, M('vest'), upper, (0, 0.52, 0), (1.04 * 1.07, 1.1 * 1.05, 0.92 * 1.09), seg=48, ring=28)
bm = bmesh.new(); bm.from_mesh(v.data)
for vv in bm.verts:
    t = max(0.0, -vv.co.z / 0.37); vv.co.x *= 1 + 0.1 * t; vv.co.y *= 1 + 0.06 * t
def cut(f):
    n = f.calc_center_median().normalized()
    if n.z < 0.12 or n.z > 0.86: return True
    return n.y < 0 and abs(n.x) < 0.2 + 0.32 * (0.9 - n.z)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if cut(f)], context='FACES')
bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.04)
bm.to_mesh(v.data); bm.free()
for p in v.data.polygons: p.use_smooth = True
sphere('hood', 0.25, M('vest'), upper, (0, 0.97, -0.28), (1.25, 0.62, 0.6))
torus('hood_rim', 0.16, 0.045, M('vest'), upper, (0, 1.0, -0.2), seg=28, tseg=10, rot=(0.35, 0, 0), scale=(1.25, 1, 0.8))

# ── 끈(오른 어깨 → 왼쪽 허리)과 납작만두 포쉐트
tube('strap', [(-0.25, 0.92, 0.2), (-0.12, 0.8, 0.34), (0.12, 0.55, 0.36), (0.3, 0.38, 0.3)], 0.022, M('strap'), upper)
pouch = empty('pouch', upper, (0.3, 0.32, 0.33))
sphere('pouch_body', 0.15, M('vest'), pouch, (0, 0, 0), (1.15, 1.0, 0.45), keep_lower=True, rot=(-0.25, 0.25, 0))
cone('pouch_lid', 0.17, 0.17, 0.035, M('vest'), pouch, (0, 0.0, 0), seg=28, scale=(1, 0.6, 0.45), rot=(-0.25, 0.25, 0))
for k in range(-1, 3):
    tube(f'pouch_line{k}', [(k * 0.045 - 0.02, -0.06, 0.07), (k * 0.045 - 0.02, -0.1, 0.06)], 0.007, M('brown'), pouch)

# ── 팔: 짧게, 살짝 벌림 (arm_0 = 오른팔, 부채를 든다)
for i, s in enumerate((-1, 1)):
    p = empty(f'arm_{i}', upper, (s * 0.36, 0.8, 0.02))
    sphere(f'arm_{i}_mesh', 0.085, M('red'), p, (0, -0.13, 0), (1, 1.8, 1))
    sphere(f'hand_{i}', 0.09, M('red'), p, (0, -0.27, 0.01), (1, 0.95, 1))

# ── 머리: 크고 아래가 넓은 능금 모양
head = empty('head', upper, (0, 1.3, 0))
h = sphere('head_mesh', 0.5, M('red'), head, (0, 0, 0), (1.13, 0.96, 1.0), seg=64, ring=36)
bm = bmesh.new(); bm.from_mesh(h.data)
for vv in bm.verts:
    nz = vv.co.z / 0.5
    w = 1 + 0.1 * max(0.0, 0.35 - nz)       # 볼 쪽을 넓게
    vv.co.x *= w; vv.co.y *= 1 + 0.04 * max(0.0, 0.35 - nz)
    if nz < -0.55: vv.co.z *= 0.94           # 아래를 살짝 납작하게
bm.to_mesh(h.data); bm.free()
def head_rule(x, y, z):
    fr = -y; out = np.zeros(x.shape, int)
    out[(fr > -0.08) & (z < -0.1 - 0.28 * (1 - fr))] = 1          # 아래쪽 크림 얼굴
    vfront = (fr > 0.05) & (z > -0.13) & (np.abs(x) < 0.62 * (z + 0.13))   # 이마 V
    vback = (fr < -0.2) & (z > 0.05) & (np.abs(x) < 0.55 * (z - 0.05))     # 뒤통수 V
    out[vfront | vback] = 2
    return out
paint(h, 'head_tex', 1024, 512, head_rule, [RED, CREAM, DRED])
# 머리 위 능금 꼭지
sphere('apple_top', 0.15, M('red'), head, (0, 0.45, 0.0), (1.15, 0.8, 1.05))
tube('stem', [(0, 0.55, 0), (0.02, 0.62, 0), (0.05, 0.67, 0.0)], 0.022, M('stem'), head)
sphere('leaf', 0.12, M('leaf'), head, (0.13, 0.63, 0.03), (1.5, 0.28, 0.7), rot=(0.1, 0.2, -0.35))
# 귀: 크고 둥글게, 안쪽 크림
for i, s in enumerate((-1, 1)):
    sphere(f'ear_{i}', 0.175, M('red'), head, (s * 0.41, 0.38, -0.08), (1, 1.05, 0.5), rot=(0, 0, -s * 0.2))
    sphere(f'ear_in_{i}', 0.115, M('cream'), head, (s * 0.405, 0.37, -0.02), (1, 1.02, 0.3), rot=(0, 0, -s * 0.2))
# 눈: 크고 검은 눈, 아래쪽 파랑, 위쪽 흰 반짝임
for i, s in enumerate((-1, 1)):
    e = empty(f'eye_{i}', head, (s * 0.21, -0.05, 0.445))
    sphere(f'eye_{i}_dark', 0.115, M('eye_dark'), e, (0, 0, 0), (0.88, 1.02, 0.42), rot=(0, s * 0.35, 0))
    sphere(f'eye_{i}_blue', 0.085, M('eye_blue'), e, (0, -0.035, 0.02), (0.92, 0.72, 0.42), rot=(0, s * 0.35, 0))
    sphere(f'eye_{i}_hi', 0.032, M('white'), e, (s * 0.02, 0.04, 0.045), seg=12, ring=8)
    tube(f'brow_{i}', [(s * 0.29, 0.15, 0.39), (s * 0.22, 0.19, 0.43), (s * 0.15, 0.17, 0.455)], 0.011, M('eye_dark'), head)
# 코와 ω 입
sphere('nose', 0.04, M('brown'), head, (0, -0.16, 0.485), (1.25, 0.85, 0.8))
tube('mouth', [(-0.08, -0.215, 0.46), (-0.04, -0.25, 0.468), (0, -0.22, 0.472), (0.04, -0.25, 0.468), (0.08, -0.215, 0.46)], 0.01, M('brown'), head)

# ── 꼬리: 몸보다 크게 S자로 말리고 끝은 크림색
tail = empty('tail', upper, (0.27, 0.3, -0.24))
# 구 여러 개를 하나로 녹여 속이 꽉 찬 꼬리를 만든다
blobs = [((0.0, 0.02, -0.1), 0.2), ((0.1, 0.25, -0.36), 0.36), ((0.15, 0.55, -0.4), 0.38), ((0.14, 0.8, -0.28), 0.27)]
bm = bmesh.new()
for c, r in blobs:
    tmp = bmesh.new(); bmesh.ops.create_uvsphere(tmp, u_segments=32, v_segments=18, radius=r)
    bmesh.ops.translate(tmp, verts=tmp.verts, vec=B(c))
    me_t = bpy.data.meshes.new('t'); tmp.to_mesh(me_t); tmp.free(); bm.from_mesh(me_t); bpy.data.meshes.remove(me_t)
tmpme = bpy.data.meshes.new('tail_raw'); bm.to_mesh(tmpme); bm.free()
raw = link(bpy.data.objects.new('tail_raw', tmpme), None)
rm = raw.modifiers.new('rm', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = 0.018
sm = raw.modifiers.new('sm', 'SMOOTH'); sm.iterations = 40; sm.factor = 0.9
VL.update()
me = bpy.data.meshes.new_from_object(raw.evaluated_get(VL.depsgraph)); bpy.data.objects.remove(raw); bpy.data.meshes.remove(tmpme)
me.name = 'tail_mesh'; me.shade_smooth(); me.materials.append(M('red')); me.materials.append(M('cream'))
t = link(bpy.data.objects.new('tail_mesh', me), tail)
tip = B((0.16, 0.95, -0.5))
for f in t.data.polygons:
    d = f.center - tip
    ang = math.atan2(d.x, d.y)
    if d.length < 0.36 + 0.05 * math.sin(ang * 7): f.material_index = 1
print('built', len(sc.collection.all_objects))
