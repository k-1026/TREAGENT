# 하랑이 3D 모형 v5 만들기 (Blender Python). Blender 텍스트 편집기에서 이 파일을 열고 실행한다.
# 같은 폴더의 harangi_model_helpers_v5.py를 먼저 읽는다. 장면 이름: harangi_v5
# v5: v4 부품을 만든 뒤, 빨간 털 부분(머리·몸·다리·꼬리·귀·꼭지)과 메타볼 팔을 한 덩어리로 합치고 털 가닥(Blender용)과 털 카드(웹 glb용)를 심는다
# v4: 3D 시안(brand/images/characters/base/harangi_3d_turnaround.webp)에 맞춰 색·손·꼬리·조끼·배·머리 꼭지·눈·귀 안쪽을 다듬음. 꼬리 크림색 조각 제거
import os, bpy
HERE = os.path.dirname(bpy.path.abspath(bpy.context.space_data.text.filepath)) if bpy.context.space_data and getattr(bpy.context.space_data, 'text', None) else os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, 'harangi_model_helpers_v5.py'), encoding='utf-8').read())
# 하랑이 v3: 정면 그림(hr_idle.png, 키 470px = 1.0)을 따라 손으로 만든 모형
# Blender 좌표: x = 하랑이의 왼쪽(그림 오른쪽), -y = 앞, z = 위. 이름이 fx_ 로 시작하는 부품은 테두리를 붙이지 않는다.
import math
kill_all()
import bpy as _b
for _n in ('v3_sun', 'v3_cam'):
    if _n in _b.data.objects and _n not in sc.collection.objects: sc.collection.objects.link(_b.data.objects[_n])
if 'v3_cam' in _b.data.objects: sc.camera = _b.data.objects['v3_cam']
sc.view_settings.view_transform = 'Standard'  # AgX는 빨강을 분홍빛으로 바래게 해서 Standard로 본다

def curve_mesh(name, pts, radii, m_list, parent, loc=(0, 0, 0), base_r=1.0, caps=True, assign=None):
    cu = bpy.data.curves.new(name + '_c', 'CURVE'); cu.dimensions = '3D'
    cu.bevel_depth = base_r; cu.bevel_resolution = 10; cu.use_fill_caps = caps; cu.resolution_u = 28
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for bp, p, r in zip(sp.bezier_points, pts, radii):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'; bp.radius = r / base_r
    tmp = bpy.data.objects.new(name + '_tmp', cu); sc.collection.objects.link(tmp)
    VL.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(VL.depsgraph))
    bpy.data.objects.remove(tmp); bpy.data.curves.remove(cu)
    bm = bmesh.new(); bm.from_mesh(me); bpy.data.meshes.remove(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.normal_update()
    if assign:
        for f in bm.faces: f.material_index = assign(f.calc_center_median(), f.normal)
    return bm_obj(name, bm, m_list, parent, loc)

def arc(name, cx, cz, r, a0, a1, th, m, parent, ysurf):
    pts = []
    for i in range(7):
        a = a0 + (a1 - a0) * i / 6
        x, z = cx + r * math.cos(a), cz + r * math.sin(a)
        pts.append(Vector((x, ysurf(x, z), z)))
    return curve_mesh(name, pts, [th] * 7, [m], parent, base_r=th)

root = empty('harangi')
upper = empty('upper', root)

# ── 다리: 짧고 통통
for k, s in enumerate((-1, 1)):
    lg = empty(f'leg_{k}', root, (s * 0.085, 0, 0.13))
    ellipsoid(f'leg_{k}_m', (0.062, 0.06, 0.075), 'red', lg, (0, 0, -0.04))
    ellipsoid(f'foot_{k}', (0.066, 0.082, 0.042), 'red', lg, (s * 0.006, -0.028, -0.098))

# ── 몸: 작은 배 모양. 위는 크림색 조끼(앞이 트임), 앞 아래는 크림색 배
BODY_Z = 0.28
def body_def(p):
    if p.z < 0: k = 1 + 0.1 * (-p.z / 0.19); p.x *= k; p.y *= k
    return p
def body_col(X, Y, Z, F):
    belly = (F > 0.3) & ((X / 0.11) ** 2 + ((Z + 0.06) / 0.15) ** 2 < 1)  # 배를 넓고 길게
    return paint('#d42a2a', (belly, '#f4d8bd'))
tex_ellipsoid('body', (0.19, 0.16, 0.19), body_col, upper, (0, 0, BODY_Z), deform=body_def, seg=96, ring=48)
# 조끼: 몸보다 조금 큰 껍데기. 앞이 트이고 가슴까지만 오는 짧은 길이
def vest_keep(lon, zn):
    if zn < -0.05 or zn > 0.86: return False
    return abs(lon) > 0.5
shell('vest', (0.2, 0.17, 0.2), 'vest', vest_keep, upper, (0, 0, BODY_Z), deform=body_def)
# 조끼 깃과 등 뒤 후드
bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=False, segments=40, radius1=0.15, radius2=0.115, depth=0.05)
collar = bm_obj('collar', bm, ['vest'], upper, (0, 0.005, 0.45)); collar.scale = (1, 0.92, 1)
ellipsoid('hood', (0.13, 0.06, 0.085), 'vest', upper, (0, 0.135, 0.46))
# 끈: 오른쪽 어깨 → 왼쪽 허리 주머니
curve_mesh('strap', [Vector((-0.125, -0.085, 0.45)), Vector((-0.07, -0.158, 0.37)), Vector((0.02, -0.178, 0.28)), Vector((0.075, -0.18, 0.215))], [0.012] * 4, ['strap'], upper, base_r=0.012)
# 귤 무늬 주머니 (아래쪽 반원)
def pouch_def(p):
    if p.z > 0: p.z *= 0.12
    return p
pouch = ellipsoid('pouch', (0.062, 0.026, 0.052), 'vest', upper, (0.085, -0.178, 0.2), deform=pouch_def)
for i in range(5):
    a = math.radians(-150 + i * 30)
    w = ellipsoid(f'fx_pouch_seg_{i}', (0.007, 0.004, 0.019), 'orange', pouch, (math.cos(a) * 0.03, -0.024, math.sin(a) * 0.026 - 0.004))
    w.rotation_euler = (0, -(a + math.pi / 2), 0)

# ── 팔: 모양은 아래 '한 덩어리 만들기'에서 메타볼로 만든다. 여기서는 웹 데모가 찾는 빈 노드만 둔다
for k, s in enumerate((-1, 1)):
    empty(f'arm_{k}', upper, (s * 0.198, -0.015, 0.4))

# ── 꼬리: 몸보다 크게 S자로 말려 올라간다 (크림색 조각 없음)
tail = empty('tail', upper, (0.06, 0.1, 0.14))
curve_mesh('tail_m', [Vector(p) for p in [(0, 0.02, 0), (0.09, 0.13, 0.05), (0.19, 0.22, 0.2), (0.21, 0.22, 0.38), (0.14, 0.17, 0.52), (0.03, 0.12, 0.5)]],
           [0.06, 0.13, 0.18, 0.18, 0.14, 0.08], ['red'], tail)

# ── 머리: 몸보다 훨씬 크게. 아래 볼이 살짝 넓다
HR = (0.30, 0.26, 0.245)
head = empty('head', upper, (0, 0, 0.68))
def widen(z):
    return 1 + 0.1 * math.exp(-(((z / HR[2]) + 0.3) / 0.4) ** 2)
def head_def(p):
    p.x *= widen(p.z)
    if p.z < -0.16: p.z = -0.16 + (p.z + 0.16) * 0.6
    return p
def head_col(X, Y, Z, F):
    bound = -0.072 + 0.05 * np.exp(-(X / 0.045) ** 2)
    cream = (Z < bound) & (F > -0.25)
    deep = (F > 0.3) & (Z > 0.05) & (np.abs(X) < (Z - 0.05) * 0.42)
    return paint('#d42a2a', (cream, '#f4d8bd'), (deep, '#b51f22'))
tex_ellipsoid('head_m', HR, head_col, head, deform=head_def, seg=96, ring=56, W=2048, H=1024)
def ysurf(x, z, out=0.004):
    rx = HR[0] * widen(z)
    q = 1 - (x / rx) ** 2 - (z / HR[2]) ** 2
    return -HR[1] * math.sqrt(max(q, 0.0)) - out
def place(o, x, z, out=0.004):
    rx = HR[0] * widen(z)
    y = ysurf(x, z, 0)
    nv = Vector((x / rx ** 2, y / HR[1] ** 2, z / HR[2] ** 2)).normalized()
    o.location = (x + nv.x * out, y + nv.y * out, z + nv.z * out)
    o.rotation_euler = (-math.asin(max(-1, min(1, nv.z))), 0, math.atan2(nv.x, -nv.y))
    return o

# 귀: 둥글고 안쪽은 크림색
for k, s in enumerate((-1, 1)):
    ear = ellipsoid(f'ear_{k}', (0.092, 0.045, 0.096), 'red', head, (s * 0.215, 0.025, 0.175))
    ear.rotation_euler = (0, s * 0.3, 0)
    inner = ellipsoid(f'fx_ear_in_{k}', (0.06, 0.018, 0.064), 'ear_in', ear, (0, -0.032, -0.006))  # 귀 안쪽 살구색
# 사과 꼭지: 둥근 털 뭉치 + 꼭지 + 잎
tuft = ellipsoid('tuft', (0.07, 0.065, 0.06), 'red', head, (0, -0.005, 0.24))
stem = ellipsoid('stem', (0.012, 0.012, 0.03), 'stem', head, (0.01, 0, 0.33))
leaf = ellipsoid('leaf', (0.07, 0.016, 0.034), 'leaf', head, (0.075, -0.01, 0.305))
leaf.rotation_euler = (0.2, 0.45, 0.25)

# 눈: 검은 눈동자 + 아래쪽만 파랑 + 흰 반짝임 (얼굴 곡면을 따라 돌림)
for k, s in enumerate((-1, 1)):
    e = place(empty(f'eye_{k}', head), s * 0.127, -0.06, 0.0)
    ellipsoid(f'fx_eye_ink_{k}', (0.046, 0.012, 0.056), 'ink', e)
    ellipsoid(f'fx_eye_blue_{k}', (0.032, 0.008, 0.022), 'blue', e, (0, -0.008, -0.022))
    ellipsoid(f'fx_eye_hi_{k}', (0.017, 0.006, 0.017), 'white', e, (0.013, -0.013, 0.018))
    ellipsoid(f'fx_eye_hi2_{k}', (0.007, 0.004, 0.007), 'white', e, (-0.015, -0.012, -0.024))
    brow = place(ellipsoid(f'fx_brow_{k}', (0.026, 0.006, 0.0065), 'ink', head), s * 0.13, 0.035, 0.002)
    brow.rotation_euler.y = s * 0.35
# 코와 ":3" 입
place(ellipsoid('fx_nose', (0.019, 0.011, 0.013), 'nose', head), 0, -0.105, 0.003)
for k, s in enumerate((-1, 1)):
    arc(f'fx_mouth_{k}', s * 0.019, -0.137, 0.019, math.pi * 1.05, math.pi * 1.95, 0.0045, 'mouth', head, lambda x, z: ysurf(x, z, 0.003))
print('built', len(sc.collection.all_objects))

# 내보낼 때 쓰는 이름: 맨 위 harangi_v5_root, 부품은 h5_ 로 시작
import re
root.name = 'harangi_v5_root'
for o in root.children_recursive:
    o.name = 'h5_' + re.sub(r'^h[345]_', '', re.sub(r'\.\d+$', '', o.name))

# 보송한 인형 털 느낌 (영상 brand/images/characters/motion/harangi_motion.mp4 참고): 시닝 + 잔털 범프. v4는 시닝을 약하게 해 분홍빛을 줄임
for m in bpy.data.materials:
    if m.name not in ('hr5_red', 'hr5_deep', 'hr5_cream', 'hr5_vest', 'hr5_ear_in', 'hr5_body', 'hr5_head_m', 'hr5_fur'): continue
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = 0.95
    b.inputs['Sheen Weight'].default_value = 0.6
    b.inputs['Sheen Roughness'].default_value = 0.45
    b.inputs['Sheen Tint'].default_value = (1.0, 0.55, 0.5, 1)
    if not any(n.type == 'BUMP' for n in nt.nodes):
        nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 900; nz.inputs['Detail'].default_value = 2
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.25; bp.inputs['Distance'].default_value = 0.002
        nt.links.new(nz.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])


# ══ v5: 한 덩어리 만들기 ══════════════════════════════════════════════
# 1) 빨간 털 부품의 그림 색을 꼭짓점 색(Col)으로 옮겨 하나의 색 원본 메시로 모은다
import numpy as np
VL.update()
FUR = ['h5_' + n for n in ['body', 'head_m', 'leg_0_m', 'leg_1_m', 'foot_0', 'foot_1', 'tail_m', 'ear_0', 'ear_1', 'tuft']]
def _base_col(m):
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); return list(b.inputs['Base Color'].default_value)
def colorize(me, m):
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    tex = next((n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE'), None)
    if tex:
        img = tex.image; W, H = img.size
        px = np.empty(W * H * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(H, W, 4)
        uv = me.uv_layers.active.data; uvs = np.empty(len(uv) * 2, np.float32); uv.foreach_get('uv', uvs); uvs = uvs.reshape(-1, 2)
        xi = np.clip((uvs[:, 0] % 1.0) * W, 0, W - 1).astype(int); yi = np.clip(uvs[:, 1] * H, 0, H - 1).astype(int)
        c = px[yi, xi].copy(); c[:, :3] = np.where(c[:, :3] <= 0.04045, c[:, :3] / 12.92, ((c[:, :3] + 0.055) / 1.055) ** 2.4)
        ca.data.foreach_set('color', c.ravel())
    else:
        ca.data.foreach_set('color', np.tile(_base_col(m), len(ca.data)).astype(np.float32))
def evaluated_mesh(o):
    VL.update(); return bpy.data.meshes.new_from_object(o.evaluated_get(VL.depsgraph))
bm = bmesh.new()
for n in FUR:
    o = bpy.data.objects[n]; me = o.data.copy(); me.transform(o.matrix_world); colorize(me, o.material_slots[0].material)
    bm.from_mesh(me); bpy.data.meshes.remove(me)

# 2) 팔: 메타볼(서로 녹아 붙는 공)로 만들어 어깨와 겨드랑이가 몸에 살처럼 이어지게 한다
mb = bpy.data.metaballs.new('h5_arms'); mb.resolution = 0.008; mb.render_resolution = 0.006; mb.threshold = 0.6
e = mb.elements.new(type='ELLIPSOID'); e.co = (0, 0, 0.3); e.radius = 0.17; e.size_x, e.size_y, e.size_z = 0.95, 0.8, 1.0; e.stiffness = 1.6  # 몸 속 기준
def _bez(p0, p1, p2, t): return (1 - t) ** 2 * p0 + 2 * (1 - t) * t * p1 + t ** 2 * p2
for s in (-1, 1):
    P0 = Vector((s * 0.15, -0.03, 0.40)); P1 = Vector((s * 0.215, -0.07, 0.33)); P2 = Vector((s * 0.165, -0.145, 0.265))
    for i in range(9):
        t = i / 8
        el = mb.elements.new(type='BALL'); el.co = _bez(P0, P1, P2, t); el.stiffness = 1.8
        el.radius = 0.1 * (1 - t) + 0.075 * t - 0.012 * math.sin(math.pi * t)   # 어깨 굵게, 가운데 살짝 잘록
    h = mb.elements.new(type='BALL'); h.co = P2 + Vector((0, -0.012, -0.015)); h.radius = 0.085; h.stiffness = 2.2   # 벙어리장갑 손
    f = mb.elements.new(type='BALL'); f.co = Vector((s * 0.165, -0.05, 0.33)); f.radius = 0.08; f.stiffness = 1.4      # 겨드랑이 살
mo = bpy.data.objects.new('h5_arms_meta', mb); sc.collection.objects.link(mo)
mm = evaluated_mesh(mo); colorize(mm, mat('red')); bm.from_mesh(mm); bpy.data.meshes.remove(mm)
bpy.data.objects.remove(mo); bpy.data.metaballs.remove(mb)
src_me = bpy.data.meshes.new('h5_fur_src'); bm.to_mesh(src_me); bm.free()
src = bpy.data.objects.new('h5_fur_src', src_me); sc.collection.objects.link(src)

# 3) 다시 메시로 만들기(복셀 0.007) → 매끈하게 → 색 옮기기
fur = bpy.data.objects.new('h5_fur', src_me.copy()); sc.collection.objects.link(fur)
for a in list(fur.data.color_attributes): fur.data.color_attributes.remove(a)
md = fur.modifiers.new('remesh', 'REMESH'); md.mode = 'VOXEL'; md.voxel_size = 0.007
me = evaluated_mesh(fur); fur.modifiers.clear(); old = fur.data; fur.data = me; bpy.data.meshes.remove(old)
fur.data.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
md = fur.modifiers.new('smooth', 'SMOOTH'); md.factor = 0.9; md.iterations = 18
md = fur.modifiers.new('color', 'DATA_TRANSFER'); md.object = src; md.use_loop_data = True; md.data_types_loops = {'COLOR_CORNER'}
md.loop_mapping = 'POLYINTERP_NEAREST'; md.layers_vcol_loop_select_src = 'ALL'; md.layers_vcol_loop_select_dst = 'NAME'
me = evaluated_mesh(fur); fur.modifiers.clear(); old = fur.data; fur.data = me; bpy.data.meshes.remove(old)
for p in fur.data.polygons: p.use_smooth = True
fm = mat('red').copy(); fm.name = 'hr5_fur'; nt = fm.node_tree
b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'; nt.links.new(vc.outputs['Color'], b.inputs['Base Color'])
fur.data.materials.clear(); fur.data.materials.append(fm)
bpy.data.objects.remove(src); bpy.data.meshes.remove(src_me)

# 4) 움직임용 빈 노드는 아무것도 품지 않게: 합친 몸이 따로 놀지 않도록 부품을 맨 위 노드 아래로 옮긴다 (눈은 깜빡임용으로 eye_0·1 아래 유지)
fur.parent = root
def reparent(o, p):
    mw = o.matrix_world.copy(); o.parent = p; o.matrix_world = mw
VL.update()
for o in list(root.children_recursive):
    if o.type == 'MESH' and o is not fur and o.name not in FUR and not re.match(r'h5_fx_eye_', o.name): reparent(o, root)
for n in ('h5_eye_0', 'h5_eye_1'): reparent(bpy.data.objects[n], root)
for n in FUR: bpy.data.objects.remove(bpy.data.objects[n])   # 합친 뒤 원래 털 부품은 지운다 (귀 안쪽 등 자식을 먼저 옮긴 다음)

# 5) 털 가닥(Blender 렌더용): 짧고 촘촘하게, 볼·꼬리·머리 위·귀 끝은 길게, 눈·코·입 둘레는 짧게
def surface_samples(o, N, seed):
    me = o.data; me.calc_loop_triangles(); T = len(me.loop_triangles)
    V = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
    tv = np.empty(T * 3, np.int32); me.loop_triangles.foreach_get('vertices', tv); tv = tv.reshape(-1, 3)
    tl = np.empty(T * 3, np.int32); me.loop_triangles.foreach_get('loops', tl); tl = tl.reshape(-1, 3)
    VN = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('normal', VN); VN = VN.reshape(-1, 3)
    C = np.empty(len(me.loops) * 4, np.float32); me.color_attributes['Col'].data.foreach_get('color', C); C = C.reshape(-1, 4)
    a, b, c = V[tv[:, 0]], V[tv[:, 1]], V[tv[:, 2]]
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2
    rng = np.random.default_rng(seed); ti = rng.choice(T, N, p=area / area.sum())
    u = rng.random(N); v = rng.random(N); f = u + v > 1; u[f] = 1 - u[f]; v[f] = 1 - v[f]; w = 1 - u - v
    P = a[ti] * w[:, None] + b[ti] * u[:, None] + c[ti] * v[:, None]
    Nn = VN[tv[ti, 0]] * w[:, None] + VN[tv[ti, 1]] * u[:, None] + VN[tv[ti, 2]] * v[:, None]; Nn /= np.linalg.norm(Nn, axis=1)[:, None]
    col = C[tl[ti, 0]] * w[:, None] + C[tl[ti, 1]] * u[:, None] + C[tl[ti, 2]] * v[:, None]; col[:, 3] = 1
    return rng, P, Nn, col
def fur_length(P, col, rng):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    L = np.full(len(P), 0.009)
    L[col[:, 0] - col[:, 2] < 0.35] = 0.007                                  # 크림색 털은 조금 짧게
    L[y > 0.18] = 0.022                                                      # 꼬리
    L[z > 0.86] = 0.018                                                      # 머리 위
    L[(z > 0.82) & (np.abs(x) > 0.16)] = 0.02                                # 귀 끝
    L[(z > 0.47) & (z < 0.63) & (np.abs(x) > 0.19) & (y < 0.05)] = 0.02      # 볼
    front = y < -0.1
    for cx, cz, rx, rz, Lin in [(0.127, 0.62, 0.065, 0.072, 0.0025), (0.13, 0.715, 0.04, 0.025, 0.003), (None, 0.56, 0.055, 0.045, 0.0025)]:
        d = np.sqrt(((np.abs(x) - cx) / rx) ** 2 + ((z - cz) / rz) ** 2) if cx else np.sqrt((x / rx) ** 2 + ((z - cz) / rz) ** 2)
        k = np.clip((d - 1) / 0.6, 0, 1); m = front & (d < 1.6)
        L = np.where(m, np.minimum(L, Lin + (L - Lin) * k), L)                # 눈·눈썹·코·입 둘레는 짧게, 바깥으로 서서히 길게
    return L * (0.75 + 0.5 * rng.random(len(P)))
def fur_dir(Nn, rng, wob=0.25):
    d = Nn + np.array([0, 0, -0.35]) + rng.normal(0, wob, Nn.shape); return d / np.linalg.norm(d, axis=1)[:, None]
VL.update()
N = 200000; K = 5; tt = np.linspace(0, 1, K)
rng, P, Nn, col = surface_samples(fur, N, 7)
L = fur_length(P, col, rng); d = fur_dir(Nn, rng)
pts = P[:, None, :] + d[:, None, :] * L[:, None, None] * tt[None, :, None] + np.array([0, 0, -1])[None, None, :] * (L[:, None, None] * 0.35 * tt[None, :, None] ** 2) - Nn[:, None, :] * 0.0015
hc = bpy.data.hair_curves.new('h5_hair'); hc.add_curves([K] * N)
hc.attributes['position'].data.foreach_set('vector', pts.reshape(-1).astype(np.float32))
rad = hc.attributes.get('radius') or hc.attributes.new('radius', 'FLOAT', 'POINT')
rad.data.foreach_set('value', np.tile(0.0007 * (1 - tt * 0.85), N).astype(np.float32))
ca = hc.attributes.new('Col', 'FLOAT_COLOR', 'CURVE'); ca.data.foreach_set('color', col.reshape(-1).astype(np.float32))
hm = bpy.data.materials.get('hr5_hair') or bpy.data.materials.new('hr5_hair'); hm.use_nodes = True; nt = hm.node_tree
b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'Col'; nt.links.new(at.outputs['Color'], b.inputs['Base Color'])
b.inputs['Roughness'].default_value = 0.7; b.inputs['Sheen Weight'].default_value = 0.3
hc.materials.append(hm)
hair = bpy.data.objects.new('h5_hair', hc); sc.collection.objects.link(hair); hair.parent = root
sc.render.hair_type = 'STRIP'

# 6) 털 카드(웹 glb용): 털 그림이 그려진 작은 판을 표면에 꽂는다. 판 색은 꼭짓점 색, 털 모양은 알파 그림
W, H = 64, 128
img = bpy.data.images.get('h5_fur_card_tex') or bpy.data.images.new('h5_fur_card_tex', W, H, alpha=True)
r = np.random.default_rng(3); px = np.zeros((H, W, 4), np.float32); px[..., :3] = 1
yy = np.arange(H) / (H - 1)
for _ in range(14):                                                           # 끝이 가늘어지는 털 14가닥
    x0 = r.uniform(4, W - 4); lean = r.uniform(-6, 6); top = r.uniform(0.75, 1.0); wid = r.uniform(1.6, 2.6)
    for j in range(H):
        if yy[j] > top: continue
        k = yy[j] / top; xc = x0 + lean * k ** 2; hw = wid * (1 - k * 0.9)
        xs = np.arange(W); a = np.clip(1 - np.abs(xs - xc) / max(hw, 0.4), 0, 1)
        px[j, :, 3] = np.maximum(px[j, :, 3], a * (1 - 0.3 * k))
        px[j, :, :3] = np.minimum(px[j, :, :3], 0.8 + 0.2 * k)               # 뿌리 쪽을 살짝 어둡게
img.pixels.foreach_set(px.ravel()); img.pack()
CN = 7000
rng, P, Nn, col = surface_samples(fur, CN, 11)
L = fur_length(P, col, rng) * 1.6 + 0.004; d = fur_dir(Nn, rng, 0.2)
side = np.cross(d, rng.normal(0, 1, (CN, 3))); side /= np.linalg.norm(side, axis=1)[:, None]
wd = 0.014
base = P - Nn * 0.002
v = np.stack([base - side * wd / 2, base + side * wd / 2, base + side * wd / 2 + d * L[:, None], base - side * wd / 2 + d * L[:, None]], 1).reshape(-1, 3)
cm = bpy.data.meshes.new('h5_fur_cards')
cm.vertices.add(len(v)); cm.vertices.foreach_set('co', v.astype(np.float32).ravel())
cm.loops.add(CN * 4); cm.loops.foreach_set('vertex_index', np.arange(CN * 4, dtype=np.int32))
cm.polygons.add(CN); cm.polygons.foreach_set('loop_start', np.arange(0, CN * 4, 4, dtype=np.int32))
cm.update(calc_edges=True)
uvl = cm.uv_layers.new(name='UVMap'); uvl.data.foreach_set('uv', np.tile([0, 0, 1, 0, 1, 1, 0, 1], CN).astype(np.float32))
cc = cm.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); cc.data.foreach_set('color', np.repeat(col, 4, 0).astype(np.float32).ravel())
cmat = bpy.data.materials.get('hr5_fur_card') or bpy.data.materials.new('hr5_fur_card'); cmat.use_nodes = True; nt = cmat.node_tree
b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img
vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1
nt.links.new(vc.outputs['Color'], mx.inputs['A']); nt.links.new(tx.outputs['Color'], mx.inputs['B'])
nt.links.new(mx.outputs['Result'], b.inputs['Base Color']); nt.links.new(tx.outputs['Alpha'], b.inputs['Alpha'])
b.inputs['Roughness'].default_value = 0.8
try: cmat.surface_render_method = 'DITHERED'
except Exception: pass
cm.materials.append(cmat)
cards = bpy.data.objects.new('h5_fur_cards', cm); sc.collection.objects.link(cards); cards.parent = root
cards.hide_render = True   # Blender 렌더에서는 털 가닥(h5_hair)을 쓰고, 카드는 웹 glb에만 쓴다
print('v5 done', len(fur.data.vertices), 'cards', CN)
