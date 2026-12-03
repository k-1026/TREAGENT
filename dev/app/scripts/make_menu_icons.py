"""
별 메뉴(홈 오른쪽 위 ★)에 쓰는 픽셀 아이콘(마이페이지 톱니바퀴)을 그려서 assets/에 저장한다.
  - assets/icon_settings_v1.png  마이페이지 칸 (톱니바퀴)

32x32 칸에 점을 찍고 겉에 어두운 테두리를 두른 뒤 4배로 키운다(128x128, 번짐 없이).
색은 앱 색(하랑이 빨강·꿀색·밤색)에서 가져왔다. 직접 그린 그림이라 외부 출처는 없다.
실행: python dev/app/scripts/make_menu_icons.py  (Pillow 필요)
"""
import math
import os

from PIL import Image

N = 32
SCALE = 4
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets')

INK = (74, 36, 24, 255)  # 밤색 테두리


def hexc(h):
    h = h.lstrip('#')
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4)) + (255,)


def new():
    return [[None] * N for _ in range(N)]


def put(g, x, y, c):
    if 0 <= x < N and 0 <= y < N:
        g[y][x] = c


def outline(g):
    out = [row[:] for row in g]
    for y in range(N):
        for x in range(N):
            if g[y][x] is None:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < N and 0 <= ny < N and g[ny][nx] is not None:
                        out[y][x] = INK
                        break
    return out


def save(g, name):
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    for y in range(N):
        for x in range(N):
            if g[y][x]:
                im.putpixel((x, y), g[y][x])
    im = im.resize((N * SCALE, N * SCALE), Image.NEAREST)
    im.save(os.path.join(OUT, name))


def gear():
    g = new()
    red, light, dark, cream = hexc('#e8352b'), hexc('#f4705a'), hexc('#b82420'), hexc('#fff3e0')
    cx = cy = 15.5
    teeth, r_body, r_tip, r_hole = 8, 9.2, 12.6, 4.2
    for y in range(N):
        for x in range(N):
            dx, dy = x - cx, y - cy
            r = math.hypot(dx, dy)
            ang = (math.atan2(dy, dx) + math.pi / teeth / 2) % (2 * math.pi / teeth)
            tooth = ang < math.pi / teeth * 1.0
            lim = r_tip if tooth else r_body
            if r <= lim and r >= r_hole:
                # 위·왼쪽은 밝게, 아래·오른쪽은 어둡게
                shade = dx + dy
                g[y][x] = light if shade < -6 else dark if shade > 8 else red
    # 가운데 구멍 둘레 링
    for y in range(N):
        for x in range(N):
            r = math.hypot(x - cx, y - cy)
            if r_hole <= r < r_hole + 1.2 and g[y][x]:
                g[y][x] = cream
    return outline(g)


if __name__ == '__main__':
    save(gear(), 'icon_settings_v1.png')
    print('ok')
