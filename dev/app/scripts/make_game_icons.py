"""
[make_game_icons.py] 게임 주머니(/games) 목록 아이콘 6개를 만든다.

- 새 그림을 그리지 않고, 앱에 이미 있는 그림(하랑이 표정 시트, 스티커, 아이템, 계단 배경)을
  각 게임 판의 모습(색, 블록, 계단, 구멍, 타일, 카드)대로 한 칸에 합성한다.
- 결과: dev/app/assets/games/game_icon_<게임 id>_v1.png (192×192, 목록에서는 48×48로 줄여 보임)
- 실행: python dev/app/scripts/make_game_icons.py  (Pillow, numpy 필요)
- 구도와 바탕색은 2026-12-02 사용자 요청으로 정했다. 팀 확인 전 [확인 필요].
"""
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance

APP = Path(__file__).resolve().parents[1]
A = APP / 'assets'
OUT = A / 'games'
S = 192

# lib/theme.ts COLOR와 같은 값
INK = '#5b2a22'; RED = '#d03a2f'; BEAM = '#a85a24'; PAPER = '#fffaf1'; CREAM2 = '#f3dfc0'
PIT = '#2b120e'  # 테트리스 판·두더지 구멍 안 (games/mole/board.tsx PIT)


def load(name):
    im = Image.open(A / name).convert('RGBA')
    return im.crop(im.getbbox())


def fit_h(im, h):
    return im.resize((round(im.width * h / im.height), h), Image.LANCZOS)


# 표정 시트에서 얼굴 자르기 (games/shared/hara_face.tsx의 CROP 값과 같다)
SHEET = Image.open(A / 'harangi_expressions.webp').convert('RGBA')
XS = {'laugh': 0.064, 'normal': 0.378, 'surprise': 0.692}


def face(mood, bust=False):
    W, H = SHEET.size
    x0, y0 = int(XS[mood] * W), int(0.045 * H)
    cw = int(0.24 * W)
    ch = int(0.905 * H) if bust else cw  # bust = 배까지 나온 상반신
    return SHEET.crop((x0, y0, x0 + cw, y0 + ch))


def normal_face():
    """기본 얼굴: 표정 시트 대신 단독 그림 (games/shared/hara_face.tsx의 기본 표정과 같은 그림, 2026-12-02 사용자 결정)"""
    return Image.open(A / 'harangi_face_v2.webp').convert('RGBA')


def clean_sticker(name):
    """스티커의 바깥 흰 테두리·회색 그림자 선과, 손 흔드는 스티커의 손 옆 주황 표시 선을 지운다.
    바깥쪽부터 밝은 칸만 지워 나가므로 검은 외곽선 안쪽(하랑이 몸)은 건드리지 않는다."""
    im = Image.open(A / name).convert('RGBA'); px = im.load()
    W, H = im.size
    for y in range(int(H * 0.6)):  # 손 옆 주황 표시 선 (왼쪽 위 20% 구역만)
        for x in range(int(W * 0.2)):
            r, g, b, a = px[x, y]
            if a and r > 170 and g > 90 and r - b > 50 and g > r * 0.45:
                px[x, y] = (0, 0, 0, 0)
    q = deque([(x, 0) for x in range(W)] + [(x, H - 1) for x in range(W)] +
              [(0, y) for y in range(H)] + [(W - 1, y) for y in range(H)])
    seen = set()
    while q:
        x, y = q.popleft()
        if (x, y) in seen or not (0 <= x < W and 0 <= y < H):
            continue
        seen.add((x, y))
        r, g, b, a = px[x, y]
        light = a < 20 or (min(r, g, b) > 140 and max(r, g, b) - min(r, g, b) < 40) \
            or (x < W * 0.2 and y < H * 0.6 and min(r, g, b) > 120 and r - b > 30)
        if light:
            px[x, y] = (0, 0, 0, 0)
            q.extend([(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)])
    return im.crop(im.getbbox())


def perspective(src, dst):
    """원근 변환 계수 (Image.PERSPECTIVE용, dst 점 → src 점)"""
    a, b = [], []
    for (x, y), (u, v) in zip(dst, src):
        a.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.append(u)
        a.append([0, 0, 0, x, y, 1, -v * x, -v * y]); b.append(v)
    return np.linalg.solve(np.array(a, float), np.array(b, float)).tolist()


def tetris():
    """밝은 노랑 판 바닥에 하랑이 얼굴 블록 T 조각 (games/tetris 블록 색)
    2026-12-02 게임 기본 배경이 노랑(밝은 판)으로 바뀌어 아이콘도 맞췄다 (전에는 밤색 판)."""
    im = Image.new('RGBA', (S, S), '#f8ebcd'); d = ImageDraw.Draw(im)  # 노랑 배경 위 크림 반투명 판의 색
    # 칸 선: 목록에서는 64px로 줄어 보여서, 가늘고 옅으면 사라진다 → 2px, 진하기 70 (2026-12-02 사용자: 선이 안 보인다)
    for i in range(0, S, 32):
        d.line([i, 0, i, S], fill=(91, 42, 34, 70), width=2); d.line([0, i, S, i], fill=(91, 42, 34, 70), width=2)
    B = 60

    def block(x, y, color, mood):
        d.rounded_rectangle([x, y, x + B - 1, y + B - 1], 7, fill=color, outline=INK, width=3)
        d.rectangle([x + 4, y + 4, x + B - 5, y + 8], fill=(255, 190, 170, 110))
        im.alpha_composite(face(mood).resize((B - 8, B - 8), Image.LANCZOS), (x + 4, y + 6))

    top = S - 2 * B - 6
    block(66, top, '#e8352b', 'normal')
    block(6, top + B, '#cc2526', 'laugh'); block(66, top + B, '#ee3d31', 'laugh'); block(126, top + B, '#df2f2a', 'laugh')
    return im


def stairs():
    """나무 그늘 돌계단 길 배경 + 엇갈린 나무 판자 계단 + 걷는 하랑이 (games/stairs/board.tsx와 같은 배경·판자 색)
    2026-12-02 게임 배경이 바뀌어 아이콘도 맞췄다 (전에는 청라언덕 밤 사진).
    배경(games/stairs_bg_steps_v2.webp)은 사용자 시안 그림. 주의: 태극기·깃발이 있는 그림이라, 계단이 보이는 아래쪽을 잘라 쓴다."""
    bg = Image.open(A / 'games' / 'stairs_bg_steps_v2.webp').convert('RGBA')
    sw = bg.width; y0 = bg.height - sw  # 아래쪽 정사각형 (돌계단·울타리 나무·담쟁이 돌담)
    im = bg.crop((0, y0, sw, y0 + sw)).resize((S, S), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    w, h = 82, 20
    mid_x, mid_y = S // 2 - w // 2, 134
    for x, y in [(mid_x - 52, mid_y + 36), (mid_x, mid_y), (mid_x + 52, mid_y - 42)]:
        d.rounded_rectangle([x, y + 4, x + w, y + h + 4], 9, fill=(120, 78, 36, 150))  # 아래 그림자
        d.rounded_rectangle([x, y, x + w, y + h], 9, fill='#e8b453', outline='#6e5629', width=3)
        d.rectangle([x + 6, y + 3, x + w - 6, y + 6], fill='#f6dd8d')
        d.ellipse([x + w / 2 - 22, y + 6, x + w / 2 + 22, y + h - 4], outline='#c98a3a', width=2)  # 나이테
        d.ellipse([x + w / 2 - 10, y + 9, x + w / 2 + 10, y + h - 7], outline='#c98a3a', width=2)
    hr = fit_h(load('harangi_walk_side_02.png'), 112)
    im.alpha_composite(hr, (S // 2 - hr.width // 2, mid_y - hr.height + 4))
    return im


def mole():
    """베이지 바탕 + 흙 구멍에서 올라온 놀란 하랑이 (games/mole/board.tsx와 같은 순서로 그림)"""
    im = Image.new('RGBA', (S, S), '#ecd3a4'); d = ImageDraw.Draw(im)
    cx, cy, w, figw = S // 2, 150, 140, 104
    ry = w * 0.34 / 2; inner = w * 0.82; iry = inner * 0.34 / 2
    d.ellipse([cx - w * 0.59, cy + 4 - ry * 1.18, cx + w * 0.59, cy + 4 + ry * 1.18], fill=(0, 0, 0, 64))
    d.ellipse([cx - w / 2 - 2, cy - ry - 2, cx + w / 2 + 2, cy + ry + 2], fill=INK)
    d.ellipse([cx - w / 2, cy - ry, cx + w / 2, cy + ry], fill=BEAM)
    d.ellipse([cx - inner / 2, cy - iry, cx + inner / 2, cy + iry], fill=PIT)
    b = face('surprise', bust=True); b = b.resize((figw, round(b.height * figw / b.width)), Image.LANCZOS)
    layer = Image.new('RGBA', (S, S)); layer.alpha_composite(b, (int(cx - figw / 2), int(cy + iry * 0.5 - b.height)))
    clip = Image.new('L', (S, S), 0); ImageDraw.Draw(clip).rectangle([0, 0, S, int(cy + iry)], fill=255)
    layer.putalpha(Image.composite(layer.split()[3], Image.new('L', (S, S), 0), clip))
    im.alpha_composite(layer)
    ring = Image.new('RGBA', (S, S)); rd = ImageDraw.Draw(ring)  # 앞 흙 고리 아래 반
    rd.ellipse([cx - w / 2 - 2, cy - ry - 2, cx + w / 2 + 2, cy + ry + 2], fill=INK)
    rd.ellipse([cx - w / 2, cy - ry, cx + w / 2, cy + ry], fill=BEAM)
    rd.ellipse([cx - inner / 2, cy - iry, cx + inner / 2, cy + iry], fill=(0, 0, 0, 0))
    keep = Image.new('L', (S, S), 0); ImageDraw.Draw(keep).rectangle([0, int(cy), S, S], fill=255)
    ring.putalpha(Image.composite(ring.split()[3], Image.new('L', (S, S), 0), keep))
    im.alpha_composite(ring)
    return im


def sacheon():
    """연한 분홍 바탕 + 두꺼운 타일 두 장 (뒤: 부채, 앞: 손 흔드는 하랑이, games/sacheon 타일 그림)"""
    im = Image.new('RGBA', (S, S), '#f5d3cb')

    def tile(pic, angle):
        W, H, D = 92, 104, 11
        t = Image.new('RGBA', (W + 16, H + D + 16)); td = ImageDraw.Draw(t)
        td.rounded_rectangle([8, 8 + D, 8 + W, 8 + H + D], 16, fill='#d9b98a', outline=INK, width=4)
        td.rounded_rectangle([8, 8, 8 + W, 8 + H], 16, fill=PAPER, outline=INK, width=4)
        t.alpha_composite(pic, (8 + W // 2 - pic.width // 2, 8 + H // 2 - pic.height // 2 + 2))
        return t.rotate(angle, expand=True, resample=Image.BICUBIC)

    back = tile(fit_h(load('fan_sprite_v1.png'), 64), 12)
    im.alpha_composite(back, (-4, -6))
    front = tile(fit_h(clean_sticker('harangi_sticker_01_wave.png'), 86), -8)
    im.alpha_composite(front, (S - front.width + 4, S - front.height + 4))
    return im


def card_flip():
    """연한 노랑 바탕 + 덮인 카드 → 돌아가는 카드 → 펼친 카드 + 넘기는 화살표 (games/card_flip 카드 그림)"""
    im = Image.new('RGBA', (S, S), '#fff0b8')
    W, H = 66, 92

    def card(fill, pic=None):
        c = Image.new('RGBA', (W + 6, H + 8)); cd = ImageDraw.Draw(c)
        cd.rounded_rectangle([3, 6, 3 + W, 6 + H], 8, fill=(91, 42, 34, 70))
        cd.rounded_rectangle([3, 3, 3 + W, 3 + H], 8, fill=fill, outline=INK, width=4)
        if pic:
            if pic.width > W - 10:
                pic = pic.resize((W - 10, round(pic.height * (W - 10) / pic.width)), Image.LANCZOS)
            c.alpha_composite(pic, (3 + W // 2 - pic.width // 2, 3 + H // 2 - pic.height // 2))
        return c

    y0 = 72
    im.alpha_composite(card(CREAM2, fit_h(clean_sticker('harangi_sticker_06_idle.png'), 70)), (6, y0))
    mid = card(CREAM2)
    w, h = mid.size; nw, dy = 26, 10
    mid = mid.transform((nw, h + 2 * dy), Image.PERSPECTIVE,
                        perspective([(0, 0), (w, 0), (w, h), (0, h)], [(0, dy), (nw, 0), (nw, h + 2 * dy), (0, h + dy)]),
                        resample=Image.BICUBIC)
    im.alpha_composite(mid, (S // 2 - nw // 2, y0 - dy))
    front = card(PAPER, fit_h(load('dumpling_sprite_v1.png'), 40))
    im.alpha_composite(front, (S - front.width - 6, y0))
    d = ImageDraw.Draw(im)
    box = [38, 18, 154, 110]
    d.arc(box, 205, 335, fill=INK, width=9); d.arc(box, 205, 335, fill=RED, width=5)
    d.polygon([(139, 48), (156, 37), (158, 59)], fill=RED, outline=INK)
    return im


def font(size):
    """굵은 글꼴 (Windows Arial Bold, 없으면 DejaVu Sans Bold). 카드 숫자와 무늬(♥♠)를 쓴다"""
    from PIL import ImageFont
    for name in ['arialbd.ttf', 'DejaVuSans-Bold.ttf']:
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default(size)


def solitaire():
    """연한 파랑 바탕 + 비스듬히 겹쳐 쌓은 카드 세 장 (games/solitaire/card.tsx 카드 그림)
    뒷면(빨강 + 하랑이 얼굴) → 5♠ → K♥(하랑이 앞모습). 판 바탕 크림색과 다른 칸들과 겹치지 않게 바탕은 파랑 계열."""
    im = Image.new('RGBA', (S, S), '#d6e5f1')
    W, H, R = 78, 108, 9
    BLACK = '#2b1a16'  # card.tsx SUIT_BLACK

    def card(kind):
        c = Image.new('RGBA', (W + 6, H + 8)); cd = ImageDraw.Draw(c)
        cd.rounded_rectangle([3, 6, 3 + W, 6 + H], R, fill=(91, 42, 34, 70))
        if kind == 'back':
            cd.rounded_rectangle([3, 3, 3 + W, 3 + H], R, fill=RED, outline=INK, width=4)
            cd.rounded_rectangle([10, 10, W - 4, H - 4], 6, outline='#fbefdc', width=2)
            f = normal_face().resize((54, 54), Image.LANCZOS)  # 기본 얼굴만 단독 그림으로 바꿨다
            c.alpha_composite(f, (3 + W // 2 - 27, 3 + H // 2 - 27))
            return c
        rank, suit, color = kind
        cd.rounded_rectangle([3, 3, 3 + W, 3 + H], R, fill=PAPER, outline=INK, width=4)
        cd.text((11, 8), rank + suit, font=font(20), fill=color)
        if rank == 'K':
            pic = fit_h(load('harangi_view_front_v1.png'), 70)
            c.alpha_composite(pic, (3 + W // 2 - pic.width // 2, 3 + H - pic.height - 6))
        else:
            cd.text((3 + W // 2, 3 + H // 2 + 10), suit, font=font(44), fill=color, anchor='mm')
        return c

    x0, y0, dx, dy = 27, 16, 30, 26
    for i, kind in enumerate(['back', ('5', '♠', BLACK), ('K', '♥', RED)]):
        im.alpha_composite(card(kind), (x0 + dx * i - 3, y0 + dy * i - 3))
    return im


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    for gid, make in [('tetris', tetris), ('stairs', stairs), ('mole', mole), ('sacheon', sacheon), ('card_flip', card_flip),
                      ('solitaire', solitaire)]:
        path = OUT / f'game_icon_{gid}_v1.png'
        make().save(path, optimize=True)
        print(path.relative_to(APP.parents[1]))
