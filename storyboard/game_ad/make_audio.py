"""게임형 홍보 영상의 임시 소리 (8비트 반주 + 효과음). 창작, 팀 결정 전.

외부 음원 없이 코드로 만든다. 효과음 시각은 index.html의 연출 시각과 맞춘다.
  python make_audio.py   ->  audio/game_ad_mix_v1.wav (29초, 44.1kHz, 16비트 스테레오)
"""
import array
import math
import pathlib
import random
import wave

SR = 44100
DUR = 29.0
N = int(SR * DUR)
HERE = pathlib.Path(__file__).resolve().parent
rng = random.Random(7)          # 소음도 매번 같게

mus = array.array("f", [0.0]) * N
sfx = array.array("f", [0.0]) * N


def hz(n):                      # MIDI 번호 -> 주파수
    return 440.0 * 2 ** ((n - 69) / 12)


def tone(buf, t0, dur, f, vol, kind="sq", duty=0.5, att=0.004, rel=0.05, slide=0.0):
    i0, n = int(t0 * SR), int(dur * SR)
    ph = 0.0
    for i in range(n):
        j = i0 + i
        if j >= N:
            break
        tt = i / SR
        fr = f * (1 + slide * tt / dur) if slide else f
        ph += fr / SR
        p = ph % 1.0
        if kind == "sq":
            v = 1.0 if p < duty else -1.0
        elif kind == "tri":
            v = 4 * abs(p - 0.5) - 1
        else:
            v = math.sin(2 * math.pi * p)
        env = min(1.0, tt / att) if att else 1.0
        if tt > dur - rel:
            env *= max(0.0, (dur - tt) / rel)
        buf[j] += v * vol * env


def noise(buf, t0, dur, vol, decay=30.0, hp=False):
    i0, n = int(t0 * SR), int(dur * SR)
    last = 0.0
    for i in range(n):
        j = i0 + i
        if j >= N:
            break
        x = rng.uniform(-1, 1)
        v = x - last if hp else x
        last = x
        buf[j] += v * vol * math.exp(-decay * i / SR)


# ---------- 반주: 120BPM, C-G-Am-F, 한 마디 2초 ----------
BEAT = 0.5
CHORDS = [(48, [60, 64, 67]), (43, [59, 62, 67]), (45, [57, 60, 64]), (41, [57, 60, 65])]
END = 26.0
for bar in range(13):
    t_bar = bar * 2.0
    if t_bar >= END:
        break
    root, tri = CHORDS[bar % 4]
    for k in range(8):                                   # 베이스 8분음표
        t = t_bar + k * 0.25
        tone(mus, t, 0.22, hz(root if k % 2 == 0 else root + 12), 0.10, "tri", rel=0.04)
    arp = tri + [tri[1] + 12]
    for k in range(16):                                  # 아르페지오 16분음표
        t = t_bar + k * 0.125
        tone(mus, t, 0.11, hz(arp[k % 4] + 12), 0.035, "sq", duty=0.25, rel=0.03)
    for k in range(4):                                   # 킥과 하이햇
        noise(mus, t_bar + k * BEAT, 0.08, 0.10, decay=60)
        tone(mus, t_bar + k * BEAT, 0.08, 90, 0.18, "sin", slide=-0.6)
        noise(mus, t_bar + k * BEAT + 0.25, 0.03, 0.05, decay=120, hp=True)
# 마무리 화음 (26초~)
for n in [60, 64, 67, 72]:
    tone(mus, 26.3, 2.6, hz(n), 0.05, "sq", duty=0.25, att=0.01, rel=1.4)
tone(mus, 26.3, 2.6, hz(48), 0.12, "tri", rel=1.4)
for k, n in enumerate([72, 76, 79, 84]):
    tone(mus, 26.3 + k * 0.09, 0.25, hz(n), 0.06, "sq", duty=0.125)

# ---------- 효과음 ----------
def click(t):
    tone(sfx, t, 0.05, 1800, 0.10, "sq", duty=0.5, rel=0.03)
    tone(sfx, t + 0.01, 0.04, 2600, 0.06, "sq", rel=0.03)


def blip(t):
    tone(sfx, t, 0.07, hz(84), 0.05, "sq", duty=0.25)
    tone(sfx, t + 0.06, 0.08, hz(91), 0.05, "sq", duty=0.25)


def whoosh(t):
    noise(sfx, t, 0.30, 0.10, decay=8, hp=True)


def step(t):
    noise(sfx, t, 0.04, 0.10, decay=90)
    tone(sfx, t, 0.04, 160, 0.10, "sin", slide=-0.4)


def thud(t):
    tone(sfx, t, 0.30, 70, 0.55, "sin", slide=-0.5, rel=0.2)
    noise(sfx, t, 0.12, 0.30, decay=35)


def chime(t):
    for k, n in enumerate([84, 88, 91, 96]):
        tone(sfx, t + k * 0.06, 0.22, hz(n), 0.05, "sq", duty=0.125, rel=0.12)


def boing(t):
    tone(sfx, t, 0.18, 300, 0.07, "sq", duty=0.25, slide=1.2, rel=0.08)


def key(t):
    tone(sfx, t, 0.03, 1200, 0.06, "sq", rel=0.02)


for t in [3.3, 4.1, 4.6, 5.1, 6.8, 9.35, 13.65, 15.65, 17.0, 18.5]:
    click(t)
for t in [6.55, 10.15, 14.15, 16.55, 19.85, 23.35]:
    blip(t)
for t in [3.42, 5.95, 9.5, 15.9, 21.2, 22.75, 25.85]:
    whoosh(t)
for a, b, d in [(0.02, 1.0, 0.28), (26.2, 27.0, 0.24), (7.3, 8.8, 0.28), (10.25, 13.3, 0.3), (23.3, 24.3, 0.2), (24.5, 25.4, 0.2)]:
    t = a
    while t < b:
        step(t)
        t += d
for t in [17.2, 17.47, 17.74]:
    key(t)
for t in [1.0, 1.35, 27.0, 7.1, 9.05, 13.8, 14.05, 22.5]:
    boing(t)
for t in [19.9, 21.85, 24.3, 25.4, 27.2, 27.45, 27.7]:
    thud(t)
for t in [19.95, 21.9, 25.6, 26.6, 27.75]:
    chime(t)

# ---------- 섞기: 효과음이 날 때 반주를 조금 낮춤 ----------
out = array.array("h")
peak = 0.0
mixed = []
for i in range(N):
    v = mus[i] * 0.9 + sfx[i]
    if i > N - int(0.4 * SR):                             # 끝 0.4초 페이드
        v *= (N - i) / (0.4 * SR)
    mixed.append(v)
    peak = max(peak, abs(v))
g = 0.89 / peak if peak > 0.89 else 1.0
for v in mixed:
    s = int(max(-1.0, min(1.0, v * g)) * 32767)
    out.append(s)
    out.append(s)
(HERE / "audio").mkdir(exist_ok=True)
with wave.open(str(HERE / "audio" / "game_ad_mix_v1.wav"), "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(out.tobytes())
print("peak", round(peak, 3), "gain", round(g, 3))
