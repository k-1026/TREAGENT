"""캐릭터 소개 홍보 영상 v3 렌더러 (storyboard/character_intro_storyboard_v3.md 기준).

0~3초: 오른쪽 아래 구석에서 얼굴이 크게 빼꼼했다가 들어감
2.9~5.9초: 왼쪽 아래 구석에서 꼬리가 나와 흔들림
5.9~7.9초: 속도선 위로 하랑이가 걸어와 손을 흔듦
7.9~14.1초: 얼굴 그림이 점점 빨라지며 늘어나 화면을 꽉 채움 → 붉은 컷
14.35~18.4초: 장부가 펼쳐지고 도장이 한 칸씩 찍힘
18.4~22.7초: 부채 와이프 → 얼굴 줄 흐름 → 얼굴이 빠짐
23.0~25.0초: 로고가 천천히 나타나며 끝 (dev/app/assets/title_logo.webp)

자막 없음, 소리 없음.

  python render_character_ad_v3.py snap 1.0 4.5 ...   # 정지 화면 (qa/ 폴더)
  python render_character_ad_v3.py video              # character_ad_v3.mp4

필요: Pillow, imageio-ffmpeg
"""
import math
import pathlib
import random
import subprocess
import sys

from PIL import Image, ImageDraw, ImageEnhance
import imageio_ffmpeg

ROOT = pathlib.Path(__file__).resolve().parents[2]
SPR = ROOT / "brand/images/characters/sprites"
ITM = ROOT / "brand/images/items"
UI = ROOT / "brand/images/characters/ui"
ROOM = ROOT / "brand/home/home_room_day_v2.webp"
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
IDLE = SPR / "harangi_pixel_idle_transparent.png"
WAVE = SPR / "harangi_pixel_wave_transparent.png"
FAN = SPR / "harangi_pixel_fan_transparent.png"
TAIL_SHEET = SPR / "harangi_tail_sprite_v1.webp"
WALK = [SPR / f"harangi_pixel_walk_side_0{i}_transparent.png" for i in range(1, 5)]
LEDGER_OPEN = ITM / "ledger_sprite_v1.webp"
STAMP = ITM / "stamp_nungeum.webp"


# ---------- 자산 ----------

def _open(path, idx=0):
    im = Image.open(path)
    if getattr(im, "n_frames", 1) > 1:
        im.seek(idx % im.n_frames)
    return im.convert("RGBA")


def _load(path, idx=0, box=None):
    im = _open(path, idx)
    if box is None:
        box = im.getchannel("A").getbbox()
    return im.crop(box)


def _union_box(imgs):
    boxes = [im.getchannel("A").getbbox() for im in imgs]
    return (min(b[0] for b in boxes), min(b[1] for b in boxes),
            max(b[2] for b in boxes), max(b[3] for b in boxes))


def _tail_frames():
    sheet = _open(TAIL_SHEET)
    cells = [sheet.crop((i * 667, 0, i * 667 + 667, 667)) for i in range(3)]
    box = _union_box(cells)
    return [c.crop(box) for c in cells]


def _walk_frames():
    raw = [_open(p) for p in WALK]
    box = _union_box(raw)
    return [r.crop(box) for r in raw]


ASSET = {
    "face": _load(FACE),
    "idle": _load(IDLE),
    "wave": _load(WAVE),
    "fan": _load(FAN),
    "ledger": _load(LEDGER_OPEN),
    "stamp": _load(STAMP),
    "logo": _load(LOGO),
}
TAIL = _tail_frames()
WALK_IMG = _walk_frames()

_scaled = {}


def scaled(name, h=None, w=None, rot=0, src=None):
    """이름별로 크기·회전을 캐시한다. 픽셀 그림이라 최근접 이웃으로 줄이고 늘린다."""
    base = src if src is not None else ASSET[name]
    if h is not None:
        h = max(2, int(round(h / 4) * 4))
        w = max(2, int(round(base.width * h / base.height)))
    else:
        w = max(2, int(round(w / 4) * 4))
        h = max(2, int(round(base.height * w / base.width)))
    key = (name, w, h, int(round(rot)))
    if key not in _scaled:
        img = base.resize((w, h), Image.LANCZOS if name == "logo" else Image.NEAREST)
        if rot:
            img = img.rotate(rot, resample=Image.NEAREST, expand=True)
        _scaled[key] = img
    return _scaled[key]


def dimmed(img, f):
    r, g, b, a = img.split()
    rgb = ImageEnhance.Brightness(Image.merge("RGB", (r, g, b))).enhance(f)
    r, g, b = rgb.split()
    return Image.merge("RGBA", (r, g, b, a))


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


# 화면 흔들림: (시작 시각, 세기)
SHAKES = [(0.7, 8), (7.9, 6), (15.0, 6), (15.6, 6), (16.2, 6), (16.8, 14), (23.0, 8)]


def shake_offset(t):
    dx = dy = 0.0
    for t0, amp in SHAKES:
        if t0 <= t < t0 + 0.45:
            a = amp * math.exp(-(t - t0) / 0.12)
            dx += a * math.sin(t * 97.0 + t0)
            dy += a * math.cos(t * 71.0 + t0)
    return int(dx), int(dy)


# 픽셀 반짝임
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


# ---------- 1. 구석에서 45도로 휙 나왔다 쏙 들어감 (0~1.65초) ----------

PEEK_H = 1000
PEEK_EXIT = 1.65


def draw_peek(c, t):
    if t >= PEEK_EXIT:
        return
    fw = scaled("idle", h=PEEK_H).width
    px = W - 0.22 * fw          # 발 기준선 가로 위치 (모서리 쪽)
    py = H + PEEK_H * 0.45      # 머리와 위쪽 몸이 보이는 높이
    back = PEEK_H * 0.55        # 45도 대각선으로 빠지는 거리
    d = back * 0.7071           # x와 y 각각 이동량
    if t < 0.2:
        s = 1 - (1 - (t / 0.2)) ** 3          # 휙: 빠르게 나옴 (1 → 0)
    elif t < 1.4:
        s = 0.0
    else:
        s = (min((t - 1.4) / 0.25, 1.0)) ** 3  # 쏙: 빠르게 들어감 (0 → 1)
    bob = 4 * math.sin(t * 6) if 0.2 <= t < 1.4 else 0
    x = px + d * s
    y = py + d * s + bob
    at_feet(c, scaled("idle", h=PEEK_H), x, y)


# ---------- 2. 꼬리: 몸은 화면 밖, 뿌리 기준으로 살랑살랑 (2.0~5.6초) ----------

TAIL_H = 900
TAIL_T0, TAIL_T1 = 2.0, 5.6
_TAIL_BASE = {}


def _tail_base(fr):
    """꼬리 뿌리(가장 아래 불투명 줄의 가운데)를 원본 셀 좌표로 찾는다."""
    if fr not in _TAIL_BASE:
        img = TAIL[fr]
        a = img.getchannel("A")
        y = a.getbbox()[3] - 1
        x0, _, x1, _ = a.crop((0, y, img.width, y + 1)).getbbox()
        _TAIL_BASE[fr] = ((x0 + x1) / 2, y)
    return _TAIL_BASE[fr]


def draw_tail(c, t):
    """왼쪽 아래 모서리에서 45도 대각선으로 꼬리가 나온다. 뿌리는 화면 밖에 둔다."""
    if t < TAIL_T0 or t >= TAIL_T1:
        return
    fr = [0, 1, 2, 1][int((t - TAIL_T0) * 3) % 4]
    img = scaled(f"tail{fr}", h=TAIL_H, src=TAIL[fr])
    tw, th = img.size
    k = TAIL_H / TAIL[fr].height
    bx, by = _tail_base(fr)
    bx, by = bx * k, by * k
    pad = Image.new("RGBA", (2 * tw, 2 * th), (0, 0, 0, 0))
    pad.paste(img, (int(round(tw - bx)), int(round(th - by))))  # 뿌리를 pad 가운데로
    # 원본은 뿌리가 아래를 향함. 45도 대각선(오른쪽 위)으로 눕히고 살랑살랑 흔든다
    ang = -45 + 10 * math.sin(2 * math.pi * (t - TAIL_T0) / 1.1)
    pad = pad.rotate(ang, resample=Image.NEAREST, center=(tw, th))
    # 뿌리 위치: 모서리 밖(왼쪽 아래). 들어올 때와 나갈 때는 대각선을 따라 밀려난다
    away = 0.0
    if t < TAIL_T0 + 0.6:
        away = 1 - smooth((t - TAIL_T0) / 0.6)
    elif t > TAIL_T1 - 0.5:
        away = smooth((t - (TAIL_T1 - 0.5)) / 0.5)
    shift = 380 * away
    px = -120 - 0.7071 * shift
    py = H + 120 + 0.7071 * shift
    put(c, pad, px - tw, py - th)


# ---------- 3. 걸어옴 (5.9~7.9초) ----------

def draw_walk(c, t):
    if t < 5.9 or t >= 7.9:
        return
    u = t - 5.9
    rnd = random.Random(5)
    d = ImageDraw.Draw(c)
    if u < 2.0:
        for _ in range(14):
            y = rnd.uniform(500, 1500)
            length = rnd.uniform(140, 320)
            x0 = (rnd.uniform(0, W + 400) - 900 * u) % (W + 400) - 200
            if x0 + length < 0 or x0 > W:
                continue
            d.rectangle([x0, y, x0 + length, y + 10], fill=BROWN)
    if u < 1.6:
        cx = lerp(-0.2 * W, W / 2, u / 1.6)
        idx = int(u * 6) % 4
        at_feet(c, scaled(f"walk{idx}", h=960, src=WALK_IMG[idx]), cx, GROUND)
    else:
        s = ease_back((u - 1.6) / 0.4)
        if s > 0.02:
            at_feet(c, scaled("wave", h=960 * s), W / 2, GROUND)


# ---------- 4. 얼굴이 늘어나 화면을 채움 (7.9~14.13초) ----------

FACE_T0 = 7.9
FACE_N = 60
FACE_D0 = 0.25
FACE_R = (0.03 / 0.25) ** (1 / (FACE_N - 1))


def _face_plan():
    rnd = random.Random(11)
    cols, rows = 6, 10
    cw, ch = W / cols, H / rows
    cells = [(c, r) for c in range(cols) for r in range(rows)]
    rnd.shuffle(cells)
    faces = []
    t = FACE_T0
    for i, (cc, rr) in enumerate(cells[:FACE_N]):
        d = FACE_D0 * FACE_R ** i
        faces.append({
            "x": (cc + 0.5) * cw + rnd.uniform(-50, 50),
            "y": (rr + 0.5) * ch + rnd.uniform(-50, 50),
            "size": rnd.uniform(300, 430),
            "rot": rnd.uniform(-12, 12),
            "t_in": t,
            "pop": max(0.06, min(0.25, d * 1.5)),
        })
        t += d
    return faces


FACES = _face_plan()
FACE_END = FACES[-1]["t_in"] + 0.1
CUT_T = FACE_END + 0.02  # 붉은 컷 시작


def draw_face_wall(c, t):
    if t < FACE_T0 or t >= CUT_T:
        return
    for i, f in enumerate(FACES):
        if t < f["t_in"]:
            break
        s = ease_back((t - f["t_in"]) / f["pop"])
        size = f["size"] * s
        if size < 12:
            continue
        img = scaled("face", w=size, rot=f["rot"])
        at_center(c, img, f["x"], f["y"])


# ---------- 5. 붉은 컷 → 장부 도장 (CUT_T~18.4초) ----------

LEDGER_T0 = CUT_T + 0.25
STAMP_SPOTS = [(-190, -70, 15.0), (170, -70, 15.6), (-190, 150, 16.2), (170, 150, 16.8)]


def draw_ledger(c, t):
    if t < LEDGER_T0 or t >= 18.4:
        return
    u = t - LEDGER_T0
    s = ease_back(u / 0.35)
    if s < 0.05:
        return
    book = scaled("ledger", h=1000 * s)
    at_center(c, book, W / 2, H / 2)
    for dx, dy, t_stamp in STAMP_SPOTS:
        if t < t_stamp:
            continue
        k = 1.6 - 0.6 * smooth((t - t_stamp) / 0.15)
        st = scaled("stamp", h=300 * k)
        at_center(c, st, W / 2 + dx, H / 2 + dy)


# ---------- 6. 부채 와이프 (18.4~19.7초) ----------

def draw_fan_wipe(c, t):
    if t < 18.4 or t >= 19.7:
        return
    rmax = math.hypot(W, H) + 10
    px, py = W, H
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    if t < 19.0:
        p = smooth((t - 18.4) / 0.6)
        r = rmax * p
        d.pieslice([px - r, py - r, px + r, py + r], 180, 270, fill=PAPER)
        c.alpha_composite(layer)
        at_center(c, scaled("fan", h=260 + 500 * p), px, py)
    else:
        r = rmax * (1 - smooth((t - 19.0) / 0.7))
        if r > 1:
            d.pieslice([px - r, py - r, px + r, py + r], 180, 270, fill=PAPER)
            c.alpha_composite(layer)


# ---------- 7. 얼굴 줄 흐름 (19.7~22.7초) ----------

def draw_rows(c, t):
    if t < 19.7 or t >= 22.7:
        return
    speed = 260
    period = 5 * 300
    for r in range(5):
        y = 190 + r * 380
        direction = 1 if r % 2 == 0 else -1
        t_row = 19.7 + r * 0.1
        if t < t_row:
            continue
        s = ease_back((t - t_row) / 0.3)
        if t >= 22.2:
            s *= 1 - smooth((t - 22.2) / 0.5)
        if s < 0.02:
            continue
        travel = direction * speed * min(t - 19.7, 22.2 - 19.7)
        size = 300 * s
        for k in range(-1, 6):
            x = ((k * 300 + travel) % period) - 300 + 150
            at_center(c, scaled("face", w=size), x, y)


# ---------- 8. 로고 (23.0~25.0초, 천천히) ----------

def draw_logo(c, t):
    if t < 23.0:
        return
    u = t - 23.0
    a = smooth(u / 1.8)
    s = 0.96 + 0.04 * smooth(u / 2.0)
    img = scaled("logo", w=760 * s)
    at_center(c, faded(img, a), W / 2, H / 2)


def draw_sparkle_events(c, t):
    sparkles(c, t, 0.7, W - 0.22 * 300, H - 300, n=10, color=RED, life=0.6)
    sparkles(c, t, 7.9, W / 2, H / 2, n=14, color=RED, life=0.7)
    sparkles(c, t, 16.8, W / 2, 1100, n=14, color=BROWN, life=0.6)
    sparkles(c, t, 23.0, W / 2, H / 2, n=12, color=RED, life=0.8)


def background(t):
    if CUT_T <= t < LEDGER_T0:
        return RED + (255,)
    if 19.4 <= t < 23.0:
        return SAGE
    return CREAM


def render(t):
    canvas = Image.new("RGBA", (W, H), background(t))
    draw_peek(canvas, t)
    draw_tail(canvas, t)
    draw_walk(canvas, t)
    draw_face_wall(canvas, t)
    draw_ledger(canvas, t)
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
        path = out / f"v3_t{float(t):05.2f}.png"
        render(float(t)).save(path)
        print("saved", path)


def video():
    n = int(round(DUR * FPS))
    final = HERE / "character_ad_v3.mp4"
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
