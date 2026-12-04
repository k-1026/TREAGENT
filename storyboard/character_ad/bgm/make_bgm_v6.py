# -*- coding: utf-8 -*-
"""대프리카 캐릭터 소개 영상 BGM v6 - 밝고 귀여운 풍성한 구성 (원작 멜로디 복제 없음, 참고 트랙의 질감·템포대 참고).

참고 트랙 분석(ref1~3, 22.05kHz 모노): 템포 약 144~199 추정, 밝은 음색(무게중심 2.6~3.3kHz),
주요 음 G·D·F·A 계열. 여기서는 148 BPM, G 장조, 귀여운 음색으로 구성.

악기 역할
- 마림바: 통통 튀는 멜로디와 베이스 바운스
- 글로켄슈필/벨: 반짝 장식, 열쇠·얼굴 팝 틱
- 뮤직박스(사인 + 2배음): 도입 모티프
- 피치카토(톱니파 + 저역통과): 오프비트 화음
- 플루트(사인 + 비브라토): 부채·얼굴 줄 선율
- 소프트 킥/클랩/셰이커/탬버린: 리듬
- 패드: 따뜻한 배경 화음
- 장면 효과(셔터, 블룹, 바람, 크래시)는 리듬 위에 바로 얹음.
numpy만 사용. numpy.random 차단되어 Python random 사용.
"""
import random
import sys
import wave
import numpy as np

# 장면 시각: 렌더러(v53)에서 내보낸 값 (face_times_v53.json). 렌더러 모듈에 의존하지 않음.
import json
import os
_here = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(_here, "face_times_v53.json"), encoding="utf-8") as _f:
    _FT = json.load(_f)
GIANT_T1 = _FT["GIANT_T1"]
FACE_T_IN = _FT["face_t_in"]

SR = 44100
DUR = 25.47
N = int(DUR * SR) + SR
BPM0 = 148.0
BEAT0 = 60.0 / BPM0
_rnd = random.Random(42)
MIX = np.zeros(N)
KICK_POS = np.zeros(N)


def noise(n):
    return np.fromiter((_rnd.gauss(0.0, 1.0) for _ in range(n)), dtype=float, count=n)


def at(t):
    return int(round(t * SR))


def add(sig, t0, gain=1.0):
    i0 = at(t0)
    if i0 < 0 or i0 >= N:
        return
    n = min(len(sig), N - i0)
    MIX[i0:i0 + n] += gain * sig[:n]


def tv(dur):
    return np.arange(max(1, int(dur * SR))) / SR


def hp(x):
    y = np.empty_like(x)
    y[0] = x[0]
    y[1:] = x[1:] - x[:-1]
    return y


def lp(x, taps=5):
    return np.convolve(x, np.ones(taps) / taps, mode="same")


def hz(name, octave):
    NOTE = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}
    return 440.0 * 2 ** ((12 * (octave + 1) + NOTE[name] - 69) / 12)


# ---------- 악기 ----------
def marimba(f, dur=0.9, amp=0.22):
    t = tv(dur)
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * 6.0) + 0.22 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-t * 22)
    return s * np.minimum(t / 0.002, 1) * amp


def glock(f, dur=1.0, amp=0.12):
    t = tv(dur)
    s = np.sin(2 * np.pi * f * t + 1.6 * np.sin(2 * np.pi * 3.5 * f * t) * np.exp(-t * 3)) * np.exp(-t * 3.6)
    return s * np.minimum(t / 0.002, 1) * amp


def music_box(f, dur=0.8, amp=0.14):
    t = tv(dur)
    s = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t)
    return s * np.exp(-t * 5.0) * np.minimum(t / 0.002, 1) * amp


def pizz(f, dur=0.5, amp=0.12):
    t = tv(dur)
    s = np.zeros(len(t))
    for k in range(1, 7):
        s += np.sin(2 * np.pi * f * k * t) / k
    return lp(s * (2 / np.pi), 3) * np.exp(-t * 9.5) * np.minimum(t / 0.002, 1) * amp


def bass_pluck(f, dur=0.55, amp=0.28):
    t = tv(dur)
    s = np.zeros(len(t))
    for k in (1, 3, 5, 7):
        s += np.sin(2 * np.pi * f * k * t) / (k * k)
    return s * np.exp(-t * 4.2) * np.minimum(t / 0.003, 1) * amp


def flute(f, dur=0.8, amp=0.1):
    t = tv(dur)
    vib = 1 + 0.006 * np.sin(2 * np.pi * 5.5 * t)
    s = np.sin(2 * np.pi * f * np.cumsum(vib) / SR) + 0.12 * np.sin(4 * np.pi * f * np.cumsum(vib) / SR)
    env = np.minimum(t / 0.06, 1) * np.minimum((dur - t) / 0.08, 1)
    return s * env * amp


def pad(freqs, dur, amp=0.035):
    t = tv(dur)
    s = np.zeros(len(t))
    for f in freqs:
        s += np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 2 * t) + 0.4 * np.sin(2 * np.pi * f * 1.003 * t)
    env = np.minimum(t / 0.5, 1) * np.minimum((dur - t) / 0.5, 1)
    return s * env * amp / len(freqs)


def kick_soft():
    t = tv(0.3)
    f = 95 * np.exp(-t * 18) + 48
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14) * 0.7


def clap():
    t = tv(0.16)
    return hp(noise(len(t))) * np.exp(-t * 34) * 0.3


def shaker(amp=0.09):
    t = tv(0.06)
    return hp(noise(len(t))) * np.exp(-t * 65) * amp


def tamb(amp=0.08):
    t = tv(0.14)
    return hp(noise(len(t))) * np.exp(-t * 28) * amp


def pop(f, dur=0.12, amp=0.14):
    t = tv(dur)
    fr = f * (1 + 1.4 * t / dur)
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t * 26) * amp


def shutter():
    t = tv(0.03)
    return noise(len(t)) * np.exp(-t * 120) * 0.16


def crash(dur=1.4, amp=0.16):
    t = tv(dur)
    return hp(noise(len(t))) * np.exp(-t * 2.6) * amp


def whoosh(dur, amp=0.16):
    t = tv(dur)
    return lp(noise(len(t)), 9) * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2 * amp


def riser(dur, amp=0.14):
    t = tv(dur)
    return lp(noise(len(t)), 6) * (t / dur) ** 2 * amp


def sub(dur=0.7, amp=0.22):
    t = tv(dur)
    f = 50 + 35 * np.exp(-t * 9)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5) * amp


# ---------- 음악 구조 헬퍼 ----------
CHORDS = {  # (루트 베이스 옥타브2, 화음 음)
    "G": (hz("G", 2), [hz("G", 3), hz("B", 3), hz("D", 4)]),
    "D": (hz("D", 2), [hz("D", 3), hz("F#", 3), hz("A", 3)]),
    "Em": (hz("E", 2), [hz("E", 3), hz("G", 3), hz("B", 3)]),
    "C": (hz("C", 2), [hz("C", 3), hz("E", 3), hz("G", 3)]),
}
PROG = ["G", "D", "Em", "C"]


def groove(t0, t1, density=2, bass=True, pizz_on=True, kick_on=True, shake_on=True, marimba_bass=True):
    dur = t1 - t0
    n = max(1, round(dur / BEAT0))
    bt = dur / n
    for k in range(n):
        t = t0 + k * bt
        name = PROG[(k // 4) % 4]
        root, chord = CHORDS[name]
        if kick_on and k % 2 == 0:
            KICK_POS[at(t)] += 1
            add(kick_soft(), t, 1.0)
        if k % 2 == 1:
            add(clap(), t, 0.8)
        if shake_on:
            for j in range(density):
                add(shaker(0.1 if j % 2 == 0 else 0.06), t + bt * (j + 0.5) / density)
        if bass and marimba_bass:
            add(bass_pluck(root), t, 0.8)
            add(bass_pluck(root * 2), t + bt / 2, 0.45)
        if pizz_on and k % 2 == 1:
            for j, f in enumerate(chord):
                add(pizz(f * 2), t + bt / 2 + 0.01 * j, 0.5)


def play(t0, notes, beat, inst, gain=1.0):
    """notes: [(name, octave, beats)] 연속 재생."""
    t = t0
    for name, octv, beats in notes:
        if name is not None:
            f = hz(name, octv)
            add(inst(f, beats * beat * 0.95), t, gain)
        t += beats * beat
    return t


def fx_tick(t0, t1, fn, step, notes_f):
    i = 0
    t = t0
    while t < t1 - 1e-6:
        add(fn(notes_f[i % len(notes_f)]), t, 1.0)
        t += step
        i += 1


# ========== 장면 구성 (v53 영상 전환 시각에 맞춤) ==========
# 0.0 ~ 1.7 도입: 뮤직박스 모티프 + 셰이커 점점 + 패드
add(pad([hz("G", 3), hz("B", 3), hz("D", 4)], 1.7, 0.04), 0.0)
# (v5) 도입 주선율 제거: 솔시레솔 모티프는 빼고, 주선율은 포즈·후렴·로고에서만 등장
add(riser(1.7, 0.1), 0.0)
groove(1.2, 1.7, density=2, bass=False, pizz_on=False, shake_on=False)

# 1.7 ~ 5.2 꼬리 + 능금: 마림바 멜로디 (통통) + 피치카토 + 베이스 바운스
groove(1.7, 5.2, density=2, bass=True, pizz_on=True)
phrase_a = [("G", 4, 1), ("B", 4, 1), ("D", 5, 1), ("G", 5, 1), ("E", 5, 1), ("D", 5, 1), ("B", 4, 2)]
play(1.7, phrase_a, BEAT0, marimba, 0.2)

# 5.2 ~ 6.83 장부 낙하: 라이저 + 낙하 바운스 (마림바 트릴)
groove(5.2, 6.83, density=2, bass=True, pizz_on=True)
add(riser(1.63, 0.12), 5.2)
add(sub(0.5, 0.2), 6.6)

# 6.83 열쇠 꽂힘: 글로켄 '딸깍' 두 음 + 셔터
add(shutter(), 6.83, 1.0)
add(glock(hz("G", 6), 0.7, 0.14), 6.83)
add(glock(hz("D", 7), 0.7, 0.12), 6.9)

# 7.17 책 열림: 크래시 + 코드 스트럼 + 글로켄 아르페지오 + 킥
add(crash(1.8, 0.16), 7.17)
add(sub(0.8, 0.26), 7.17)
add(kick_soft(), 7.17, 1.0)
for j, f in enumerate([hz("G", 4), hz("B", 4), hz("D", 5), hz("G", 5)]):
    add(pizz(f, 0.6, 0.15), 7.17 + 0.02 * j)
groove(7.17, 8.8, density=2, bass=True, pizz_on=True)
fx_tick(7.17, 8.8, lambda f: glock(f, 0.5, 0.09), BEAT0 / 2, [hz("G", 6), hz("B", 6), hz("D", 7), hz("B", 6)])

# 8.8 ~ 12.3 포즈 5장: 콜앤리스폰스 프레이즈 + 찰칵마다 셔터·클랩·피치카토
groove(8.8, 12.3, density=2, bass=True, pizz_on=True)
call = [("G", 5, 0.5), ("B", 5, 0.5)]
answer = [("D", 6, 0.5), ("B", 5, 0.5)]
for i in range(5):
    t0 = 8.8 + 0.7 * i
    play(t0, call if i % 2 == 0 else answer, BEAT0, marimba, 0.22)
    add(shutter(), t0 + 0.57, 1.0)
    add(clap(), t0 + 0.57, 0.6)
    add(pizz(hz("G", 4) if i % 2 == 0 else hz("D", 4), 0.4, 0.14), t0 + 0.57)

# 12.3 ~ 15.15 얼굴 늘어남: 클랩 롤 + 셰이커 + 얼굴 하나마다 팝 틱 (렌더러 등장 시각)
for k in range(40):
    frac = k / 39
    add(clap(), 12.3 + 2.85 * frac ** 1.6, 0.25 + 0.45 * frac)
add(riser(2.85, 0.12), 12.3)
mapf = lambda tl: 12.3 + (tl - 12.8) * (3.8 / (GIANT_T1 - 12.8))
scale = [hz("G", 5), hz("A", 5), hz("B", 5), hz("D", 6), hz("E", 6)]  # G 펜타토닉: 귀엽고 밝음
for i, f_tin in enumerate(FACE_T_IN):
    tg = mapf(f_tin)
    if 12.3 <= tg <= 15.2:
        add(pop(scale[i % len(scale)], 0.1, 0.1), tg)

# 15.48 거대 얼굴 '띠용': 블룹 + 코드 스트럼 + 글로켄
add(pop(hz("G", 4), 0.3, 0.2), 15.48)
add(sub(0.9, 0.22), 15.48)
for j, f in enumerate([hz("G", 4), hz("B", 4), hz("D", 5), hz("G", 5), hz("B", 5)]):
    add(glock(f, 1.0, 0.1), 15.48 + 0.03 * j)
add(crash(1.2, 0.14), 15.48)

# 16.1 ~ 17.65 미니 빙글빙글: 빠른 마림바 아르페지오 (방향 바뀔 때마다 음 이동)
groove(16.1, 17.65, density=2, bass=True, pizz_on=True)
fx_tick(16.1, 17.65, lambda f: marimba(f, 0.3, 0.14), BEAT0 / 4, [hz("G", 5), hz("B", 5), hz("D", 6), hz("B", 5), hz("G", 5), hz("D", 6)])

# 17.65 ~ 19.09 부채: 바람 + 플루트 선율 + 펄럭 틱, 19.09 드롭
add(whoosh(1.44, 0.16), 17.65)
add(riser(1.44, 0.1), 17.65)
for k in range(6):
    add(shutter(), 17.65 + 0.24 * k, 0.5)
    add(tamb(0.07), 17.65 + 0.24 * k)
play(17.65, [("D", 5, 1), ("G", 5, 1), ("B", 5, 1), ("D", 6, 1)], BEAT0 * 1.1, flute, 1.0)
add(crash(1.6, 0.16), 19.09)
add(sub(0.9, 0.24), 19.09)
add(kick_soft(), 19.09, 1.0)
for j, f in enumerate([hz("G", 4), hz("B", 4), hz("D", 5)]):
    add(pizz(f, 0.6, 0.15), 19.09 + 0.02 * j)

# 19.09 ~ 21.25 얼굴 줄: 메인 테마 (글로켄 + 플루트) + 그루브
groove(19.09, 21.25, density=2, bass=True, pizz_on=True)
motif = [("G", 5, 1), ("B", 5, 0.5), ("D", 6, 0.5), ("E", 6, 1), ("D", 6, 1)]  # v6: 4박 주제 (솔-시-레-미-레), 곡 전체에서 반복
play(19.09, motif, BEAT0, glock, 0.6)
play(19.09 + 4 * BEAT0, [("B", 5, 1), ("G", 5, 1)], BEAT0, flute, 0.5)

# 21.25 ~ 21.75 필인: 클랩 롤 + 탬버린 + 21.75 임팩트
for k in range(10):
    add(clap(), 21.25 + k * 0.05, 0.4 + 0.05 * k)
    add(tamb(0.08), 21.25 + k * 0.05)
add(crash(1.3, 0.16), 21.75)
add(sub(0.9, 0.24), 21.75)
add(kick_soft(), 21.75, 1.0)
for j, f in enumerate([hz("G", 4), hz("B", 4), hz("D", 5), hz("G", 5)]):
    add(pizz(f, 0.8, 0.16), 21.75 + 0.02 * j)

# 21.75 ~ 25.47 로고: 메인 테마 풀 편성 + 24.45 글로켄 차임 + 25.0 마지막 코드
groove(21.75, 24.45, density=2, bass=True, pizz_on=True)
play(21.75, motif, BEAT0, marimba, 0.6)
play(21.75 + 5 * BEAT0, motif, BEAT0, glock, 0.5)
for j, f in enumerate([hz("G", 6), hz("B", 6), hz("D", 7), hz("G", 7)]):
    add(glock(f, 0.9, 0.11), 24.45 + j * 0.05)
ring_len = DUR - 24.45
rt = np.arange(int(ring_len * SR)) / SR
ring_env = np.exp(-rt / 2.4) * np.minimum(rt / 0.2, 1.0)  # 천천히 사라지는 잔향
add(pad([hz("G", 3), hz("B", 3), hz("D", 4), hz("G", 4)], ring_len, 0.07) * ring_env / np.maximum(ring_env, 1e-9) * ring_env, 24.45)
for j, f in enumerate([hz("G", 4), hz("B", 4), hz("D", 5), hz("G", 5)]):
    add(pizz(f, 1.6, 0.14), 24.45 + 0.06 * j)

# ---------- 마무리: 그루브가 부드럽게 빠지고 마지막 화음이 울려 퍼짐 ----------
tt = np.arange(N) / SR
ease = np.ones(N)
seg = (tt >= 23.9) & (tt < 24.45)
ease[seg] = 1 - 0.65 * ((tt[seg] - 23.9) / 0.55) ** 2
ease[tt >= 24.45] = 0.35
MIX = MIX * ease

# ---------- 사이드체인 (킥에 맞춰 살짝 줄임) ----------
kern = np.exp(-np.arange(int(0.16 * SR)) / SR * 12)
duck = 1.0 - 0.25 * np.clip(np.convolve(KICK_POS, kern)[:N], 0, 1)
MIX = MIX * duck

# ---------- 리버브 ----------
ir_t = np.arange(int(1.0 * SR)) / SR
ir = noise(len(ir_t)) * np.exp(-ir_t * 4.5) * 0.04
ir[0] = 1.0
n_fft = 1 << int(np.ceil(np.log2(N + len(ir))))
wet = np.fft.irfft(np.fft.rfft(MIX, n_fft) * np.fft.rfft(ir, n_fft), n_fft)[:N]
out = MIX + 0.16 * wet

# ---------- 마스터 ----------
out = out * np.minimum(np.arange(N) / (0.25 * SR), 1.0)
tail = int(1.2 * SR)
fo = np.ones(N)
fo[-tail:] = 0.5 * (1 + np.cos(np.pi * np.arange(tail) / tail))  # 코사인 페이드아웃
out = out * fo
peak = np.max(np.abs(out))
out = (out / peak * 0.89)[:at(DUR)]
pcm = (np.clip(out, -1, 1) * 32767).astype(np.int16)
with wave.open("bgm_v6.wav", "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(np.stack([pcm, pcm], axis=1).tobytes())
print("wrote bgm_v6.wav", round(len(out) / SR, 2), "s, BPM", BPM0, "peak before norm", round(float(peak), 3))
