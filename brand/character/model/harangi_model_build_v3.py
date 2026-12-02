# 하랑이 3D 모형 v3 만들기 (Blender Python). Blender 텍스트 편집기에서 이 파일을 열고 실행한다.
# 같은 폴더의 harangi_model_helpers_v3.py를 먼저 읽는다. 장면 이름: harangi_v3
import os, bpy
HERE = os.path.dirname(bpy.path.abspath(bpy.context.space_data.text.filepath)) if bpy.context.space_data and getattr(bpy.context.space_data, 'text', None) else os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, 'harangi_model_helpers_v3.py'), encoding='utf-8').read())
# 하랑이 v3: 정면 그림(hr_idle.png, 키 470px = 1.0)을 따라 손으로 만든 모형
# Blender 좌표: x = 하랑이의 왼쪽(그림 오른쪽), -y = 앞, z = 위. 이름이 fx_ 로 시작하는 부품은 테두리를 붙이지 않는다.
import math
kill_all()
import bpy as _b
if 'v3_sun' in _b.data.objects and 'v3_sun' not in sc.collection.objects: sc.collection.objects.link(_b.data.objects['v3_sun'])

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
    belly = (F > 0.3) & ((X / 0.085) ** 2 + ((Z + 0.085) / 0.105) ** 2 < 1)
    return paint('#e83a2e', (belly, '#fbe3cc'))
tex_ellipsoid('body', (0.19, 0.16, 0.19), body_col, upper, (0, 0, BODY_Z), deform=body_def, seg=96, ring=48)
# 조끼: 몸보다 조금 큰 껍데기. 앞이 트이고(아래로 갈수록 넓게) 허리 위까지
def vest_keep(lon, zn):
    if zn < -0.45 or zn > 0.86: return False
    return abs(lon) > 0.52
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

# ── 팔: 몸 옆에 짧게, 끝은 크림색 손
for k, s in enumerate((-1, 1)):
    ar = empty(f'arm_{k}', upper, (s * 0.198, -0.015, 0.4))
    ellipsoid(f'arm_{k}_m', (0.046, 0.046, 0.085), 'red', ar, (0, 0, -0.075))
    ellipsoid(f'paw_{k}', (0.046, 0.046, 0.042), 'cream', ar, (0, -0.006, -0.16))

# ── 꼬리: 몸보다 크게 말려 올라가고, 바깥 줄과 끝이 크림색
tail = empty('tail', upper, (0.06, 0.1, 0.14))
curve_mesh('tail_m', [Vector(p) for p in [(0, 0.02, 0), (0.08, 0.12, 0.06), (0.17, 0.2, 0.2), (0.2, 0.2, 0.37), (0.15, 0.15, 0.51), (0.06, 0.1, 0.53)]],
           [0.06, 0.12, 0.165, 0.165, 0.13, 0.07], ['red'], tail)
ellipsoid('tail_tip', (0.1, 0.095, 0.085), 'cream', tail, (0.075, 0.105, 0.545))
patch = ellipsoid('tail_patch', (0.05, 0.11, 0.075), 'cream', tail, (0.315, 0.2, 0.27))
patch.rotation_euler = (0.3, 0, 0.15)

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
    return paint('#e83a2e', (cream, '#fbe3cc'), (deep, '#d6332a'))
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
    inner = ellipsoid(f'fx_ear_in_{k}', (0.06, 0.018, 0.064), 'cream', ear, (0, -0.032, -0.006))
# 사과 꼭지: 뾰족한 털 뭉치 + 꼭지 + 잎
def tuft_def(p):
    if p.z > 0: t = p.z / 0.1; p.x *= 1 - 0.85 * t; p.y *= 1 - 0.85 * t
    return p
tuft = ellipsoid('tuft', (0.075, 0.06, 0.1), 'deep', head, (-0.01, -0.005, 0.235), deform=tuft_def)
tuft.rotation_euler = (0, -0.12, 0)
stem = ellipsoid('stem', (0.012, 0.012, 0.03), 'stem', head, (0.01, 0, 0.33))
leaf = ellipsoid('leaf', (0.07, 0.016, 0.034), 'leaf', head, (0.075, -0.01, 0.305))
leaf.rotation_euler = (0.2, 0.45, 0.25)

# 눈: 진한 테두리 + 파란 눈동자 + 흰 반짝임 (얼굴 곡면을 따라 돌림)
for k, s in enumerate((-1, 1)):
    e = place(empty(f'eye_{k}', head), s * 0.127, -0.06, 0.0)
    ellipsoid(f'fx_eye_ink_{k}', (0.044, 0.012, 0.052), 'ink', e)
    ellipsoid(f'fx_eye_blue_{k}', (0.034, 0.01, 0.036), 'blue', e, (0, -0.007, -0.011))
    ellipsoid(f'fx_eye_hi_{k}', (0.017, 0.006, 0.017), 'white', e, (0.013, -0.013, 0.018))
    ellipsoid(f'fx_eye_hi2_{k}', (0.007, 0.004, 0.007), 'white', e, (-0.015, -0.012, -0.024))
    brow = place(ellipsoid(f'fx_brow_{k}', (0.026, 0.006, 0.0065), 'ink', head), s * 0.13, 0.035, 0.002)
    brow.rotation_euler.y = s * 0.35
# 코와 ":3" 입
place(ellipsoid('fx_nose', (0.019, 0.011, 0.013), 'nose', head), 0, -0.105, 0.003)
for k, s in enumerate((-1, 1)):
    arc(f'fx_mouth_{k}', s * 0.019, -0.137, 0.019, math.pi * 1.05, math.pi * 1.95, 0.0045, 'mouth', head, lambda x, z: ysurf(x, z, 0.003))
print('built', len(sc.collection.all_objects))

# 내보낼 때 쓰는 이름: 맨 위 harangi_v3_root, 부품은 h3_ 로 시작 (three.js 데모가 이 이름으로 찾는다)
import re
root.name = 'harangi_v3_root'
for o in root.children_recursive:
    o.name = 'h3_' + re.sub(r'^h3_', '', re.sub(r'\.\d+$', '', o.name))

# 보송한 인형 털 느낌 (영상 brand/images/characters/motion/harangi_motion.mp4 참고): 시닝 + 잔털 범프
for m in bpy.data.materials:
    if m.name not in ('hr3_red', 'hr3_deep', 'hr3_cream', 'hr3_vest', 'hr3_body', 'hr3_head_m'): continue
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = 0.95
    b.inputs['Sheen Weight'].default_value = 0.9
    b.inputs['Sheen Roughness'].default_value = 0.45
    b.inputs['Sheen Tint'].default_value = (1.0, 0.85, 0.8, 1)
    if not any(n.type == 'BUMP' for n in nt.nodes):
        nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 900; nz.inputs['Detail'].default_value = 2
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.25; bp.inputs['Distance'].default_value = 0.002
        nt.links.new(nz.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
