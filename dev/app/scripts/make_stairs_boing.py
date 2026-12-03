"""계단 오르기 한 칸 오를 때 나는 '띠용' 효과음을 만든다 (파이썬 기본 모듈만 씀).

출력: dev/app/assets/games/stairs_boing_v1.wav (22050Hz, 모노, 16비트, 0.1초)

소리 모양 (2026-12-03 사용자가 준 게임 소개 영상의 계단 장면 효과음을 재어 같은 모양으로 새로 만듦):
 - 맑은 사인파 한 줄 (배음이 기본음보다 30dB 넘게 작았다)
 - 2080Hz에서 시작해 0.1초 동안 약 990Hz까지 미끄러져 내려간다 (처음엔 빠르게, 갈수록 천천히: 0.135초마다 음이 1/e배)
 - 0.003초 만에 커지고 바로 사그라든다 (0.03초마다 1/e배)
 - 영상의 녹음을 잘라 쓰지 않았다 (배경음악이 섞이지 않고, 음원 출처 문제도 없다). 팀 확인 전.
실행: python dev/app/scripts/make_stairs_boing.py
"""

import math
import struct
import wave
from pathlib import Path

RATE = 22050
SEC = 0.10
F_START = 2080.0  # 처음 음 (Hz)
FALL_TAU = 0.135  # 음이 내려가는 빠르기 (초)
DECAY_TAU = 0.03  # 소리가 사그라드는 빠르기 (초)
VOLUME = 0.55
OUT = Path(__file__).resolve().parents[1] / "assets" / "games" / "stairs_boing_v1.wav"


def freq(t: float) -> float:
    return F_START * math.exp(-t / FALL_TAU)


def envelope(t: float) -> float:
    attack = min(1.0, t / 0.003)
    decay = math.exp(-t / DECAY_TAU)
    tail = min(1.0, (SEC - t) / 0.01)  # 끝 0.01초는 0으로 (딱 소리 방지)
    return attack * decay * tail


def main() -> None:
    n = int(RATE * SEC)
    phase = 0.0
    frames = bytearray()
    for i in range(n):
        t = i / RATE
        phase += 2 * math.pi * freq(t) / RATE
        v = math.sin(phase) * envelope(t) * VOLUME
        frames += struct.pack("<h", int(max(-1.0, min(1.0, v)) * 32767))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(bytes(frames))
    print(OUT, f"{OUT.stat().st_size} bytes")


if __name__ == "__main__":
    main()
