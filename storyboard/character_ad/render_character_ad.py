"""캐릭터 소개 홍보 영상 렌더러 (storyboard/character_intro_storyboard_v1.md 기준).

Pillow로 프레임을 그리고 imageio-ffmpeg로 MP4를 만든다. 자막·소리 없음.
시간 값으로만 그림을 정하므로 같은 입력이면 같은 영상이 나온다.

  python render_character_ad.py snap 1.0 4.5 ...   # 정지 화면 (qa/ 폴더)
  python render_character_ad.py video              # character_ad_v1.mp4

필요: Pillow, imageio-ffmpeg
"""
import math
import pathlib
import subprocess
import sys

from PIL import Image, ImageDraw, ImageEnhance
import imageio_ffmpeg

ROOT = pathlib.Path(__file__).resolve().parents[2]
SPR = ROOT / "brand/images/characters/sprites"
ITM = ROOT / "brand/images/items"
ROOM = ROOT / "brand/home/home_room_day_v2.webp"
HERE = pathlib.Path(__file__).resolve().parent

W, H, FPS, DUR = 1080, 1920, 30, 25.0
GROUND = 1550            # 발이 닿는 기준선 (화면 높이의 약 81%)
CHAR_H = 960             # 캐릭터 높이 = 화면 높이의 50%
BG = (246, 231, 210, 255)     # 크림 바탕
PAPER = (243, 220, 192, 255)  # 부채 면

IDLE = SPR / "harangi_pixel_idle_transparent.png"
WAVE = SPR / "harangi_pixel_wave_transparent.png"
FAN = SPR / "harangi_pixel_fan_transparent.png"
WALK = [SPR / f"harangi_pixel_walk_side_0{i}_transparent.png" for i in range(1, 5)]
LOOP = SPR / "harangi_walk_loop.png"
THINK = SPR / "harangi_pose_think_v1.webp"
PRAY = SPR / "harangi_pose_pray_v1.webp"
LOOK = SPR / "harangi_pose_look_v1.webp"
HANDKERCHIEF = ITM / "handkerchief_sprite_v1.png"
KEY = ITM / "key_sprite_v1.png"
LEDGER_CLOSED = ITM / "ledger_closed_sprite_v1.png"
LEDGER_OPEN = ITM / "ledger_sprite_v1.webp"
NUNGGEUM = ITM / "nunggeum_sprite_v1.png"


# ---------- 스프라이트 읽기 ----------

def _open(path, idx=0):
    im = Image.open(path)
    if getattr(im, "n_frames", 1) > 1:
        im.seek(idx % im.n_frames)
    return im.convert("RGBA")


def _alpha_box(path, idx=0):
    return _open(path, idx).getchannel("A").getbbox()


def _family_box(paths, frames=1):
    """같은 동작의 프레임끼리는 같은 자르기 영역을 써서 발 위치가 튀지 않게 한다."""
    boxes = []
    for p in paths:
        for i in range(frames):
            boxes.append(_alpha_box(p, i))
    x0 = min(b[0] for b in boxes)
    y0 = min(b[1] for b in boxes)
    x1 = max(b[2] for b in boxes)
    y1 = max(b[3] for b in boxes)
    return (x0, y0, x1, y1)


_WALK_BOX = _family_box(WALK)
_LOOP_BOX = _family_box([LOOP], frames=4)
_cache = {}


def sprite(path, idx=0, box=None):
    key = (str(path), idx, box)
    if key not in _cache:
        im = _open(path, idx)
        if box is None:
            box = im.getchannel("A").getbbox()
        _cache[key] = im.crop(box)
    return _cache[key]


def fit(img, h):
    h = max(1, int(round(h)))
    w = max(1, int(round(img.width * h / img.height)))
    return img.resize((w, h), Image.NEAREST)


def dim(img, f):
    if f >= 1:
        return img
    r, g, b, a = img.split()
    rgb = ImageEnhance.Brightness(Image.merge("RGB", (r, g, b))).enhance(f)
    r, g, b = rgb.split()
    return Image.merge("RGBA", (r, g, b, a))


# ---------- 그리기 ----------

def put(canvas, img, x, y):
    """img를 (x, y) 왼쪽 위에 올린다. 화면 밖으로 나가는 부분은 잘라 낸다."""
    x, y = int(round(x)), int(round(y))
    w, h = img.size
    sx0, sy0 = max(0, -x), max(0, -y)
    sx1, sy1 = min(w, W - x), min(h, H - y)
    if sx1 <= sx0 or sy1 <= sy0:
        return
    part = img if (sx0, sy0, sx1, sy1) == (0, 0, w, h) else img.crop((sx0, sy0, sx1, sy1))
    canvas.alpha_composite(part, (max(0, x), max(0, y)))


def char(canvas, img, cx, bottom, h=CHAR_H, flip=False, dim_f=1.0, rot=0):
    """발 기준선(bottom)과 가로 중심(cx)에 맞춰 스프라이트를 올린다."""
    img = fit(img, h)
    if flip:
        img = img.transpose(Image.FLIP_LEFT_RIGHT)
    if rot:
        img = img.rotate(rot, resample=Image.NEAREST, expand=True)
    img = dim(img, dim_f)
    put(canvas, img, cx - img.width / 2, bottom - img.height)


def center(canvas, img, cx, cy, h, rot=0):
    img = fit(img, h)
    if rot:
        img = img.rotate(rot, resample=Image.NEAREST, expand=True)
    put(canvas, img, cx - img.width / 2, cy - img.height / 2)


def smooth(p):
    p = min(max(p, 0.0), 1.0)
    return p * p * (3 - 2 * p)


def lerp(a, b, p):
    return a + (b - a) * p


def new_canvas():
    return Image.new("RGBA", (W, H), BG)


# 방 배경: 세로 화면에 맞게 가운데를 잘라 쓴다 (5초 이내, 어둡게 낮춤)
def _room_base():
    im = Image.open(ROOM).convert("RGB")
    s = H / im.height
    im = im.resize((int(im.width * s), H), Image.LANCZOS)
    x0 = (im.width - W) // 2
    im = im.crop((x0, 0, x0 + W, H))
    im = ImageEnhance.Brightness(im).enhance(0.85)
    return im.convert("RGBA")


_ROOM = None


def room_base():
    global _ROOM
    if _ROOM is None:
        _ROOM = _room_base()
    return _ROOM


# ---------- 장면 ----------

def scene1(c, u):
    """0~3초: 오른쪽 아래 구석에서 머리만 빼꼼."""
    h = CHAR_H
    img = sprite(IDLE)
    fw = fit(img, h).width
    cx = W - 0.25 * fw
    hidden = H + h * 0.2
    peek = H + h * 0.6
    if u < 0.6:
        b = lerp(hidden, peek, smooth(u / 0.6))
    elif u < 2.0:
        b = peek + 4 * math.sin(u * 6)  # 살짝 숨쉬듯 흔들림
    elif u < 2.6:
        b = lerp(peek, hidden, smooth((u - 2.0) / 0.6))
    else:
        return
    char(c, img, cx, b, h)


def scene2(c, u):
    """3~6초: 왼쪽에서 걸어 들어와 가운데에 선다 (걷기 4프레임)."""
    walk_end = 2.4
    if u < walk_end:
        p = u / walk_end
        cx = lerp(-0.2 * W, W / 2, p)
        idx = int(u * 6) % 4
        img = sprite(WALK[idx], 0, _WALK_BOX)
        char(c, img, cx, GROUND)
    else:
        char(c, sprite(IDLE), W / 2, GROUND)


def scene3(c, u):
    """6~10초: 같은 하랑이 3마리. 뒤의 두 마리는 어둡게, 앞은 손을 흔든다."""
    char(c, sprite(IDLE), 0.22 * W, 1480, h=700, dim_f=0.6)
    char(c, sprite(IDLE), 0.80 * W, 1490, h=640, dim_f=0.6)
    bob = 6 * math.sin(u * 2 * math.pi * 1.2)
    wave = sprite(WAVE)
    front_h = CHAR_H
    char(c, wave, W / 2, GROUND + bob, front_h)
    # 능금 한 알을 흔드는 쪽 앞발 위치에 올린다 (h=960 기준 좌표, 검수 snap으로 확인)
    center(c, sprite(NUNGGEUM), W / 2 + 125, GROUND + bob - 200, 170)


def scene4(c, u):
    """10~14초: 방 배경은 잠깐만(약 4초). 포즈 세 장이 주인공."""
    a = 1.0
    if u < 0.5:
        a = smooth(u / 0.5)
    elif u > 3.5:
        a = 1 - smooth((u - 3.5) / 0.5)
    room = room_base().copy()
    room.putalpha(Image.new("L", room.size, int(255 * a)))
    c.alpha_composite(room)
    if u < 0.5 or u > 3.5:
        pass
    if u < 1.3:
        img = sprite(THINK)
    elif u < 2.7:
        img = sprite(PRAY)
    else:
        img = sprite(LOOK)
    bob = 4 * math.sin(u * 2 * math.pi * 1.0)
    char(c, img, W / 2, GROUND + bob, h=CHAR_H)


def scene5(c, u):
    """14~16초: 부채 와이프. 부채 면이 오른쪽 아래 모서리에서 펼쳐져 화면을 덮고, 걷힌다."""
    rmax = math.hypot(W, H) + 10
    px, py = W, H
    if u < 0.6:
        swing = 15 * math.sin(u * 2 * math.pi * 2 / 0.6)
        h = 260 * smooth(u / 0.3)
        center(c, sprite(FAN), px, py, h, rot=swing)
        return
    if u < 1.4:
        p = smooth((u - 0.6) / 0.8)
        r = rmax * p
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(layer).pieslice([px - r, py - r, px + r, py + r], 180, 270, fill=PAPER)
        c.alpha_composite(layer)
        center(c, sprite(FAN), px, py, 260 + 500 * p)
        return
    if u < 2.0:
        p = smooth((u - 1.4) / 0.6)
        r = rmax * (1 - p)
        if r > 1:
            layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            ImageDraw.Draw(layer).pieslice([px - r, py - r, px + r, py + r], 180, 270, fill=PAPER)
            c.alpha_composite(layer)


def scene6(c, v):
    """16~21초: 손수건 → 열쇠 → 장부 (소품 3개). 자막 없음."""
    char(c, sprite(IDLE), 280, GROUND, h=900)
    cx = 700
    if v < 2.0:
        grow = smooth(v / 0.4)
        hk = sprite(HANDKERCHIEF)
        if v > 1.5:
            grow = 1 - smooth((v - 1.5) / 0.5)
        if grow > 0.01:
            center(c, hk, cx, 1000, 300 * grow)
    elif v < 3.4:
        # 열쇠가 펼친 손수건 자리에서 나온다, 이어서 돌아간다
        p_in = smooth((v - 2.0) / 0.4)
        turn = 90 * smooth((v - 2.6) / 0.8) if v > 2.6 else 0
        center(c, sprite(KEY), cx, 1000, 600 * p_in, rot=turn)
    elif v < 4.0:
        p = smooth((v - 3.4) / 0.4)
        if v < 3.8:
            center(c, sprite(KEY), cx, 1000, 600 * (1 - p), rot=90)
        center(c, sprite(LEDGER_CLOSED), cx, 1000, 560 * p)
    else:
        center(c, sprite(LEDGER_OPEN), cx, 1000, 640)


def scene7(c, v):
    """21~25초: 같은 걷기 스프라이트 3마리가 줄지어 오른쪽으로 나간다. 글자·로고 없음."""
    speed_end = 3.6
    for lag, h, bottom, dim_f in ((0.0, 900, GROUND, 1.0), (0.25, 680, 1490, 0.8), (0.5, 520, 1450, 0.6)):
        u = v - lag
        if u < 0 or u > speed_end:
            continue
        p = u / speed_end
        cx = lerp(-0.2 * W, 1.2 * W, p)
        idx = int(u * 6) % 4
        img = sprite(LOOP, idx, _LOOP_BOX)
        char(c, img, cx, bottom, h=h, dim_f=dim_f)


def render(t):
    c = new_canvas()
    if t < 3.0:
        scene1(c, t)
    elif t < 6.0:
        scene2(c, t - 3.0)
    elif t < 10.0:
        scene3(c, t - 6.0)
    elif t < 14.0:
        scene4(c, t - 10.0)
    elif t < 16.0:
        scene5(c, t - 14.0)
    elif t < 21.0:
        scene6(c, t - 16.0)
    else:
        scene7(c, t - 21.0)
    return c.convert("RGB")


# ---------- 실행 ----------

def snap(times):
    out = HERE / "qa"
    out.mkdir(exist_ok=True)
    for t in times:
        render(float(t)).save(out / f"t{float(t):05.2f}.png")
        print("saved", out / f"t{float(t):05.2f}.png")


def video():
    n = int(round(DUR * FPS))
    final = HERE / "character_ad_v1.mp4"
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
