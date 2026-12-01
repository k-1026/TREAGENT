"""캐릭터 소개 홍보 영상 v2 렌더러 (storyboard/character_intro_storyboard_v2.md 기준).

얼굴 그림이 하나씩 늘어나 화면을 채우는 것이 중심. 그 밖에 하랑이 걷기·포즈, 소품 스티커,
도장 쿵, 부채 와이프, 얼굴 행 슬라이드, 화면 흔들림, 색 번쩍임, 속도선을 쓴다. 자막·소리 없음.

  python render_character_ad_v2.py snap 1.0 4.5 ...   # 정지 화면 (qa/ 폴더)
  python render_character_ad_v2.py video              # character_ad_v2.mp4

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
HERE = pathlib.Path(__file__).resolve().parent

W, H, FPS, DUR = 1080, 1920, 30, 25.0
GROUND = 1550
CHAR_H = 960
CREAM = (246, 231, 210, 255)
SAGE = (226, 234, 206, 255)
PAPER = (243, 220, 192, 255)
RED = (208, 58, 47)
BROWN = (91, 42, 34)

FACE = UI / "harangi_face.webp"
IDLE = SPR / "harangi_pixel_idle_transparent.png"
WAVE = SPR / "harangi_pixel_wave_transparent.png"
FAN = SPR / "harangi_pixel_fan_transparent.png"
WALK = [SPR / f"harangi_pixel_walk_side_0{i}_transparent.png" for i in range(1, 5)]
THINK = SPR / "harangi_pose_think_v1.webp"
PRAY = SPR / "harangi_pose_pray_v1.webp"
LOOK = SPR / "harangi_pose_look_v1.webp"
HANDKERCHIEF = ITM / "handkerchief_sprite_v1.png"
KEY = ITM / "key_sprite_v1.png"
LEDGER_OPEN = ITM / "ledger_sprite_v1.webp"
NUNGGEUM = ITM / "nunggeum_sprite_v1.png"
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


def _union_box(paths):
    boxes = [_open(p).getchannel("A").getbbox() for p in paths]
    return (min(b[0] for b in boxes), min(b[1] for b in boxes),
            max(b[2] for b in boxes), max(b[3] for b in boxes))


_WALK_BOX = _union_box(WALK)
ASSET = {
    "face": _load(FACE),
    "idle": _load(IDLE),
    "wave": _load(WAVE),
    "fan": _load(FAN),
    "think": _load(THINK),
    "pray": _load(PRAY),
    "look": _load(LOOK),
    "handkerchief": _load(HANDKERCHIEF),
    "key": _load(KEY),
    "ledger_open": _load(LEDGER_OPEN),
    "nunggeum": _load(NUNGGEUM),
    "stamp": _load(STAMP),
}
WALK_IMG = [_load(p, 0, _WALK_BOX) for p in WALK]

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
        img = base.resize((w, h), Image.NEAREST)
        if rot:
            img = img.rotate(rot, resample=Image.NEAREST, expand=True)
        _scaled[key] = img
    return _scaled[key]


def dimmed(img, f):
    r, g, b, a = img.split()
    rgb = ImageEnhance.Brightness(Image.merge("RGB", (r, g, b))).enhance(f)
    r, g, b = rgb.split()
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
SHAKES = [(0.2, 8), (6.5, 10), (16.85, 22), (23.0, 16)]
# 번쩍임: (시작 시각, 색, 세기, 지속)
FLASHES = [(6.5, (255, 255, 255), 0.4, 0.3), (16.85, RED, 0.35, 0.35), (23.0, (255, 255, 255), 0.35, 0.25)]


def shake_offset(t):
    dx = dy = 0.0
    for t0, amp in SHAKES:
        if t0 <= t < t0 + 0.45:
            a = amp * math.exp(-(t - t0) / 0.12)
            dx += a * math.sin(t * 97.0 + t0)
            dy += a * math.cos(t * 71.0 + t0)
    return int(dx), int(dy)


# 작은 픽셀 반짝임: 이벤트마다 고정된 난수로 흩어진다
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
        d.rectangle([x, y, x + size, y + size], fill=color + (alpha,))


# ---------- 얼굴 벽 (핵심) ----------

def _face_plan():
    """얼굴 목록. 첫 얼굴은 가운데에서 먼저 뜨고, 나머지는 격자에 흩뿌린다."""
    rnd = random.Random(11)
    faces = [{"x": W / 2, "y": H / 2, "size": 520, "rot": 0, "t_in": 0.2, "phase": 0.0}]
    cols, rows = 6, 8
    cw, ch = W / cols, H / rows
    cells = [(c, r) for c in range(cols) for r in range(rows)]
    rnd.shuffle(cells)
    n = len(cells)
    for i, (c, r) in enumerate(cells):
        t_in = 1.2 + 4.8 * (i / n) ** 0.85
        faces.append({
            "x": (c + 0.5) * cw + rnd.uniform(-60, 60),
            "y": (r + 0.5) * ch + rnd.uniform(-60, 60),
            "size": rnd.uniform(300, 430),
            "rot": rnd.uniform(-12, 12),
            "t_in": t_in,
            "phase": rnd.uniform(0, 2 * math.pi),
        })
    return faces


FACES = _face_plan()


def draw_face_wall(c, t):
    for i, f in enumerate(FACES):
        if t < f["t_in"]:
            continue
        s = ease_back((t - f["t_in"]) / 0.35)
        size = f["size"] * s
        if t >= 6.5:
            size *= 1 - smooth((t - 7.5 - i * 0.008) / 0.5)
        if size < 12:
            continue
        y = f["y"]
        if 6.5 <= t < 7.5:
            y += 10 * math.sin(2 * math.pi * 2 * (t - 6.5) + f["phase"])
        img = scaled("face", w=size, rot=f["rot"])
        at_center(c, img, f["x"], y)


# ---------- 장면 ----------

def draw_walk_and_speed(c, t):
    """8.5~10.8초: 속도선 위로 하랑이가 걸어온다."""
    u = t - 8.5
    if u < 0 or u >= 2.7:
        return
    rnd = random.Random(5)
    d = ImageDraw.Draw(c)
    for k in range(14):
        y = rnd.uniform(500, 1500)
        length = rnd.uniform(140, 320)
        x0 = (rnd.uniform(0, W + 400) - 900 * u) % (W + 400) - 200
        if x0 + length < 0 or x0 > W:
            continue
        d.rectangle([x0, y, x0 + length, y + 10], fill=BROWN)
    if u < 2.3:
        cx = lerp(-0.2 * W, W / 2, u / 2.3)
        idx = int(u * 6) % 4
        img = scaled(f"walk{idx}", h=CHAR_H, src=WALK_IMG[idx])
        at_feet(c, img, cx, GROUND)
    elif u < 2.7:
        # 멈춘 뒤 손을 흔들며 등장
        s = ease_back((u - 2.3) / 0.4)
        img = scaled("wave", h=CHAR_H * s) if s > 0.02 else None
        if img is not None:
            at_feet(c, img, W / 2, GROUND)


def draw_room_poses(c, t):
    """11.5~14.5초: 방 배경 3초 + 포즈 세 장."""
    if t < 11.5 or t >= 14.5:
        return
    u = t - 11.5
    a = 1.0
    if u < 0.5:
        a = smooth(u / 0.5)
    elif u > 2.5:
        a = 1 - smooth((u - 2.5) / 0.5)
    room = room_base().copy()
    room.putalpha(Image.new("L", room.size, int(255 * a)))
    c.alpha_composite(room)
    if u < 1.0:
        name, local = "think", u
    elif u < 2.0:
        name, local = "pray", u - 1.0
    else:
        name, local = "look", u - 2.0
    s = ease_back(local / 0.3)
    bob = 4 * math.sin(u * 2 * math.pi)
    img = scaled(name, h=CHAR_H * max(s, 0.01))
    at_feet(c, img, W / 2, GROUND + bob)


_ROOM = None


def room_base():
    global _ROOM
    if _ROOM is None:
        im = Image.open(ROOM).convert("RGB")
        s = H / im.height
        im = im.resize((int(im.width * s), H), Image.LANCZOS)
        x0 = (im.width - W) // 2
        im = ImageEnhance.Brightness(im.crop((x0, 0, x0 + W, H))).enhance(0.85)
        _ROOM = im.convert("RGBA")
    return _ROOM


# 소품 스티커 (14.5~16.6초): 가운데를 둘러싸듯 튀어나온다
ITEMS = [
    ("handkerchief", 380, -8, 300, 640),
    ("key", 440, 10, 790, 600),
    ("ledger_open", 420, -4, 540, 1150),
    ("nunggeum", 300, -12, 240, 1290),
    ("fan", 380, 14, 840, 1300),
]


def draw_items(c, t):
    if t < 14.5 or t >= 16.6:
        return
    for k, (name, size, rot, x, y) in enumerate(ITEMS):
        t_in = 14.5 + k * 0.25
        if t < t_in:
            continue
        s = ease_back((t - t_in) / 0.3)
        if s < 0.02:
            continue
        img = scaled(name, h=size * s, rot=rot)
        at_center(c, img, x, y)


def draw_stamp(c, t):
    """16.5~18.0초: 도장이 위에서 떨어져 쿵 찍힌다."""
    if t < 16.5 or t >= 18.0:
        return
    u = t - 16.5
    if u < 0.35:
        p = (u / 0.35) ** 2
        y = lerp(-600, H / 2, p)
    else:
        y = H / 2
    size = 640
    img = scaled("stamp", h=size)
    at_center(c, img, W / 2, y)


def draw_fan_wipe(c, t):
    """18.0~19.4초: 부채 면이 모서리에서 펼쳐져 화면을 덮고, 걷힌다. 걷힌 자리는 세이지 바탕."""
    if t < 18.0 or t >= 19.4:
        return
    rmax = math.hypot(W, H) + 10
    px, py = W, H
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    if t < 18.7:
        r = rmax * smooth((t - 18.0) / 0.7)
        d.pieslice([px - r, py - r, px + r, py + r], 180, 270, fill=PAPER)
        c.alpha_composite(layer)
        center_img = scaled("fan", h=260 + 500 * smooth((t - 18.0) / 0.7))
        at_center(c, center_img, px, py)
    else:
        r = rmax * (1 - smooth((t - 18.7) / 0.7))
        if r > 1:
            d.pieslice([px - r, py - r, px + r, py + r], 180, 270, fill=PAPER)
            c.alpha_composite(layer)


def draw_rows(c, t):
    """19.6~23.0초: 얼굴 다섯 줄이 번갈아 흘러 화면을 채운다. 멈추면서 줄어든다."""
    if t < 19.6 or t >= 23.0:
        return
    speed = 260
    period = 5 * 300
    for r in range(5):
        y = 190 + r * 380
        direction = 1 if r % 2 == 0 else -1
        t_row = 19.6 + r * 0.1
        if t < t_row:
            continue
        s = ease_back((t - t_row) / 0.3)
        if t >= 22.5:
            s *= 1 - smooth((t - 22.5) / 0.5)
        if s < 0.02:
            continue
        travel = direction * speed * min(t - 19.6, 22.5 - 19.6)
        size = 300 * s
        for k in range(-1, 6):
            x = ((k * 300 + travel) % period) - 300 + 150
            at_center(c, scaled("face", w=size), x, y)


def draw_final_face(c, t):
    """23.0~25.0초: 얼굴 하나가 크게 떨어지듯 들어와 남는다."""
    if t < 23.0:
        return
    u = t - 23.0
    s = ease_back(u / 0.4)
    bob = 8 * math.sin(u * 2 * math.pi * 0.8) * clamp(u / 0.8)
    img = scaled("face", w=760 * s)
    at_center(c, img, W / 2, H / 2 + bob)


def draw_sparkles(c, t):
    sparkles(c, t, 0.2, W / 2, H / 2, n=12, color=RED, life=0.7)
    sparkles(c, t, 6.5, W / 2, H / 2, n=18, color=RED, life=0.8)
    sparkles(c, t, 16.85, W / 2, 1100, n=16, color=BROWN, life=0.7)
    sparkles(c, t, 23.0, W / 2, H / 2, n=14, color=RED, life=0.8)


def render(t):
    bg = SAGE if 19.4 <= t < 23.0 else CREAM
    canvas = Image.new("RGBA", (W, H), bg)
    draw_room_poses(canvas, t)
    draw_face_wall(canvas, t)
    draw_walk_and_speed(canvas, t)
    draw_items(canvas, t)
    draw_stamp(canvas, t)
    draw_fan_wipe(canvas, t)
    draw_rows(canvas, t)
    draw_final_face(canvas, t)
    draw_sparkles(canvas, t)

    dx, dy = shake_offset(t)
    if dx or dy:
        moved = Image.new("RGBA", (W, H), bg)
        moved.paste(canvas, (dx, dy))
        canvas = moved

    for t0, color, amp, life in FLASHES:
        if t0 <= t < t0 + life:
            a = amp * (1 - (t - t0) / life)
            overlay = Image.new("RGBA", (W, H), color + (int(255 * a),))
            canvas.alpha_composite(overlay)

    return canvas.convert("RGB")


# ---------- 실행 ----------

def snap(times):
    out = HERE / "qa"
    out.mkdir(exist_ok=True)
    for t in times:
        path = out / f"v2_t{float(t):05.2f}.png"
        render(float(t)).save(path)
        print("saved", path)


def video():
    n = int(round(DUR * FPS))
    final = HERE / "character_ad_v2.mp4"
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
