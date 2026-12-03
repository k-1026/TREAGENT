"""캐릭터 소개 홍보 영상 v7 렌더러 (storyboard/character_intro_storyboard_v7.md 기준).

0.0~1.7초   오른쪽 가장자리: 머리는 다 보이고 몸 아래는 화면 밖, 쑥 나왔다 쏙
2.0~3.5초   왼쪽 벽 꼬리 (뿌리는 벽 안쪽)
3.5~6.0초   미니 4방향 빙글빙글 (작게)
6.0~6.5초   손 흔들기 (전신)
6.5~9.6초   장부: 떨어짐 → 열쇠 → 펼쳐짐
9.6~11.0초  능금이 굴러와 튐
11.0~14.2초 소품(손수건·열쇠·능금) 위를 얼굴이 덮음: 느리게 시작 → 점점 빨라짐
14.2~14.5초 얼굴이 화면을 넘칠 만큼 커지며 덮음
14.5~15.8초 부채 와이프
15.8~18.3초 얼굴 줄 (계속 흐름)
18.5~25.0초 로고가 다가와 자리 잡음 (확대 → 축소, 끊김 없이)

자막·소리 없음.

  python render_character_ad_v7.py snap 1.0 4.5 ...   # 정지 화면 (qa/ 폴더)
  python render_character_ad_v7.py video              # character_ad_v19.mp4
"""
import math
import pathlib
import random
import subprocess
import sys

from PIL import Image, ImageDraw
import imageio_ffmpeg

ROOT = pathlib.Path(__file__).resolve().parents[2]
SPR = ROOT / "brand/images/characters/sprites"
BASE = ROOT / "brand/images/characters/base"
ITM = ROOT / "brand/images/items"
UI = ROOT / "brand/images/characters/ui"
LOGO = ROOT / "dev/app/assets/title_logo.webp"
HERE = pathlib.Path(__file__).resolve().parent

W, H, FPS, DUR = 1080, 1920, 30, 24.3   # 빙글빙글 컷을 줄여 전체 길이를 줄임 (타임라인 보정은 render 참고)
GROUND = 1550

# 키치 팔레트 (장면마다 바꿔 씀)
CREAM = (250, 236, 214)
PINK = (255, 205, 214)
PINK_DOT = (255, 214, 222)
MINT = (200, 240, 224)
LILAC = (226, 214, 250)
BUTTER = (255, 240, 178)
SKY = (196, 228, 250)
RED = (226, 64, 52)
PAPER = (255, 222, 196)
INK = (91, 42, 34)

FACE = UI / "harangi_face.webp"
FAN = ITM / "fan_sprite_v1.png"   # 부채 소품 (전신 그림 아님)
IDLE = SPR / "harangi_pixel_idle_transparent.png"
WAVE = SPR / "harangi_pixel_wave_transparent.png"
TAIL_SHEET = SPR / "harangi_tail_sprite_v1.webp"
VIEW_FILES = {
    "front": BASE / "harangi_view_front_v1.png",
    "right": BASE / "harangi_view_right_v1.png",
    "back": BASE / "harangi_view_back_v1.png",
    "left": BASE / "harangi_view_left_v1.png",
}
LEDGER_CLOSED = ITM / "ledger_closed_sprite_v1.png"
LEDGER_OPEN = ITM / "ledger_sprite_v1.webp"
KEY = ITM / "key_sprite_v1.png"
NUNGGEUM = ITM / "nunggeum_sprite_v1.png"
HANDKERCHIEF = ITM / "handkerchief_sprite_v1.png"


# ---------- 자산 ----------

def _open(path, idx=0):
    im = Image.open(path)
    if getattr(im, "n_frames", 1) > 1:
        im.seek(idx % im.n_frames)
    return im.convert("RGBA")


def _union_box(imgs):
    boxes = [im.getchannel("A").getbbox() for im in imgs]
    return (min(b[0] for b in boxes), min(b[1] for b in boxes),
            max(b[2] for b in boxes), max(b[3] for b in boxes))


def _tail_frames():
    sheet = _open(TAIL_SHEET)
    cells = [sheet.crop((i * 667, 0, i * 667 + 667, 667)) for i in range(3)]
    box = _union_box(cells)
    return [c.crop(box) for c in cells]


def _view_frames():
    raw = {k: _open(p) for k, p in VIEW_FILES.items()}
    box = _union_box(list(raw.values()))
    return {k: v.crop(box) for k, v in raw.items()}


def _single(path):
    im = _open(path)
    return im.crop(im.getchannel("A").getbbox())


ASSET = {
    "face": _single(FACE),
    "idle": _single(IDLE),
    "wave": _single(WAVE),
    "ledger_closed": _single(LEDGER_CLOSED),
    "ledger_open": _single(LEDGER_OPEN),
    "key": _single(KEY),
    "fan": _single(FAN),
    "nunggeum": _single(NUNGGEUM),
    "handkerchief": _single(HANDKERCHIEF),
    "logo": _single(LOGO),
}
def _pose_single(path):
    # v33: 반투명 가장자리 픽셀을 무시하고(알파 128 기준) 몸 영역만 잘라 중심·높이를 맞춤
    im = _open(path)
    a = im.getchannel("A").point(lambda v: 255 if v > 128 else 0)
    im = im.crop(a.getbbox())
    # v35: 발끝 중심을 기준으로 맞춤 (팔 위치에 따라 bbox 중심이 흔들리는 문제 해결)
    m = im.getchannel("A").point(lambda v: 255 if v > 128 else 0)
    feet = m.crop((0, int(im.height * 0.94), im.width, im.height)).getbbox()
    feet_cx = (feet[0] + feet[2]) / 2
    w2 = int(math.ceil(max(feet_cx, im.width - feet_cx))) * 2
    canvas = Image.new("RGBA", (w2, im.height), (0, 0, 0, 0))
    canvas.paste(im, (int(round(w2 / 2 - feet_cx)), 0))
    return canvas


ASSET.update({
    "pose_idle": _pose_single(IDLE),
    "pose_wave": _pose_single(WAVE),
    "pose_look": _pose_single(SPR / "harangi_pose_look_v2.webp"),  # v37: 업데이트된 책 포즈
    "pose_pray": _pose_single(SPR / "harangi_pose_pray_v1.webp"),
    "pose_think": _pose_single(SPR / "harangi_pose_think_v2.webp"),
})
POSE_SEQ = ["pose_idle", "pose_look", "pose_wave", "pose_think", "pose_pray"]  # v38: 1-4-3-5-2 순서  # v32: 포즈를 하나씩 천천히
POSE_SLOT = 0.48
TAIL = _tail_frames()
VIEWS = _view_frames()


def _center_views(views):
    # v31: 방향마다 그림의 가로 중심이 달라 돌 때 흔들려 보였음 -> 모든 방향의 몸통 중심을 같은 세로선에 맞춤
    half = 0
    for im in views.values():
        b = im.getchannel("A").getbbox()
        cx = (b[0] + b[2]) / 2
        half = max(half, cx, im.width - cx)
    W2 = int(math.ceil(half)) * 2
    out = {}
    for k, im in views.items():
        b = im.getchannel("A").getbbox()
        cx = (b[0] + b[2]) / 2
        canvas = Image.new("RGBA", (W2, im.height), (0, 0, 0, 0))
        canvas.paste(im, (int(round(W2 / 2 - cx)), 0))
        out[k] = canvas
    return out


VIEWS = _center_views(VIEWS)

_scaled = {}


def scaled(name, h=None, w=None, rot=0, src=None):
    base = src if src is not None else ASSET[name]
    if h is not None:
        h = max(2, int(round(h)))
        w = max(2, int(round(base.width * h / base.height)))
    else:
        w = max(2, int(round(w)))
        h = max(2, int(round(base.height * w / base.width)))
    key = (name, w, h, int(round(rot * 2)))
    if key not in _scaled:
        resample = Image.LANCZOS if (name in ("logo", "face") or name.startswith("pose_")) else Image.NEAREST
        img = base.resize((w, h), resample)
        if rot:
            img = img.rotate(rot, resample=Image.NEAREST, expand=True)
        _scaled[key] = img
        if len(_scaled) > 600:
            _scaled.clear()
    return _scaled[key]


def faded(img, alpha):
    r, g, b, a = img.split()
    a = a.point(lambda v: int(v * alpha))
    return Image.merge("RGBA", (r, g, b, a))


# ---------- 기본 함수 ----------

def put(canvas, img, x, y):
    x, y = int(round(x)), int(round(y))
    w, h = img.size
    sx0, sy0 = max(0, -x), max(0, -y)
    sx1, sy1 = min(w, W - x), min(h, H - y)
    if sx1 <= sx0 or sy1 <= sy0:
        return
    part = img if (sx0, sy0, sx1, sy1) == (0, 0, w, h) else img.crop((sx0, sy0, sx1, sy1))
    canvas.alpha_composite(part, (max(0, x), max(0, y)))


def at_center(canvas, img, cx, cy):
    put(canvas, img, cx - img.width / 2, cy - img.height / 2)


def at_feet(canvas, img, cx, bottom):
    put(canvas, img, cx - img.width / 2, bottom - img.height)


def clamp(p):
    return min(max(p, 0.0), 1.0)


def smooth(p):
    p = clamp(p)
    return p * p * (3 - 2 * p)


def ease_back(p):
    p = clamp(p)
    c1 = 1.70158
    c3 = c1 + 1
    return 1 + c3 * (p - 1) ** 3 + c1 * (p - 1) ** 2


def lerp(a, b, p):
    return a + (b - a) * p


def ring(c, t, t0, cx, cy, color, dur=0.6, rmax=700, width=16):
    """키치한 원형 강조: 중심에서 퍼지며 사라지는 동심원."""
    if not (t0 <= t < t0 + dur):
        return
    p = (t - t0) / dur
    r = rmax * smooth(p)
    a = int(255 * (1 - p))
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(layer).ellipse([cx - r, cy - r, cx + r, cy + r],
                                  outline=tuple(color) + (a,), width=width)
    c.alpha_composite(layer)


def star(draw, cx, cy, r, color, alpha):
    """4각 별 반짝임 (✦)."""
    pts = []
    for k in range(8):
        ang = k * math.pi / 4
        rr = r if k % 2 == 0 else r * 0.22
        pts.append((cx + math.cos(ang) * rr, cy + math.sin(ang) * rr))
    draw.polygon(pts, fill=tuple(color) + (alpha,))


def sparkles(c, t, t0, cx, cy, n=10, color=RED, life=0.6, spread=420):
    if not (t0 <= t < t0 + life):
        return
    rnd = random.Random(int(t0 * 1000) + int(cx) + int(cy))
    p = (t - t0) / life
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for _ in range(n):
        ang = rnd.uniform(0, 2 * math.pi)
        dist = rnd.uniform(100, spread) * smooth(p)
        r = rnd.choice([16, 22, 28])
        star(d, cx + math.cos(ang) * dist, cy + math.sin(ang) * dist, r, color, int(255 * (1 - p)))
    c.alpha_composite(layer)


def dots(c, color, alpha=70, step=72, r=6):
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for y in range(0, H, step):
        off = (step // 2) if (y // step) % 2 else 0
        for x in range(off, W, step):
            d.ellipse([x - r, y - r, x + r, y + r], fill=tuple(color) + (alpha,))
    c.alpha_composite(layer)


SHAKES = [(0.0, 8), (6.5, 6), (6.95, 14), (9.6, 8), (11.3, 8), (14.2, 14), (23.0, 4)]


def shake_offset(t):
    dx = dy = 0.0
    for t0, amp in SHAKES:
        if t0 <= t < t0 + 0.45:
            a = amp * math.exp(-(t - t0) / 0.12)
            dx += a * math.sin(t * 97.0 + t0)
            dy += a * math.cos(t * 71.0 + t0)
    return int(dx), int(dy)


# ---------- 1. 오른쪽 가장자리: 머리는 보이고 몸 아래는 화면 밖 (0~1.7초) ----------

PEEK_H = 920
PEEK_VIS = 0.62      # 위쪽 62%(머리·턱까지)만 화면 안, 아래는 화면 밖
PEEK_T_IN, PEEK_T_OUT = 0.22, 1.45


def draw_peek(c, t):
    if t >= PEEK_T_OUT + 0.3:
        return
    img = scaled("idle", h=PEEK_H)
    iw, ih = img.size
    cx_vis = W - 0.30 * iw                       # 오른쪽 가장자리에 걸침
    feet_vis = H + (1 - PEEK_VIS) * ih           # 발 쪽은 화면 아래 밖
    cy_vis = feet_vis - ih / 2
    hidden_x = W + iw * 0.7
    if t < PEEK_T_IN:
        s = ease_back(t / PEEK_T_IN)
    elif t < PEEK_T_OUT:
        s = 1.0
    else:
        s = 1 - min((t - PEEK_T_OUT) / 0.3, 1.0) ** 2
    x = lerp(hidden_x, cx_vis, clamp(s))
    wig = 3 * math.sin(t * 9) if PEEK_T_IN <= t < PEEK_T_OUT else 0
    frame = img.transpose(Image.FLIP_LEFT_RIGHT).rotate(-8 + wig, resample=Image.NEAREST, expand=True)
    at_center(c, frame, x, cy_vis)
    ring(c, t, 0.0, cx_vis, cy_vis, PINK, dur=0.5, rmax=520)


# ---------- 2. 왼쪽 벽 꼬리 (2.0~3.5초) ----------

TAIL_H = 900
TAIL_T0, TAIL_T1 = 2.0, 3.5
PIVOT_Y = 1190
PIVOT_X = -424
_TAIL_BASE = {}


def _tail_base(fr):
    if fr not in _TAIL_BASE:
        img = TAIL[fr]
        a = img.getchannel("A")
        y = a.getbbox()[3] - 1
        x0, _, x1, _ = a.crop((0, y, img.width, y + 1)).getbbox()
        _TAIL_BASE[fr] = ((x0 + x1) / 2, y)
    return _TAIL_BASE[fr]


def draw_tail(c, t):
    if t < TAIL_T0 or t >= TAIL_T1:
        return
    fr = [0, 1, 2, 1][int((t - TAIL_T0) * 4) % 4]
    img = scaled(f"tail{fr}", h=TAIL_H, src=TAIL[fr])
    tw, th = img.size
    k = TAIL_H / TAIL[fr].height
    bx, by = _tail_base(fr)
    bx, by = bx * k, by * k
    pad = Image.new("RGBA", (2 * tw, 2 * th), (0, 0, 0, 0))
    pad.paste(img, (int(round(tw - bx)), int(round(th - by))))
    ang = -45 + 8 * math.sin(2 * math.pi * (t - TAIL_T0) / 0.9)
    pad = pad.rotate(ang, resample=Image.NEAREST, center=(tw, th))
    away = 0.0
    if t < TAIL_T0 + 0.4:
        away = 1 - smooth((t - TAIL_T0) / 0.4)
    elif t > TAIL_T1 - 0.4:
        away = smooth((t - (TAIL_T1 - 0.4)) / 0.4)
    shift = 380 * away
    put(c, pad, PIVOT_X - 0.7071 * shift - tw, PIVOT_Y + 0.7071 * shift - th)


# ---------- 3. 미니 4방향 빙글빙글 (3.5~6.0초, 작게) ----------

SPIN_ORDER = ["front", "right", "back", "left"]
SPIN_H = 680


def draw_spin(c, t):
    if t < 3.5 or t >= 5.3:
        return
    u = t - 3.5
    name = SPIN_ORDER[int(u / 0.10) % 4]
    bob = 6 * math.sin(u * 2 * math.pi * 2.5)
    img = scaled(f"view_{name}", h=SPIN_H, src=VIEWS[name])
    at_feet(c, img, W / 2, GROUND + bob)


def draw_wave(c, t):
    if t < 5.3 or t >= 5.8:
        return
    s = ease_back((t - 5.3) / 0.5)
    if s < 0.02:
        return
    at_feet(c, scaled("wave", h=960 * s), W / 2, GROUND)


# ---------- 4. 장부 (6.5~9.6초) ----------

NAVY = (24, 28, 56)      # v39: 장부 장면 시작 배경 (어두운 네이비)
PURPLE = (196, 166, 240)  # v40: 열쇠가 꽂힌 뒤 배경 (보라, 연하게: 150,100,220 -> 196,166,240)
KEY_T = 7.9               # v39: 열쇠가 꽂히는 시점 (장면 로컬 시간)
LEDGER_T0, OPEN_T, LEDGER_HIDE = 6.5, 8.2, 9.6


def draw_ledger(c, t):
    if t < LEDGER_T0 or t >= LEDGER_HIDE:
        return
    u = t - LEDGER_T0
    cx, cy = W / 2, H / 2
    h = 620
    # v25: 착지 쿵 링 (중력 낙하 후)
    ring(c, t, LEDGER_T0 + 0.5, cx, cy + 260, (255, 255, 255), dur=0.7, rmax=380, width=12)
    if t < OPEN_T:
        # v25: 더 높은 곳에서 가속 낙하 + 착지 후 작은 튕김
        y = lerp(-950, cy, clamp(u / 0.5) ** 2.3)
        if u > 0.5:
            y -= 70 * math.sin(math.pi * clamp((u - 0.5) / 0.3))
        at_center(c, scaled("ledger_closed", h=h), cx, y)
        if t >= 7.4:
            k = clamp((t - 7.4) / 0.5)
            size = 520 * (1 - smooth((t - 7.9) / 0.3))
            if size > 12:
                at_center(c, faded(scaled("key", h=size, rot=-90 * smooth(k)), smooth(clamp((t - 7.4) / 0.3))), cx, cy - 40)  # v52: 열쇠 페이드인
    else:
        s = ease_back((t - OPEN_T) / 0.35)
        breathe = 1 + 0.025 * math.sin((t - OPEN_T) * 2 * math.pi * 1.6) * smooth(clamp((t - OPEN_T) / 0.5))
        at_center(c, scaled("ledger_open", h=h * max(s, 0.05) * breathe), cx, cy)
        ring(c, t, OPEN_T, cx, cy, BUTTER, dur=0.7, rmax=800)
        # v25: 중앙에서 작은 원이 한 번 더 퍼지고 반짝임
        ring(c, t, OPEN_T + 0.15, cx, cy, HOT_PINK, dur=0.9, rmax=340, width=10)


# ---------- 5. 능금이 굴러와 튐 (9.6~11.0초) ----------

def draw_nunggeum(c, t):
    if t < LEDGER_HIDE or t >= 11.0:
        return
    p = clamp((t - LEDGER_HIDE) / 1.3)
    x = lerp(-0.25 * W, W / 2, 1 - (1 - p) ** 2)
    bounce = abs(math.sin(p * math.pi * 2)) * 260 * (1 - p * 0.6)
    y = 1450 - bounce
    rot = -720 * p
    if p >= 1:
        y, rot = 1450, -720
    at_center(c, scaled("nunggeum", h=459, rot=rot), x, y)  # v29: 75% 추가 (612 -> 459)


# ---------- 6. 소품 (11.0~11.3초): 전신 스프라이트 없이 물건만 ----------

PROPS = [
    ("handkerchief", 360, -8, 250, 1480, 11.0),
    ("key", 380, 15, 830, 1420, 11.05),
    ("nunggeum", 230, 10, 800, 640, 11.1),
]


def draw_props(c, t):
    for name, size, rot, x, y, t_in in PROPS:
        if t < t_in or t >= 14.2:
            continue
        s = ease_back((t - t_in) / 0.3)
        if s < 0.02:
            continue
        at_center(c, scaled(name, h=size * s, rot=rot), x, y)


# ---------- 7. 얼굴이 느리게 시작해 점점 빨라지며 소품을 덮음 (11.3~14.2초) ----------

FACE_T0 = 11.3
FACE_N = 70  # v22: 7x10 칸을 모두 채움 (6x9에서는 가장자리에 분홍 빈 칸이 남음)
FACE_D0 = 0.10
FACE_DEND = 0.012
FACE_R = (FACE_DEND / FACE_D0) ** (1 / (FACE_N - 1))


# v28: 중앙 얼굴 다음부터 끊김 없이 이어지며 점점 빨라짐 (간격: 0.10 -> 0.012초, 등비 감소)
def _face_gap(i):
    return 0.10 * (0.012 / 0.10) ** (i / (FACE_N - 1))


def _face_plan():
    rnd = random.Random(11)
    cols, rows = 7, 10
    cw, ch = W / cols, H / rows
    cells = [(c, r) for c in range(cols) for r in range(rows)]
    rnd.shuffle(cells)
    faces = []
    t = FACE_T0 + 1.4  # v27: 중앙 얼굴(첫 얼굴)을 늦춤. v26까지는 두 번째 얼굴이 늦어졌었음
    for i, (cc, rr) in enumerate(cells[:FACE_N]):
        if i == 0:
            x, y, size, rot = W / 2, H / 2, 420, 0  # v29: 나머지 얼굴과 크기 통일 (520 -> 420)
        else:
            x = (cc + 0.5) * cw + rnd.uniform(-25, 25)
            y = (rr + 0.5) * ch + rnd.uniform(-25, 25)
            size = rnd.uniform(380, 460)  # v22: 칸(180x213px)을 덮도록 최소 크기 상향
            rot = rnd.uniform(-12, 12)
        faces.append({"x": x, "y": y, "size": size, "rot": rot, "t_in": t})
        # 첫 얼굴(중앙)은 하나의 스프라이트로 먼저 뜨고, 그다음부터 점점 빨라지며 늘어남
        t = t + _face_gap(i)  # v27: 중앙 얼굴 다음부터 간격 곡선
    return faces


FACES = _face_plan()
WALL_END = FACES[-1]["t_in"] + 0.05
GIANT_T0, GIANT_T1 = WALL_END, WALL_END + 0.35


def draw_face_wall(c, t):
    if t < FACE_T0 or t >= GIANT_T1:
        return
    for i, f in enumerate(FACES):
        if t < f["t_in"]:
            break
        nxt = FACES[i + 1]["t_in"] if i + 1 < len(FACES) else WALL_END
        pop = max(0.05, min(0.18, (nxt - f["t_in"]) * 0.8))
        s = ease_back((t - f["t_in"]) / pop)
        size = f["size"] * s
        if size < 12:
            continue
        at_center(c, scaled("face", w=size, rot=f["rot"]), f["x"], f["y"])


def _old_draw_giant(c, t):
    """화면을 넘칠 만큼 큰 얼굴이 중앙에 커지며 덮음."""
    if t < GIANT_T0 or t >= GIANT_T1:
        return
    p = smooth((t - GIANT_T0) / (GIANT_T1 - GIANT_T0))
    size = lerp(300, 2800, p)   # 화면보다 훨씬 크게
    at_center(c, scaled("face", w=size), W / 2, H / 2)


# ---------- 8. 부채 와이프 (GIANT_T1~GIANT_T1+1.3초) ----------

WIPE_T0 = GIANT_T1
WIPE_T1 = WIPE_T0 + 1.3


def _old_draw_fan_wipe(c, t):
    if t < WIPE_T0 or t >= WIPE_T1:
        return
    rmax = math.hypot(W, H) + 10
    px, py = W, H
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    mid = WIPE_T0 + 0.6
    if t < mid:
        r = rmax * smooth((t - WIPE_T0) / 0.6)
    else:
        r = rmax * (1 - smooth((t - mid) / 0.7))
    if r > 1:
        d.pieslice([px - r, py - r, px + r, py + r], 180, 270, fill=CORAL)
        c.alpha_composite(layer)
        if t < mid:
            fh = 500 + 700 * smooth((t - WIPE_T0) / 0.6)
            rot = -8 + 10 * math.sin((t - WIPE_T0) * 9)
            at_center(c, scaled("fan", h=fh, rot=rot), px - 60, py - 60)


# ---------- 9. 얼굴 줄 (WIPE_T1~18.3초): 끝까지 흐름 ----------

ROWS_T0, ROWS_T1 = WIPE_T1, 18.3


def draw_rows(c, t):
    if t < ROWS_T0 or t >= ROWS_T1:
        return
    speed = 260
    period = 5 * 300
    for r in range(5):
        y = 190 + r * 380
        direction = 1 if r % 2 == 0 else -1
        t_row = ROWS_T0 + r * 0.1
        if t < t_row:
            continue
        s = ease_back((t - t_row) / 0.3)
        if s < 0.02:
            continue
        travel = direction * speed * (t - ROWS_T0)
        for k in range(-1, 6):
            x = ((k * 300 + travel) % period) - 300 + 150
            at_center(c, scaled("face", w=300 * s), x, y)


# ---------- 10. 로고 (18.5~25.0초): 다가와 자리 잡음 ----------

LOGO_T0 = 18.5


def draw_logo(c, t):
    if t < LOGO_T0:
        return
    u = t - LOGO_T0
    zoom = lerp(0.4, 1.0, 1 - (1 - clamp(u / 1.6)) ** 3)   # 작은 로고가 앞으로 와서 커지고 멈춤
    a = clamp(u / 0.4)
    w = 760 * zoom
    img = scaled("logo", w=w)
    at_center(c, faded(img, a), W / 2, H / 2)
    draw_logo_sweep(c, t, img)
    ring(c, t, LOGO_T0 + 1.0, W / 2, H / 2, PINK, dur=0.6, rmax=620)


def draw_sparkle_events(c, t):
    sparkles(c, t, 8.3, W / 2, H / 2, n=10, color=HOT_PINK, life=0.6, spread=330)  # v25: 장부 펼침 반짝
    sparkles(c, t, 8.9, W / 2, H / 2, n=10, color=(255, 255, 255), life=0.6, spread=420)  # v26: 이어지는 반짝
    sparkles(c, t, 9.4, W / 2, H / 2, n=8, color=HOT_PINK, life=0.6, spread=380)
    sparkles(c, t, 6.95, W / 2, H / 2, n=12, color=PINK, life=0.7)
    sparkles(c, t, 9.6, W / 2, 1300, n=10, color=(255, 255, 255), life=0.6, spread=360)
    sparkles(c, t, 14.2, W / 2, H / 2, n=14, color=PINK, life=0.7, spread=600)
    sparkles(c, t, 19.6, W / 2, H / 2, n=12, color=RED, life=0.7, spread=520)


# ---------- 배경: 장면마다 다른 키치 색 ----------

def _old_background(t):
    if t < 2.0:
        return CREAM
    if t < 3.5:
        return PINK
    if t < 6.0:
        return MINT
    if t < 6.5:
        return LILAC
    if t < 9.6:
        return BUTTER
    if t < 11.0:
        return SKY
    if t < FACE_T0 + 3.0:
        return PINK_DOT
    if t < WIPE_T0:
        return RED
    if t < WIPE_T1:
        return CORAL_BG
    if t < ROWS_T1:
        return BUTTER_WARM
    return CREAM


def _old_render(t):
    bg = background(t)
    canvas = Image.new("RGBA", (W, H), bg + (255,))
    if bg == PINK_DOT:
        dots(canvas, (235, 150, 170))
    if LOGO_T0 <= t:
        dots(canvas, (236, 214, 190), alpha=60)
    draw_peek(canvas, t)
    draw_tail(canvas, t)
    draw_spin(canvas, t)
    draw_wave(canvas, t)
    draw_ledger(canvas, t)
    draw_nunggeum(canvas, t)
    draw_props(canvas, t)
    draw_face_wall(canvas, t)
    draw_giant(canvas, t)
    draw_fan_wipe(canvas, t)
    draw_rows(canvas, t)
    draw_logo(canvas, t)
    draw_sparkle_events(canvas, t)

    dx, dy = shake_offset(t)
    if dx or dy:
        moved = Image.new("RGBA", (W, H), bg + (255,))
        moved.paste(canvas, (dx, dy))
        canvas = moved
    return canvas.convert("RGB")


# ---------- v8 정제된 팔레트와 타임라인 ----------

# 세련된 톤: 오프화이트, 샌드, 더스티 로즈, 세이지, 차콜, 테라코타
OFFWHITE = (255, 250, 244)
DUSTY_ROSE = (255, 170, 206)
SAGE2 = (168, 236, 214)
SAND = (255, 236, 150)
BEIGE = (255, 200, 160)
PALE_BLUE = (170, 214, 255)
CHARCOAL = (255, 92, 168)
TERRACOTTA = (255, 150, 60)
PALE_ROSE = (214, 186, 255)

CORAL = (255, 110, 84)
INTRO_BG = (200, 190, 255)
CORAL_BG = (255, 150, 120)
BUTTER_WARM = (255, 214, 120)
TL_SHIFT = 0.7   # 빙글빙글 컷이 줄어든 만큼 뒤 장면을 앞당김


def timeline(t):
    return t if t < 5.8 else t + TL_SHIFT


def background(t, tl):
    if t < 2.0:
        return OFFWHITE
    if t < 3.5:
        return DUSTY_ROSE
    if t < 5.3:
        return SAGE2
    if t < 5.8:
        return SAND
    if tl < 9.6:
        return BEIGE
    if tl < 11.0:
        return PALE_BLUE
    if tl < 14.5:
        return CHARCOAL if tl < 14.2 else TERRACOTTA
    if tl < 18.3:
        return CORAL_BG if tl < 15.8 else BUTTER_WARM   # 부채 와이프=웜 코랄, 얼굴 줄=웜 노랑
    return OFFWHITE


def _render_v10(t):
    tl = timeline(t)
    bg = background(t, tl)
    canvas = Image.new("RGBA", (W, H), bg + (255,))
    if bg == CHARCOAL:
        dots(canvas, (255, 255, 255), alpha=120)
    if tl >= LOGO_T0:
        dots(canvas, (190, 170, 255), alpha=70)
    draw_peek(canvas, t)
    draw_tail(canvas, t)
    draw_spin(canvas, t)
    draw_wave(canvas, t)
    draw_ledger(canvas, tl)
    draw_nunggeum(canvas, tl)
    draw_props(canvas, tl)
    draw_face_wall(canvas, tl)
    draw_giant(canvas, tl)
    draw_fan_wipe(canvas, tl)
    draw_rows(canvas, tl)
    draw_logo(canvas, tl)
    draw_sparkle_events(canvas, tl)

    dx, dy = shake_offset(tl)
    if dx or dy:
        moved = Image.new("RGBA", (W, H), bg + (255,))
        moved.paste(canvas, (dx, dy))
        canvas = moved
    return canvas.convert("RGB")


# ---------- v11: 배경 도형, 천천히 커지는 큰 얼굴, 시원한 부채 장면 ----------

DUR = 25.45

# 장면 타임라인 (tl 기준). 큰 얼굴을 천천히 키우고, 부채 장면을 길게
GIANT_T1 = WALL_END + 0.9
WIPE_T0 = GIANT_T1
SECTOR_T0 = WIPE_T0 + 1.0
WIPE_T1 = SECTOR_T0 + 1.3
ROWS_T0 = WIPE_T1 - 0.2
ROWS_T1 = ROWS_T0 + 2.5
LOGO_T0 = ROWS_T1

SKY_BLUE = (112, 196, 255)
PEACH = (255, 200, 160)
ZIG_PINK = (255, 170, 200)
ZIG_YELLOW = (255, 236, 150)
ZIG_ORANGE = (255, 150, 90)
ZIG_WHITE = (255, 255, 255)
CREAM_BASE = (255, 250, 244)
BUBBLE_PINK = (255, 170, 206)
MINT2 = (168, 236, 214)
PALE_BLUE2 = (170, 214, 255)
HOT_PINK = (255, 92, 168)
CORAL = (255, 110, 84)
INTRO_BG = (200, 190, 255)


def style(t, tl):
    """장면마다 (바탕색, 도형 종류, 도형 색)."""
    if t < 3.5:
        return INTRO_BG, "circle", ZIG_WHITE
    if t < 5.3:
        return MINT2, "stripe", ZIG_WHITE
    if t < 5.8:
        return ZIG_YELLOW, "check", ZIG_ORANGE
    if tl < 9.6:
        return PEACH, "check", ZIG_YELLOW
    if tl < 11.0:
        return PALE_BLUE2, "circle", ZIG_WHITE
    if tl < WALL_END:
        return HOT_PINK, "solid", HOT_PINK
    if tl < GIANT_T1:
        return HOT_PINK, "solid", HOT_PINK
    if tl < SECTOR_T0 + 0.6:
        return SKY_BLUE, "solid", SKY_BLUE
    if tl < ROWS_T1:
        return ZIG_YELLOW, "hstripe", PEACH
    return CREAM_BASE, "solid", CREAM_BASE


def draw_pattern(c, kind, base, colb):
    if kind == "solid":
        return
    d = ImageDraw.Draw(c)
    if kind == "stripe":
        band = 48
        for x in range(0, W, band * 2):
            d.rectangle([x + band, 0, x + band * 2 - 1, H], fill=tuple(colb) + (255,))
    elif kind == "check":
        sq = 80
        for r in range(0, H // sq + 1):
            for col in range(0, W // sq + 1):
                if (r + col) % 2 == 1:
                    d.rectangle([col * sq, r * sq, col * sq + sq - 1, r * sq + sq - 1],
                                fill=tuple(colb) + (255,))
    elif kind == "zig":
        step = 150
        amp = 46
        for k in range(0, H // step + 2):
            y0 = k * step
            pts = [(x, y0 + amp * abs(((x % 180) - 90)) / 90) for x in range(-10, W + 20, 10)]
            pts = pts + [(W + 20, y0 + step), (-10, y0 + step)]
            d.polygon(pts, fill=tuple(colb) + (255,))
    elif kind == "hstripe":
        band = 60
        for y in range(0, H, band * 2):
            d.rectangle([0, y + band, W, y + band * 2 - 1], fill=tuple(colb) + (255,))
    elif kind == "circle":
        sp = 100
        r = 24
        for row in range(0, H // sp + 2):
            off = (sp // 2) if row % 2 else 0
            for col in range(-1, W // sp + 2):
                cx = col * sp + off
                cy = row * sp
                d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=tuple(colb) + (255,))


GIANT_FULL_W = 2600  # v44: 1040px 기준 250% (1040 x 2.5)


def draw_giant(c, t):
    """화면보다 훨씬 큰 얼굴이 천천히 커지며 덮음."""
    if t < GIANT_T0 or t >= GIANT_T1:
        return
    p = smooth((t - GIANT_T0) / (GIANT_T1 - GIANT_T0))
    size = GIANT_FULL_W  # v40: 줌인/줌아웃 없음. 큰 얼굴이 한 번 추가되고 그대로 유지
    at_center(c, scaled("face", w=size), W / 2, H / 2)


def draw_fan_wipe(c, t):
    """구석의 큰 부채가 부치면 하늘색으로 시원해지고, 코랄 면이 펼쳐졌다 걷힘."""
    if t < WIPE_T0 or t >= WIPE_T1:
        return
    rmax = math.hypot(W, H) + 10
    px, py = W, H
    # 부채: 구석에서 커지며 좌우로 부침
    if t < SECTOR_T0 + 0.6:
        build = smooth((t - WIPE_T0) / 0.5)
        fh = 1300 * build
        if fh > 12:
            rot = -22 * math.sin((t - WIPE_T0) * 2 * math.pi * 2.0)
            at_center(c, scaled("fan", h=fh, rot=rot), W - 170, H - 190)
    # 코랄 면: 모서리에서 펼쳐졌다가 걷힘
    if t >= SECTOR_T0:
        p = t - SECTOR_T0
        if p < 0.6:
            r = rmax * smooth(p / 0.6)
        elif p < 1.3:
            r = rmax * (1 - smooth((p - 0.6) / 0.7))
        else:
            r = 0
        if r > 1:
            layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            ImageDraw.Draw(layer).pieslice([px - r, py - r, px + r, py + r], 180, 270, fill=CORAL)
            c.alpha_composite(layer)


def render(t):
    tl = timeline(t)
    base, kind, colb = style(t, tl)
    canvas = Image.new("RGBA", (W, H), base + (255,))
    draw_pattern(canvas, kind, base, colb)
    draw_wind(canvas, tl)
    if base == HOT_PINK:
        dots(canvas, (255, 255, 255), alpha=120)
    if tl >= LOGO_T0:
        dots(canvas, (190, 170, 255), alpha=70)
    draw_peek(canvas, t)
    draw_tail(canvas, t)
    draw_spin(canvas, t)
    draw_wave(canvas, t)
    draw_ledger(canvas, tl)
    draw_nunggeum(canvas, tl)
    draw_props(canvas, tl)
    draw_face_wall(canvas, tl)
    draw_giant(canvas, tl)
    draw_fan_wipe(canvas, tl)
    draw_rows(canvas, tl)
    draw_logo(canvas, tl)
    draw_sparkle_events(canvas, tl)

    dx, dy = shake_offset(tl)
    if dx or dy:
        moved = Image.new("RGBA", (W, H), base + (255,))
        moved.paste(canvas, (dx, dy))
        canvas = moved
    return canvas.convert("RGB")


# ---------- v15: 부채 장면 바람 효과 (단색 하늘색 위 흰 바람 줄) ----------

CLOUD = [
    "..##....",
    ".####.##",
    "########",
    "########",
]


def draw_wind(c, tl):
    """부채가 부치는 동안 긴 픽셀 바람 줄이 왼쪽으로 흐른다. 맨 앞에는 픽셀 구름. 불투명 80%."""
    t0, t1 = WIPE_T0, SECTOR_T0 + 0.6
    if tl < t0 or tl >= t1:
        return
    G = 32
    A = 204  # 80%
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    rnd = random.Random(7)
    prog = tl - t0
    for k in range(10):
        y0 = int(rnd.uniform(3, H // G - 3)) * G
        length = int(rnd.uniform(14, 26)) * G
        amp = rnd.choice([1, 2])
        period = rnd.choice([8, 10]) * G
        speed = rnd.uniform(900, 1200)
        phase = rnd.uniform(0, 2 * math.pi)
        x_start = int((W + 300 + k * 300 - speed * prog) // G) * G
        for x in range(0, length, G):
            yo = int(round(amp * math.sin(2 * math.pi * x / period + phase))) * G
            X = x_start + x
            if X + G < 0 or X > W:
                continue
            d.rectangle([X, y0 + yo, X + G - 1, y0 + yo + 2 * G - 1], fill=(255, 255, 255, A))
        for r, row in enumerate(CLOUD):
            for ci, ch in enumerate(row):
                if ch != "#":
                    continue
                X = x_start - 3 * G + ci * G
                Y = y0 - G + r * G
                if X + G < 0 or X > W:
                    continue
                d.rectangle([X, Y, X + G - 1, Y + G - 1], fill=(255, 255, 255, A))
    c.alpha_composite(layer)


# ---------- v17: 부채 씬 50% 연장 (바람 줄 길게) ----------
SECTOR_T0 = WIPE_T0 + 1.5          # 부채 준비 구간을 1.0 -> 1.5초
WIPE_T1 = SECTOR_T0 + 1.95         # 부채 씬 전체 2.3 -> 3.45초 (약 50% 연장)
ROWS_T0 = WIPE_T1 - 0.2
ROWS_T1 = ROWS_T0 + 2.5
LOGO_T0 = ROWS_T1


# ---------- v18: 흰 배경 시작, 미니 빙글빙글 뒤로, 점 배경, 줄 얼굴 빠르게, 로고 앞으로 ----------

WHITE_BG = (255, 255, 255)
SPIN_T0, SPIN_T1 = 11.0, 12.8   # 미니 빙글빙글: 능금 뒤, 얼굴 덮기 앞


def timeline(t):
    # 0~3.5초(등장, 꼬리)는 실제 시간, 그 뒤는 빙글빙글 컷을 뺀 만큼 앞당김
    return t if t < 3.5 else t + 2.5


# 얼굴 덮기 시작을 빙글빙글 뒤로 밀고 전체 구간을 다시 계산
FACE_T0 = 13.1
FACES = _face_plan()
WALL_END = FACES[-1]["t_in"] + 0.05
CUT_T = WALL_END
GIANT_T0 = WALL_END
GIANT_T1 = WALL_END + 0.9
WIPE_T0 = GIANT_T1
SECTOR_T0 = WIPE_T0 + 1.5
WIPE_T1 = SECTOR_T0 + 1.95
ROWS_T0 = WIPE_T1 - 0.2
ROWS_T1 = ROWS_T0 + 2.5
LOGO_T0 = ROWS_T1

PROPS = [
    ("handkerchief", 360, -8, 250, 1480, 12.8),
    ("key", 380, 15, 830, 1420, 13.1),          # v28: 소품을 하나씩 천천히 (0.3초 간격)
    ("nunggeum", 230, 10, 800, 640, 13.4),
    ("nunggeum", 170, 12, 240, 1190, 13.7),  # v25: 손수건 위쪽 작은 소품
]


def style(t, tl):
    """장면마다 (바탕색, 무늬 종류, 무늬 색). 무늬는 단색 또는 작은 점만 씀."""
    if t < 3.5:
        return WHITE_BG, "solid", WHITE_BG
    if tl < 6.5:
        return ZIG_YELLOW, "solid", ZIG_YELLOW
    if tl < 9.6:
        return PEACH, "solid", PEACH
    if tl < SPIN_T0:
        return PALE_BLUE2, "dots_s", ZIG_WHITE
    if tl < SPIN_T1:
        return MINT2, "dots_s", ZIG_WHITE
    if tl < WALL_END:
        return HOT_PINK, "solid", HOT_PINK
    if tl < GIANT_T1:
        return HOT_PINK, "solid", HOT_PINK
    if tl < SECTOR_T0 + 0.6:
        return SKY_BLUE, "solid", SKY_BLUE
    if tl < ROWS_T1:
        return ZIG_YELLOW, "dots_s", PEACH
    return CREAM_BASE, "solid", CREAM_BASE


def draw_pattern(c, kind, base, colb):
    if kind == "solid":
        return
    if kind == "dots_s":
        d = ImageDraw.Draw(c)
        sp, r = 56, 9
        for row in range(0, H // sp + 2):
            off = (sp // 2) if row % 2 else 0
            for col in range(-1, W // sp + 2):
                cx = col * sp + off
                cy = row * sp
                d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=tuple(colb) + (255,))


def draw_wave(c, t):
    """손 흔들기: tl 6.0~6.5초."""
    if t < 6.0 or t >= 6.5:
        return
    s = ease_back((t - 6.0) / 0.5)
    if s < 0.02:
        return
    at_feet(c, scaled("wave", h=960 * s), W / 2, GROUND)


def draw_spin(c, t):
    """미니 4방향 빙글빙글: tl 11.0~12.8초 (0.10초마다 방향 전환)."""
    if t < SPIN_T0 or t >= SPIN_T1:
        return
    u = t - SPIN_T0
    name = SPIN_ORDER[int(u / 0.10) % 4]
    bob = 6 * math.sin(u * 2 * math.pi * 2.5)
    img = scaled(f"view_{name}", h=SPIN_H, src=VIEWS[name])
    at_feet(c, img, W / 2, GROUND + bob)


def draw_props(c, t):
    for name, size, rot, x, y, t_in in PROPS:
        if t < t_in or t >= GIANT_T1:
            continue
        s = ease_back((t - t_in) / 0.3)
        if s < 0.02:
            continue
        at_center(c, scaled(name, h=size * s, rot=rot), x, y)


def draw_rows(c, t):
    """얼굴 줄: 두 배 빠르게, 줄 간격 시차 짧게."""
    if t < ROWS_T0 or t >= ROWS_T1:
        return
    speed = 520
    period = 5 * 300
    for r in range(5):
        y = 190 + r * 380
        direction = 1 if r % 2 == 0 else -1
        t_row = ROWS_T0 + r * 0.06
        if t < t_row:
            continue
        s = ease_back((t - t_row) / 0.3)
        if s < 0.02:
            continue
        travel = direction * speed * (t - ROWS_T0)
        for k in range(-1, 6):
            x = ((k * 300 + travel) % period) - 300 + 150
            at_center(c, scaled("face", w=300 * s), x, y)


def draw_logo(c, t):
    """로고: 작은 상태에서 앞으로 와서 1.25배까지 커진 뒤 멈춤."""
    if t < LOGO_T0:
        return
    u = t - LOGO_T0
    # v30: 작게 시작해 가속하며 튀어나옴 (1.0초 동안 p^3 가속, 끝에서 1.25배)
    zoom = lerp(0.2, 1.25, clamp(u / 1.0) ** 3)
    a = clamp(u / 0.4)
    img = scaled("logo", w=760 * zoom)
    at_center(c, faded(img, a), W / 2, H / 2)
    draw_logo_sweep(c, t, img)
    ring(c, t, LOGO_T0 + 1.0, W / 2, H / 2, PINK, dur=0.6, rmax=620)


def render(t):
    tl = timeline(t)
    base, kind, colb = style(t, tl)
    canvas = Image.new("RGBA", (W, H), base + (255,))
    draw_pattern(canvas, kind, base, colb)
    draw_wind(canvas, tl)
    if base == HOT_PINK:
        dots(canvas, (255, 255, 255), alpha=120)
    if tl >= LOGO_T0:
        dots(canvas, (190, 170, 255), alpha=70)
    draw_peek(canvas, t)
    draw_tail(canvas, t)
    draw_wave(canvas, tl)
    draw_ledger(canvas, tl)
    draw_nunggeum(canvas, tl)
    draw_spin(canvas, tl)
    draw_props(canvas, tl)
    draw_face_wall(canvas, tl)
    draw_giant(canvas, tl)
    draw_fan_wipe(canvas, tl)
    draw_rows(canvas, tl)
    draw_logo(canvas, tl)
    draw_sparkle_events(canvas, tl)

    dx, dy = shake_offset(tl)
    if dx or dy:
        moved = Image.new("RGBA", (W, H), base + (255,))
        moved.paste(canvas, (dx, dy))
        canvas = moved
    return canvas.convert("RGB")


# ---------- v20: 부채 씬 끝 무렵에 빙글빙글 하랑이를 먼저 등장시켜 빈 구간을 줄임 ----------
# 빙글빙글(1.5초)은 부채 천이 걷히는 중(부채 씬 끝 1.5초)에 시작하고, 부채 씬이 끝나면 얼굴 줄이 바로 이어진다.

DUR = 25.45

# (씬 이름, 시작 초, 길이 초). 내부 연출은 원래 시간표를 늘이거나 줄여서 맞춘다.
SEGMENTS = [
    ("peek", 0.0, 1.7),
    ("tail", 1.7, 1.5),
    ("nunggeum", 3.2, 2.0),
    ("ledger", 5.2, 3.6),
    ("wave", 8.8, 3.5),
    ("block", 12.3, 3.8),    # v53: 거대 얼굴 -> 다음 장면 앞당김 (4.0 -> 3.8)
    ("spin", 16.1, 1.55),
    ("fan", 17.65, 3.6),
    ("rows", 21.25, 0.5),
    ("logo", 21.75, 3.7),
]
# v22: 얼굴 줄은 코랄 면이 다 걷힌 시점(SECTOR_T0+1.3)부터 시작 -> 빈 민트 구간 제거
ROWS_T0 = SECTOR_T0 + 0.3          # v25: 둥근 전환 중에 얼굴 줄 시작
ROWS_T1 = WIPE_T1 + 0.5          # v29: 얼굴 줄 0.5초
LOGO_T0 = ROWS_T1


def _seg(t):
    for name, s0, ln in SEGMENTS:
        if s0 <= t < s0 + ln:
            return name, t - s0, ln
    name, s0, ln = SEGMENTS[-1]
    return name, ln, ln


def _map(u, ln, o0, olen):
    """씬 안의 시간 u(0~ln)를 원래 시간표 o0 ~ o0+olen으로 옮긴다."""
    return o0 + u * (olen / ln)


def _base(bg, kind="solid", colb=None):
    canvas = Image.new("RGBA", (W, H), tuple(bg) + (255,))
    if kind != "solid":
        draw_pattern(canvas, kind, bg, colb)
    return canvas


def draw_wave_v31(c, t):
    """v31: 손 흔들기 (6.0~7.6초). 튀어나온 뒤 좌우로 살랑이고 끝에서 작아지며 빠짐."""
    u = t - 6.0
    if u < 0 or u >= 1.6:
        return
    s = ease_back(u / 0.4) * (1 - smooth((u - 1.25) / 0.35))
    if s < 0.02:
        return
    sway = 7 * math.sin(u * 2 * math.pi * 1.5) * smooth(u / 0.4)
    bob = -14 * abs(math.sin(u * 2 * math.pi * 1.5)) * smooth(u / 0.4)
    at_feet(c, scaled("wave", h=960 * s, rot=sway), W / 2, GROUND + bob)

POSE_SLOT = 0.70     # v37: 한 포즈 0.60 -> 0.70초 (전환 여유)
FADE_IN = 0.25       # v37: 다음 포즈 페이드인 0.20 -> 0.25초
SHUTTER_AT = 0.50    # v37: 정지 끝, 페이드아웃 시작 (0.42 -> 0.50)
FADE_OUT = 0.14
FLASH_T0, FLASH_W = 0.48, 0.18  # v49: 플래시 50% 연장 (0.12 -> 0.18)  # v46: 플래시 50% 연장 (0.08 -> 0.12)  # v37: 찰칵 플래시 구간


def draw_poses_v36(c, t):
    """v36: 사진 촬영처럼. 정지 -> 찰칵(흰 플래시) -> 페이드아웃 -> 여유 -> 다음 포즈 천천히 페이드인."""
    u = t - 6.0
    if u < 0 or u >= POSE_SLOT * len(POSE_SEQ):
        return
    idx = int(u // POSE_SLOT)
    k = u - idx * POSE_SLOT
    fade_in = smooth(clamp(k / FADE_IN)) if idx > 0 else smooth(clamp(k / 0.25))
    fade_out = 1 - smooth(clamp((k - SHUTTER_AT) / FADE_OUT))
    a = fade_in * fade_out
    flash = 0.0
    if FLASH_T0 <= k < FLASH_T0 + FLASH_W:
        flash = 1 - abs(k - (FLASH_T0 + FLASH_W / 2)) / (FLASH_W / 2)
    if a > 0.02:
        at_feet(c, faded(scaled(POSE_SEQ[idx], h=960), a), W / 2, GROUND)
    if flash > 0:
        c.alpha_composite(Image.new("RGBA", (W, H), (255, 255, 255, int(255 * 0.92 * flash))))

PPT_BG_IMG = Image.open(HERE / "assets" / "ppt_bg_v1.png").convert("RGB").resize((W * 3, round(W * 3 * 1800 / 3200)))  # v48: 패턴 3배 (삼각형 더 크게)


def _ppt_bg():
    # v44: 우리 PPT(26.11.18 스토리보드) 마스터 배경을 세로로 이어 붙임
    canvas = Image.new("RGB", (W, H))
    th = PPT_BG_IMG.height
    x_off = (PPT_BG_IMG.width - W) // 2
    tile = PPT_BG_IMG.crop((x_off, 0, x_off + W, th))
    for y in range(0, H, th):
        canvas.paste(tile, (0, y))
    return canvas


SWEEP_BW = 150  # v45: 빛줄기 폭 (px)


def _sweep_strip():
    # 가운데는 완전한 흰색, 가장자리 25px만 부드럽게 떨어지는 세로 띠
    strip = Image.new("L", (SWEEP_BW, 1), 0)
    half = SWEEP_BW / 2
    for x in range(SWEEP_BW):
        d = abs(x + 0.5 - half)
        v = 255 if d <= 40 else int(255 * (1 - smooth(clamp((d - 40) / 25))))
        strip.putpixel((x, 0), v)
    return strip.resize((SWEEP_BW, H))


SWEEP_STRIP = _sweep_strip()


def draw_logo_sweep(c, t, img):
    """v45: 로고가 다 커진 뒤 또렷한 흰색 빛줄기가 기울어진 채 로고 글자만 훑고 지나감."""
    from PIL import ImageChops
    u = t - LOGO_T0
    if u < 1.4 or u > 2.8:
        return
    p = clamp((u - 1.4) / 1.2)
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    at_center(layer, img, W / 2, H / 2)
    logo_a = layer.getchannel("A")
    x0 = lerp(-SWEEP_BW, W + SWEEP_BW, smooth(p))
    slant = -0.42  # 위로 갈수록 오른쪽으로 기움
    band = SWEEP_STRIP.transform((W, H), Image.AFFINE, (1, slant, -x0 - slant * H / 2, 0, 1, 0), resample=Image.BILINEAR)  # 로고 중심 높이에서 x0 통과
    mask = ImageChops.multiply(band, logo_a)
    shine = Image.new("RGBA", (W, H), (255, 255, 255, 0))
    shine.putalpha(mask)
    c.alpha_composite(shine)

def draw_giant(c, t):
    """v46: 거대 얼굴은 줌 없이 부드럽게 페이드인되고, 조금 위쪽에 자리잡고 유지."""
    if t < GIANT_T0 or t >= GIANT_T1:
        return
    a = smooth(clamp((t - GIANT_T0) / 0.35))
    at_center(c, faded(scaled("face", w=GIANT_FULL_W), a), W / 2, H / 2 - 130)


def _ease_back_soft(p):
    # v48: 튕김을 약하게 (기본 easeOutBack보다 overshoot이 작음)
    p = clamp(p)
    c1, c3 = 0.6, 1.6
    return 1 + c3 * (p - 1) ** 3 + c1 * (p - 1) ** 2


def draw_giant(c, t):
    """v48: 작은 얼굴과 같은 띠용 팝인이지만 튕김을 약하게 (_ease_back_soft). 한 번 나온 뒤 고정."""
    if t < GIANT_T0 or t >= GIANT_T1:
        return
    s = _ease_back_soft(clamp((t - GIANT_T0) / 0.18))  # v52: 작은 얼굴 팝인 속도와 통일
    size = GIANT_FULL_W * max(s, 0.01)
    if size < 12:
        return
    at_center(c, scaled("face", w=size), W / 2, H / 2 - 130)


GLINT_T = 2.7  # v53: 반짝을 더 뜸들이고 시작 (2.5 -> 2.7초)


GLINT_DUR = 0.5  # v52: 반짝 길이 0.35 -> 0.5초


def _ray_fade(layer, cx, cy, L, th, k, horizontal):
    d = ImageDraw.Draw(layer)
    for off in range(-L, L + 1):
        a = int(255 * k * (1 - abs(off) / L) ** 2)
        if a <= 0:
            continue
        if horizontal:
            d.line([(cx + off, cy - th), (cx + off, cy + th)], fill=(255, 255, 255, a))
        else:
            d.line([(cx - th, cy + off), (cx + th, cy + off)], fill=(255, 255, 255, a))


def draw_logo_glint(c, t):
    """v52: 참고 이미지처럼 가운데가 밝은 흰 빛 + 가로·세로로 길게 페이드되는 가느다란 빛줄기. 0.5초."""
    from PIL import ImageFilter
    u = t - LOGO_T0 - GLINT_T
    if u < 0 or u > GLINT_DUR:
        return
    k = math.sin(math.pi * (u / GLINT_DUR)) ** 2
    cx, cy = W * 0.86, H / 2 - 20
    rays = Image.new("RGBA", (W, H), (255, 255, 255, 0))
    _ray_fade(rays, cx, cy, int(290 * (0.5 + 0.5 * k)), 2, k, True)   # v53: 빛줄기 더 길게
    _ray_fade(rays, cx, cy, int(240 * (0.5 + 0.5 * k)), 2, k, False)
    rays = rays.filter(ImageFilter.GaussianBlur(1.2))
    glow = Image.new("RGBA", (W, H), (255, 255, 255, 0))
    G = 48 * (0.6 + 0.4 * k)   # v53: 더 크게
    ImageDraw.Draw(glow).ellipse([cx - G, cy - G, cx + G, cy + G], fill=(255, 255, 255, int(220 * k)))
    glow = glow.filter(ImageFilter.GaussianBlur(10))
    core = Image.new("RGBA", (W, H), (255, 255, 255, 0))
    r = 13 * (0.6 + 0.4 * k)   # v53: 더 크게
    ImageDraw.Draw(core).ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 255, 255, int(255 * k)))
    core = core.filter(ImageFilter.GaussianBlur(1.5))
    c.alpha_composite(glow)
    c.alpha_composite(rays)
    c.alpha_composite(core)

def render_seg(t):
    name, u, ln = _seg(t)
    local = 0.0
    if name == "peek":
        canvas = _base(WHITE_BG)
        draw_peek(canvas, u)
        local = u
    elif name == "tail":
        canvas = _base(WHITE_BG)
        local = 2.0 + u
        draw_tail(canvas, local)
    elif name == "nunggeum":
        local = _map(u, ln, 9.6, 1.4)
        canvas = _base(PALE_BLUE2, "dots_s", ZIG_WHITE)
        draw_nunggeum(canvas, local)
        draw_sparkle_events(canvas, local)
    elif name == "ledger":
        local = _map(u, ln, 6.5, 3.1)
        # v39: 어두운 네이비 배경 -> 열쇠가 꽂히는 순간 밝은 빛이 퍼지고 보라색 배경으로
        canvas = _base(NAVY)
        if local >= KEY_T:
            p = clamp((local - KEY_T) / 0.6)
            if p >= 1:
                canvas = _base(PURPLE)
            elif p > 0:
                fill_r = math.hypot(W / 2, H / 2) + 10
                r = fill_r * smooth(p)
                layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
                ImageDraw.Draw(layer).ellipse([W / 2 - r, H / 2 - r, W / 2 + r, H / 2 + r], fill=PURPLE + (255,))
                canvas.alpha_composite(layer)
        if KEY_T <= local < KEY_T + 0.5:
            f = 1 - clamp((local - KEY_T) / 0.5)
            gr = 260 + 700 * smooth(clamp((local - KEY_T) / 0.5))
            glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            ImageDraw.Draw(glow).ellipse([W / 2 - gr, H / 2 - gr, W / 2 + gr, H / 2 + gr], fill=(255, 255, 245, int(255 * f ** 0.7)))
            canvas.alpha_composite(glow)
        draw_ledger(canvas, local)
        draw_sparkle_events(canvas, local)
    elif name == "wave":
        local = 6.0 + u
        canvas = _base(ZIG_YELLOW)
        draw_poses_v36(canvas, local)
    elif name == "block":
        local = _map(u, ln, 12.8, GIANT_T1 - 12.8)
        canvas = _base(HOT_PINK)
        dots(canvas, (255, 255, 255), alpha=120)
        draw_props(canvas, local)
        draw_face_wall(canvas, local)
        draw_giant(canvas, local)
        draw_sparkle_events(canvas, local)
    elif name == "fan":
        local = _map(u, ln, WIPE_T0, WIPE_T1 - WIPE_T0)
        canvas = _base(SKY_BLUE)
        draw_wind(canvas, local)
        draw_fan_flap(canvas, local)
        draw_yellow_round(canvas, local)
        draw_rows(canvas, local)
    elif name == "spin":
        local = _map(u, ln, SPIN_T0, SPIN_T1 - SPIN_T0)
        canvas = _base(MINT2, "dots_s", ZIG_WHITE)
        draw_spin(canvas, local)
    elif name == "rows":
        local = _map(u, ln, WIPE_T1, ROWS_T1 - WIPE_T1)
        canvas = _base(ZIG_YELLOW, "dots_s", PEACH)
        draw_rows(canvas, local)
        draw_sparkle_events(canvas, local)
    else:
        local = LOGO_T0 + u
        logo_c = _ppt_bg().convert("RGBA")  # v44: 우리 PPT 배경
        draw_logo(logo_c, local)
        draw_logo_glint(logo_c, local)  # v47: 흰색 진짜 빛 반짝임
        k = smooth(clamp(u / 0.4))
        if k < 1:
            # 얼굴 줄이 계속 움직이는 상태에서 로고 배경으로 넘어감
            rows_c = _base(ZIG_YELLOW, "dots_s", PEACH)
            draw_rows_ext(rows_c, local)
            canvas = Image.blend(rows_c, logo_c, k)
        else:
            canvas = logo_c

    dx, dy = shake_offset(local) if name != "wave" else (0, 0)  # v52: 포즈 장면에서 흔들림 제거
    if dx or dy:
        moved = Image.new("RGBA", (W, H), canvas.getpixel((0, 0)))
        moved.paste(canvas, (dx, dy))
        canvas = moved
    return canvas.convert("RGB")


# v26: 얼굴 줄이 끝난 뒤에도 같은 속도로 흐르는 버전 (로고 전환용)
def draw_rows_ext(c, t):
    speed = 520
    period = 5 * 300
    for r in range(5):
        y = 190 + r * 380
        direction = 1 if r % 2 == 0 else -1
        t_row = ROWS_T0 + r * 0.06
        if t < t_row:
            continue
        s = ease_back((t - t_row) / 0.3)
        if s < 0.02:
            continue
        travel = direction * speed * (t - ROWS_T0)
        for k in range(-1, 6):
            x = ((k * 300 + travel) % period) - 300 + 150
            at_center(c, scaled("face", w=300 * s), x, y)


# v25: 둥근 화면 전환 유지. 오른쪽 아래 모서리에서 노란 원이 퍼져 하늘색을 바꾼다 (주황 면 없음, 한 번만 바뀜)
def draw_yellow_round(c, t):
    if t < SECTOR_T0:
        return
    p = clamp((t - SECTOR_T0) / 0.6)
    r = (math.hypot(W, H) + 10) * smooth(p)
    pat = Image.new("RGBA", (W, H), ZIG_YELLOW + (255,))
    draw_pattern(pat, "dots_s", ZIG_YELLOW, PEACH)
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).pieslice([W - r, H - r, W + r, H + r], 180, 270, fill=255)
    c.paste(pat, (0, 0), mask)


# v24: 부채 깃발 (주황 면 없음)
def draw_fan_flap(c, t):
    if t < WIPE_T0 or t >= SECTOR_T0 + 0.6:
        return
    build = smooth((t - WIPE_T0) / 0.5)
    fh = 1300 * build
    if fh > 12:
        rot = -22 * math.sin((t - WIPE_T0) * 2 * math.pi * 2.0)
        at_center(c, scaled("fan", h=fh, rot=rot), W - 170, H - 190)


# v24: 능금 -> 장부 전환을 0.35초 크로스페이드 (능금 마지막 장면 -> 장부 시작 장면)
# v31: 원형 전환 2곳. 흰 꼬리 -> 능금 (바닥 중앙에서 퍼짐), 능금 -> 장부 (가운데에서 퍼짐). 가장자리에 흰 링.
TRANSITIONS = [(3.2, 0.5, W / 2, 1450, True), (5.2, 0.6, W / 2, H / 2, False)]  # v32: 장부 전환에서는 흰 링 제거


def render(t):
    for X0, XD, cx, cy, ring_on in TRANSITIONS:
        if X0 <= t < X0 + XD:
            p = clamp((t - X0) / XD)
            a = render_seg(X0 - 1.0 / FPS)
            b = render_seg(t)
            r = (math.hypot(max(cx, W - cx), max(cy, H - cy)) + 10) * smooth(p)
            mask = Image.new("L", (W, H), 0)
            ImageDraw.Draw(mask).ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
            out = a.copy()
            out.paste(b, (0, 0), mask)
            if ring_on and 0 < r < 1e4 and p < 1:
                ImageDraw.Draw(out).ellipse([cx - r, cy - r, cx + r, cy + r], outline=(255, 255, 255), width=10)
            return out
    return render_seg(t)


# ---------- 실행 ----------

def snap(times):
    out = HERE / "qa"
    out.mkdir(exist_ok=True)
    for t in times:
        path = out / f"v53_t{float(t):05.2f}.png"
        render(float(t)).save(path)
        print("saved", path)


def video():
    n = int(round(DUR * FPS))
    final = HERE / "character_ad_v53.mp4"
    ff = subprocess.Popen(
        [imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error",
         "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
         "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p",
         "-movflags", "+faststart", str(final)],
        stdin=subprocess.PIPE,
    )
    for i in range(n):
        ff.stdin.write(render(i / FPS).tobytes())
        if i % 150 == 0:
            print(f"frame {i}/{n}", flush=True)
    ff.stdin.close()
    ff.wait()
    print("done", final)


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "video"
    if cmd == "snap":
        snap(sys.argv[2:])
    else:
        video()
