"""캐릭터 소개 홍보 영상 v5 렌더러 (storyboard/character_intro_storyboard_v5.md 기준).

0.0~1.7초   오른쪽 위 구석에서 옆모습(기본 픽셀 스프라이트)이 대각선으로 휙 나왔다 쏙 들어감
2.0~3.5초   왼쪽 벽에서 꼬리 끝만 살짝 나와 살랑 (뿌리는 벽 안쪽, 화면 밖)
3.5~6.0초   4방향(미니 뷰)이 빙글빙글
6.0~6.5초   손 흔들기
6.5~9.6초   장부가 떨어져 들어오고, 열쇠가 돌아 펼쳐짐
9.6~10.9초  능금이 왼쪽에서 굴러와 튐
11.0~11.5초 부채·손수건 등장
11.5~13.9초 얼굴이 가운데 하나 → 기하급수적으로 빨라지며 소품 위를 덮어 화면을 꽉 채움
13.9~14.2초 붉은 컷
14.2~15.5초 부채 와이프
15.5~18.2초 얼굴 줄 (멈추지 않고 계속 흐름, 마지막에 줄어듦)
18.4~25.0초 로고가 천천히 나타남

자막·소리 없음.

  python render_character_ad_v5.py snap 1.0 4.5 ...   # 정지 화면 (qa/ 폴더)
  python render_character_ad_v5.py video              # character_ad_v6.mp4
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

W, H, FPS, DUR = 1080, 1920, 30, 25.0
GROUND = 1550
CREAM = (246, 231, 210, 255)
SAGE = (226, 234, 206, 255)
PAPER = (243, 220, 192, 255)
RED = (208, 58, 47)
BROWN = (91, 42, 34)

FACE = UI / "harangi_face.webp"
SIDE = SPR / "harangi_pixel_walk_side_01_transparent.png"   # 기본 버전 옆모습
WAVE = SPR / "harangi_pixel_wave_transparent.png"           # 기본 버전 손 흔들기
FAN = SPR / "harangi_pixel_fan_transparent.png"              # 기본 버전 부채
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
    "side": _single(SIDE),
    "wave": _single(WAVE),
    "fan": _single(FAN),
    "ledger_closed": _single(LEDGER_CLOSED),
    "ledger_open": _single(LEDGER_OPEN),
    "key": _single(KEY),
    "nunggeum": _single(NUNGGEUM),
    "handkerchief": _single(HANDKERCHIEF),
    "logo": _single(LOGO),
}
TAIL = _tail_frames()
VIEWS = _view_frames()

_scaled = {}


def scaled(name, h=None, w=None, rot=0, src=None):
    base = src if src is not None else ASSET[name]
    if h is not None:
        h = max(2, int(round(h / 4) * 4))
        w = max(2, int(round(base.width * h / base.height)))
    else:
        w = max(2, int(round(w / 4) * 4))
        h = max(2, int(round(base.height * w / base.width)))
    key = (name, w, h, int(round(rot)))
    if key not in _scaled:
        resample = Image.LANCZOS if name == "logo" else Image.NEAREST
        img = base.resize((w, h), resample)
        if rot:
            img = img.rotate(rot, resample=Image.NEAREST, expand=True)
        _scaled[key] = img
    return _scaled[key]


def faded(img, alpha):
    r, g, b, a = img.split()
    a = a.point(lambda v: int(v * alpha))
    return Image.merge("RGBA", (r, g, b, a))


# ---------- 그리기 ----------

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


SHAKES = [(0.0, 8), (6.5, 6), (6.95, 14), (11.5, 6), (13.9, 14), (23.0, 4)]


def shake_offset(t):
    dx = dy = 0.0
    for t0, amp in SHAKES:
        if t0 <= t < t0 + 0.45:
            a = amp * math.exp(-(t - t0) / 0.12)
            dx += a * math.sin(t * 97.0 + t0)
            dy += a * math.cos(t * 71.0 + t0)
    return int(dx), int(dy)


def sparkles(canvas, t, t0, cx, cy, n=10, color=RED, life=0.6):
    if not (t0 <= t < t0 + life):
        return
    rnd = random.Random(int(t0 * 1000) + int(cx) + int(cy))
    p = (t - t0) / life
    d = ImageDraw.Draw(canvas)
    for _ in range(n):
        ang = rnd.uniform(0, 2 * math.pi)
        dist = rnd.uniform(120, 420) * smooth(p)
        size = rnd.choice([12, 16, 20])
        x = cx + math.cos(ang) * dist
        y = cy + math.sin(ang) * dist
        alpha = int(255 * (1 - p))
        d.rectangle([x, y, x + size, y + size], fill=tuple(color) + (alpha,))


# ---------- 1. 오른쪽 가장자리에서 큰 얼굴이 쑥 나왔다 쏙 (0~1.7초) ----------

HEAD_H = 920
HEAD_FRAC = 0.5    # 기본 버전 전신의 위쪽 절반 = 머리와 어깨
HEAD_T_IN = 0.22
HEAD_T_OUT = 1.45
_HEAD = None


def _head_sprite():
    global _HEAD
    if _HEAD is None:
        idle = _single(SPR / "harangi_pixel_idle_transparent.png")
        cut = int(idle.height * HEAD_FRAC)
        _HEAD = idle.crop((0, 0, idle.width, cut))
    return _HEAD


def draw_peek(c, t):
    if t >= HEAD_T_OUT + 0.3:
        return
    head = scaled("head", h=HEAD_H, src=_head_sprite())
    hw = head.width
    vis_x = W - 0.30 * hw        # 가장자리에 걸쳐 보임
    vis_y = 0.42 * H
    hidden_x = W + hw * 0.6      # 화면 밖 오른쪽
    if t < HEAD_T_IN:
        s = ease_back(t / HEAD_T_IN)                    # 쑥: 빠르게 튀어나옴 (오버슈트)
    elif t < HEAD_T_OUT:
        s = 1.0
    else:
        s = 1 - min((t - HEAD_T_OUT) / 0.3, 1.0) ** 2   # 쏙: 빠르게 들어감
    x = lerp(hidden_x, vis_x, clamp(s))
    tilt = -10
    wig = 3 * math.sin(t * 9) if HEAD_T_IN <= t < HEAD_T_OUT else 0
    img = head.rotate(tilt + wig, resample=Image.NEAREST, expand=True)
    img = img.transpose(Image.FLIP_LEFT_RIGHT)
    at_center(c, img, x, vis_y)


# ---------- 2. 왼쪽 벽에서 꼬리 끝만 살짝 (2.0~3.5초) ----------

TAIL_H = 900
TAIL_T0, TAIL_T1 = 2.0, 3.5
PIVOT_Y = 1190
PIVOT_X = -424   # 뿌리는 벽 안쪽. 바깥으로 나온 끝부분(약 300px)만 보임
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
    px = PIVOT_X - 0.7071 * shift
    py = PIVOT_Y + 0.7071 * shift
    put(c, pad, px - tw, py - th)


# ---------- 3. 4방향 빙글빙글 (3.5~6.0초) ----------

SPIN_ORDER = ["front", "right", "back", "left"]


def draw_spin(c, t):
    if t < 3.5 or t >= 6.0:
        return
    u = t - 3.5
    name = SPIN_ORDER[int(u / 0.16) % 4]
    bob = 6 * math.sin(u * 2 * math.pi * 2.5)
    img = scaled(f"view_{name}", h=960, src=VIEWS[name])
    at_feet(c, img, W / 2, GROUND + bob)


def draw_wave(c, t):
    if t < 6.0 or t >= 6.5:
        return
    s = ease_back((t - 6.0) / 0.5)
    if s < 0.02:
        return
    at_feet(c, scaled("wave", h=960 * s), W / 2, GROUND)


# ---------- 4. 장부 (6.5~9.6초) ----------

LEDGER_T0 = 6.5
OPEN_T = 8.2
LEDGER_HIDE = 9.6


def draw_ledger(c, t):
    if t < LEDGER_T0 or t >= LEDGER_HIDE:
        return
    u = t - LEDGER_T0
    cx, cy = W / 2, H / 2
    h = 620
    if t < OPEN_T:
        drop = clamp(u / 0.45) ** 2
        y = lerp(-520, cy, drop)
        at_center(c, scaled("ledger_closed", h=h), cx, y)
        if t >= 7.4:
            k = clamp((t - 7.4) / 0.5)
            rot = -90 * smooth(k)
            size = 520 * (1 - smooth((t - 7.9) / 0.3))
            if size > 12:
                at_center(c, scaled("key", h=size, rot=rot), cx, cy - 40)
    else:
        s = ease_back((t - OPEN_T) / 0.35)
        at_center(c, scaled("ledger_open", h=h * max(s, 0.05)), cx, cy)


# ---------- 5. 능금이 굴러와 튐 (9.6~10.9초) ----------

def draw_nunggeum(c, t):
    if t < LEDGER_HIDE or t >= 11.5:
        return
    p = clamp((t - LEDGER_HIDE) / 1.3)
    x = lerp(-0.25 * W, W / 2, 1 - (1 - p) ** 2)
    bounce = abs(math.sin(p * math.pi * 2)) * 260 * (1 - p * 0.6)
    y = 1450 - bounce
    rot = -720 * p
    if p >= 1:
        y, rot = 1450, -720
    at_center(c, scaled("nunggeum", h=340, rot=rot), x, y)


# ---------- 6. 부채·손수건 (11.0~11.5초) ----------

PROPS = [
    ("fan", 380, 14, 230, 1480, 11.0),
    ("handkerchief", 360, -8, 850, 1420, 11.1),
]


def draw_props(c, t):
    for name, size, rot, x, y, t_in in PROPS:
        if t < t_in or t >= 13.9:
            continue
        s = ease_back((t - t_in) / 0.3)
        if s < 0.02:
            continue
        at_center(c, scaled(name, h=size * s, rot=rot), x, y)


# ---------- 7. 얼굴이 기하급수적으로 빨라지며 소품을 덮음 (11.5~13.9초) ----------

FACE_T0 = 11.5
FACE_N = 48
FACE_D0 = 0.12
FACE_DEND = 0.015
FACE_R = (FACE_DEND / FACE_D0) ** (1 / (FACE_N - 1))


def _face_plan():
    rnd = random.Random(11)
    cols, rows = 6, 8
    cw, ch = W / cols, H / rows
    cells = [(c, r) for c in range(cols) for r in range(rows)]
    rnd.shuffle(cells)
    faces = []
    t = FACE_T0
    for i, (cc, rr) in enumerate(cells[:FACE_N]):
        if i == 0:
            x, y, size, rot = W / 2, H / 2, 520, 0   # 처음엔 중앙에 얼굴 하나
        else:
            x = (cc + 0.5) * cw + rnd.uniform(-50, 50)
            y = (rr + 0.5) * ch + rnd.uniform(-50, 50)
            size = rnd.uniform(340, 460)
            rot = rnd.uniform(-12, 12)
        faces.append({"x": x, "y": y, "size": size, "rot": rot, "t_in": t})
        t += FACE_D0 * FACE_R ** i                # 간격이 점점 기하급수적으로 짧아짐
    return faces


FACES = _face_plan()
CUT_T = FACES[-1]["t_in"] + 0.05


def draw_face_wall(c, t):
    if t < FACE_T0 or t >= CUT_T:
        return
    for i, f in enumerate(FACES):
        if t < f["t_in"]:
            break
        nxt = FACES[i + 1]["t_in"] if i + 1 < len(FACES) else CUT_T
        pop = max(0.05, min(0.18, (nxt - f["t_in"]) * 0.8))
        s = ease_back((t - f["t_in"]) / pop)
        size = f["size"] * s
        if size < 12:
            continue
        at_center(c, scaled("face", w=size, rot=f["rot"]), f["x"], f["y"])


# ---------- 8. 부채 와이프 (14.2~15.5초) ----------

def draw_fan_wipe(c, t):
    if t < 14.2 or t >= 15.5:
        return
    rmax = math.hypot(W, H) + 10
    px, py = W, H
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    if t < 14.8:
        r = rmax * smooth((t - 14.2) / 0.6)
    else:
        r = rmax * (1 - smooth((t - 14.8) / 0.7))
    if r > 1:
        d.pieslice([px - r, py - r, px + r, py + r], 180, 270, fill=PAPER)
        c.alpha_composite(layer)


# ---------- 9. 얼굴 줄 (15.5~18.2초): 끝까지 계속 움직임 ----------

ROWS_T0, ROWS_T1 = 15.5, 18.2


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
        if t >= 17.8:
            s *= 1 - smooth((t - 17.8) / 0.4)   # 줄어들면서도 계속 흐름
        if s < 0.02:
            continue
        travel = direction * speed * (t - ROWS_T0)  # 멈추지 않음
        size = 300 * s
        for k in range(-1, 6):
            x = ((k * 300 + travel) % period) - 300 + 150
            at_center(c, scaled("face", w=size), x, y)


# ---------- 10. 로고 (18.4~25.0초, 천천히) ----------

def draw_logo(c, t):
    if t < 18.4:
        return
    u = t - 18.4
    a = smooth(u / 2.6)
    s = 0.94 + 0.06 * smooth(u / 6.6)
    at_center(c, faded(scaled("logo", w=760 * s), a), W / 2, H / 2)


def draw_sparkle_events(c, t):
    sparkles(c, t, 6.95, W / 2, H / 2, n=12, color=RED, life=0.7)
    sparkles(c, t, 9.6, W / 2, 1300, n=12, color=BROWN, life=0.6)
    sparkles(c, t, 13.9, W / 2, H / 2, n=14, color=RED, life=0.7)


def background(t):
    if 13.9 <= t < 14.2:
        return RED + (255,)
    if 14.9 <= t < 18.2:
        return SAGE
    return CREAM


def render(t):
    canvas = Image.new("RGBA", (W, H), background(t))
    draw_peek(canvas, t)
    draw_tail(canvas, t)
    draw_spin(canvas, t)
    draw_wave(canvas, t)
    draw_ledger(canvas, t)
    draw_nunggeum(canvas, t)
    draw_props(canvas, t)
    draw_face_wall(canvas, t)
    draw_fan_wipe(canvas, t)
    draw_rows(canvas, t)
    draw_logo(canvas, t)
    draw_sparkle_events(canvas, t)

    dx, dy = shake_offset(t)
    if dx or dy:
        moved = Image.new("RGBA", (W, H), background(t))
        moved.paste(canvas, (dx, dy))
        canvas = moved
    return canvas.convert("RGB")


# ---------- 실행 ----------

def snap(times):
    out = HERE / "qa"
    out.mkdir(exist_ok=True)
    for t in times:
        path = out / f"v6_t{float(t):05.2f}.png"
        render(float(t)).save(path)
        print("saved", path)


def video():
    n = int(round(DUR * FPS))
    final = HERE / "character_ad_v6.mp4"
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
