"""
[make_tetris_backdrops.py] 하랑이 테트리스 기본 배경(장소 사진이 없을 때)을 만든다.

- 하랑이 그림은 넣지 않는다. 색만으로 그리는 그러데이션 배경이다 (games/CLAUDE.md "새 그림을 만들지 않는다"는 하랑이 그림 기준).
- 결과: dev/app/assets/games/tetris_bg_sunny_v1.webp (432×936, 화면에서는 cover로 채움)
- 실행: python dev/app/scripts/make_tetris_backdrops.py  (Pillow 필요)
- 2026-12-02 사용자 결정: 한옥 창살 · 밤하늘 · 노랑 후보 중 노랑. 해·점 무늬는 빼고, 쨍하지 않게 채도를 낮췄다.
  팀 확인 전 [확인 필요].
"""
from pathlib import Path

from PIL import Image, ImageDraw

APP = Path(__file__).resolve().parents[1]
OUT = APP / 'assets' / 'games'
W, H = 432, 936


def mix(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def gradient(top, bottom):
    im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im)
    for y in range(H):
        d.line([0, y, W, y], fill=mix(top, bottom, y / (H - 1)))
    return im


def sunny():
    """바랜 연노랑 → 옅은 모래색 세로 그러데이션"""
    return gradient((250, 238, 205), (236, 214, 172))


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    path = OUT / 'tetris_bg_sunny_v1.webp'
    sunny().save(path, quality=88)
    print(path.relative_to(APP.parents[1]), path.stat().st_size // 1024, 'KB')
