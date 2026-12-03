"""미니 게임 6개의 배경음악(8비트 느낌, 끊김 없이 되풀이되는 8마디)을 코드로 만든다.

출력: dev/app/assets/games/bgm_<게임id>_v1.wav (22050Hz, 모노, 16비트)
외부 음원·녹음 없이 이 파일의 음표만으로 만든다. 곡은 모두 새로 지은 것(창작)이다. 팀 확인 전.
2026-12-03 사용자 요청: "게임마다 각각 어울리는 배경음악".

게임별 분위기 (창작)
 - stairs    대프리카 오르기   C장조 150BPM, 위로 올라가는 분산화음, 통통 튀는 드럼
 - tetris    하랑이 테트리스   A단조 144BPM, 8분음표로 달리는 베이스, 또렷한 리드
 - mole      하랑이 숨바꼭질   F장조 132BPM, 짧게 끊는 장난스러운 음, 쿵짝 반주
 - sacheon   대프리카 사천성   D장조 5음 음계 96BPM, 퉁기는 소리, 나무 두드림
 - card_flip 대프리카 창고 정리 G장조 112BPM, 오르골 분산화음, 차분한 호기심
 - solitaire 혼자 카드놀이     F장조 88BPM, 7화음 바탕의 느긋한 곡, 부드러운 하이햇

실행: python dev/app/scripts/make_game_bgm.py  (numpy 필요)
"""

import wave
from pathlib import Path

import numpy as np

SR = 22050
OUT = Path(__file__).resolve().parents[1] / "assets" / "games"
NOTE = {"C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "F": 5, "F#": 6, "Gb": 6,
        "G": 7, "G#": 8, "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11}


def midi(name: str) -> int:
    return 12 * (int(name[-1]) + 1) + NOTE[name[:-1]]


def hz(m: float) -> float:
    return 440.0 * 2 ** ((m - 69) / 12)


# ---------- 소리 만들기 (배음을 나이퀴스트 아래로만 더해 거친 잡음을 줄인다) ----------
def phase(f: float, n: int) -> np.ndarray:
    return 2 * np.pi * f * np.arange(n) / SR


def saw(f: float, n: int) -> np.ndarray:
    ph = phase(f, n)
    out = np.zeros(n)
    k = 1
    while k * f < SR * 0.45:
        out += np.sin(k * ph) / k
        k += 1
    return out * (2 / np.pi)


def pulse(f: float, n: int, duty: float) -> np.ndarray:
    # 펄스파 = 톱니파 - 위상을 duty만큼 민 톱니파
    ph = phase(f, n)
    out = np.zeros(n)
    k = 1
    while k * f < SR * 0.45:
        out += (np.sin(k * ph) - np.sin(k * (ph - 2 * np.pi * duty))) / k
        k += 1
    return out * (1 / np.pi)


def tri(f: float, n: int) -> np.ndarray:
    ph = phase(f, n)
    out = np.zeros(n)
    k = 1
    while k * f < SR * 0.45:
        out += ((-1) ** ((k - 1) // 2)) * np.sin(k * ph) / (k * k)
        k += 2
    return out * (8 / np.pi**2)


def sine(f: float, n: int) -> np.ndarray:
    return np.sin(phase(f, n))


def env(n: int, att: float = 0.004, rel: float = 0.03, decay: float | None = None) -> np.ndarray:
    t = np.arange(n) / SR
    e = np.minimum(1.0, t / att) if att > 0 else np.ones(n)
    if decay:
        e = e * np.exp(-t / decay)
    r = int(rel * SR)
    if r > 0 and n > 0:
        e[-r:] *= np.linspace(1, 0, min(r, n))
    return e


class Song:
    """loop 길이만큼의 버퍼. 끝을 넘친 꼬리는 처음에 더해서 되풀이할 때 이음매가 안 들리게 한다."""

    def __init__(self, bpm: float, bars: int = 8):
        self.step = 60 / bpm / 2  # 8분음표 길이(초)
        self.n = int(round(self.step * 8 * bars * SR))
        self.buf = np.zeros(self.n + SR * 2)

    def add(self, t: float, wave_: np.ndarray, vol: float) -> None:
        i = int(round(t * SR)) % self.n
        self.buf[i:i + len(wave_)] += wave_ * vol

    def at(self, bar: int, step: float) -> float:
        return (bar * 8 + step) * self.step

    def melody(self, bars: list[str], voice, vol: float, octave_shift: int = 0, gate: float = 0.9) -> None:
        """한 마디 = 8분음표 8칸. '.' 쉼, '-' 앞 음 늘이기, 음 이름(예: C5, F#4)."""
        for b, line in enumerate(bars):
            cells = line.split()
            assert len(cells) == 8, line
            s = 0
            while s < 8:
                c = cells[s]
                if c in (".", "-"):
                    s += 1
                    continue
                length = 1
                while s + length < 8 and cells[s + length] == "-":
                    length += 1
                dur = length * self.step * gate
                n = int(dur * SR)
                self.add(self.at(b, s), voice(hz(midi(c) + 12 * octave_shift), n), vol)
                s += length

    # 타악기
    def kick(self, t: float, vol: float = 0.5) -> None:
        n = int(0.12 * SR)
        tt = np.arange(n) / SR
        f = 50 + 90 * np.exp(-tt / 0.03)
        self.add(t, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.05), vol)

    def snare(self, t: float, vol: float = 0.25, rng=np.random.default_rng(1)) -> None:
        n = int(0.1 * SR)
        self.add(t, rng.uniform(-1, 1, n) * np.exp(-np.arange(n) / SR / 0.035), vol)

    def hat(self, t: float, vol: float = 0.08, rng=np.random.default_rng(2)) -> None:
        n = int(0.03 * SR)
        x = rng.uniform(-1, 1, n + 1)
        self.add(t, np.diff(x) * np.exp(-np.arange(n) / SR / 0.01), vol)

    def wood(self, t: float, vol: float = 0.12) -> None:
        n = int(0.05 * SR)
        self.add(t, sine(1100, n) * np.exp(-np.arange(n) / SR / 0.012), vol)

    def render(self) -> np.ndarray:
        out = self.buf[: self.n].copy()
        tail = self.buf[self.n:]
        out[: len(tail)] += tail[: self.n]
        # 곡마다 평균 크기(RMS)를 같게 맞추고, 튀는 부분은 부드럽게 눌러 0.95를 넘지 않게 한다
        out = out * (0.17 / np.sqrt(np.mean(out**2)))
        return np.tanh(out / 0.95) * 0.95


# ---------- 악기 ----------
def lead_sq(f, n):
    return pulse(f, n, 0.25) * env(n, rel=0.02)


def lead_half(f, n):
    return pulse(f, n, 0.5) * env(n, rel=0.02) * 0.8


def bass_tri(f, n):
    return tri(f, n) * env(n, rel=0.02)


def pluck(f, n):
    return (pulse(f, n, 0.5) * 0.4 + tri(f, n)) * env(n, att=0.002, decay=0.22, rel=0.02)


def music_box(f, n):
    return (sine(f, n) + 0.3 * sine(2 * f, n)) * env(n, att=0.002, decay=0.35, rel=0.02)


def soft_lead(f, n):
    t = np.arange(n) / SR
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.5 * t)  # 살짝 떨림
    ph = 2 * np.pi * f * np.cumsum(vib) / SR
    return (np.sin(ph) + 0.15 * np.sin(3 * ph)) * env(n, att=0.02, rel=0.08)


def staccato(f, n):
    return pulse(f, n, 0.25) * env(n, att=0.002, decay=0.06, rel=0.01)


# ---------- 반주 도우미 ----------
CH = {  # 화음 이름 -> 근음(3옥타브)과 구성음(4옥타브)
    "C": ("C3", ["C4", "E4", "G4"]), "G": ("G2", ["G3", "B3", "D4"]), "Am": ("A2", ["A3", "C4", "E4"]),
    "F": ("F2", ["F3", "A3", "C4"]), "E": ("E2", ["E3", "G#3", "B3"]), "Dm": ("D3", ["D4", "F4", "A4"]),
    "Bb": ("Bb2", ["Bb3", "D4", "F4"]), "D": ("D3", ["D4", "F#4", "A4"]), "Bm": ("B2", ["B3", "D4", "F#4"]),
    "A": ("A2", ["A3", "C#4", "E4"]), "Em": ("E3", ["E4", "G4", "B4"]),
    "Fmaj7": ("F2", ["A3", "C4", "E4"]), "Dm7": ("D3", ["F3", "A3", "C4"]), "Gm7": ("G2", ["Bb3", "D4", "F4"]),
    "C7": ("C3", ["Bb3", "E4", "G4"]),
}


def stairs() -> np.ndarray:
    s = Song(150)
    chords = ["C", "G", "Am", "F", "C", "G", "F", "G"]
    s.melody([
        "C5 E5 G5 C6 - G5 E5 G5",
        "D5 G5 B5 D6 - B5 G5 B5",
        "E5 A5 C6 E6 - C6 A5 C6",
        "F5 A5 C6 F6 - - E6 D6",
        "E6 . C6 . G5 . C6 E6",
        "D6 . B5 . G5 . B5 D6",
        "C6 . A5 . F5 A5 C6 F6",
        "G6 - - - D6 - B5 -",
    ], lead_sq, 0.16)
    for b, c in enumerate(chords):
        root, tones = CH[c]
        for k in range(8):  # 통통 튀는 베이스: 근음과 한 옥타브 위
            s.add(s.at(b, k), bass_tri(hz(midi(root) + (12 if k % 2 else 0)), int(s.step * 0.8 * SR)), 0.22)
        for k in range(8):  # 위로 올라가는 분산화음 (16분음표 느낌으로 칸마다 2개)
            for h in range(2):
                m = midi(tones[(k * 2 + h) % 3]) + 12 * ((k * 2 + h) // 3 % 2)
                s.add(s.at(b, k + h / 2), staccato(hz(m), int(s.step / 2 * SR)), 0.05)
        for k in (0, 4):
            s.kick(s.at(b, k), 0.45)
        for k in (2, 6):
            s.snare(s.at(b, k), 0.18)
        for k in range(8):
            s.hat(s.at(b, k + 0.5), 0.06)
    return s.render()


def tetris() -> np.ndarray:
    s = Song(144)
    chords = ["Am", "Am", "F", "G", "Am", "F", "E", "E"]
    s.melody([
        "A4 . C5 E5 A5 - G5 E5",
        "C5 . E5 G5 A5 - E5 C5",
        "F5 - A5 - C6 - A5 F5",
        "G5 - B5 - D6 - B5 G5",
        "E6 - D6 C6 B5 - A5 -",
        "C6 - B5 A5 G5 - F5 -",
        "E5 G#5 B5 E6 - D6 B5 G#5",
        "E5 - - - B4 - E5 -",
    ], lead_half, 0.15)
    for b, c in enumerate(chords):
        root, _ = CH[c]
        for k in range(8):  # 달리는 8분음표 베이스
            s.add(s.at(b, k), bass_tri(hz(midi(root) + (12 if k in (2, 6) else 0)), int(s.step * 0.85 * SR)), 0.26)
        for k in (0, 3, 4):
            s.kick(s.at(b, k), 0.42)
        for k in (2, 6):
            s.snare(s.at(b, k), 0.2)
        for k in range(8):
            s.hat(s.at(b, k + 0.5), 0.05)
    return s.render()


def mole() -> np.ndarray:
    s = Song(132)
    chords = ["F", "Bb", "C", "F", "Dm", "Bb", "C", "C"]
    s.melody([
        "F5 . A5 . C6 . A5 .",
        "D6 . Bb5 . F5 . Bb5 .",
        "C6 . E5 . G5 . C6 E6",
        "F6 . . C6 A5 . F5 .",
        "A5 A5 . F5 D5 . F5 .",
        "Bb5 Bb5 . D6 F6 . D6 .",
        "E6 . D6 . C6 . Bb5 .",
        "G5 . E5 . C5 . . .",
    ], staccato, 0.22, gate=0.6)
    for b, c in enumerate(chords):
        root, tones = CH[c]
        for k in (0, 4):  # 쿵
            s.add(s.at(b, k), bass_tri(hz(midi(root)), int(s.step * 0.7 * SR)), 0.28)
        for k in (2, 6):  # 짝 (화음을 짧게)
            for m in tones:
                s.add(s.at(b, k), staccato(hz(midi(m)), int(s.step * 0.5 * SR)), 0.05)
        s.kick(s.at(b, 0), 0.35)
        s.kick(s.at(b, 4), 0.3)
        for k in (2, 6):
            s.hat(s.at(b, k), 0.07)
        s.wood(s.at(b, 7), 0.06)
    return s.render()


def sacheon() -> np.ndarray:
    s = Song(96)
    chords = ["D", "Bm", "G", "A", "D", "Bm", "G", "A"]
    s.melody([
        "F#5 - A5 - B5 - A5 -",
        "F#5 - E5 - D5 - - -",
        "E5 - F#5 - A5 - D6 -",
        "B5 - A5 - E5 - - -",
        "A5 - B5 - D6 - B5 A5",
        "F#5 - - - E5 - D5 -",
        "E5 - D5 - B4 - D5 E5",
        "D5 - - - - - - -",
    ], pluck, 0.22)
    for b, c in enumerate(chords):
        root, tones = CH[c]
        s.add(s.at(b, 0), sine(hz(midi(root)), int(s.step * 7.5 * SR)) * env(int(s.step * 7.5 * SR), att=0.05, rel=0.4), 0.22)
        for k, m in zip((1, 3, 5, 7), [tones[0], tones[1], tones[2], tones[1]]):  # 엇박에 퉁기는 반주
            s.add(s.at(b, k), pluck(hz(midi(m)), int(s.step * SR)), 0.06)
        s.wood(s.at(b, 0), 0.10)
        s.wood(s.at(b, 4), 0.07)
    return s.render()


def card_flip() -> np.ndarray:
    s = Song(112)
    chords = ["G", "Em", "C", "D", "G", "Em", "C", "D"]
    s.melody([
        "D6 - B5 - G5 - B5 -",
        "E6 - D6 - B5 - - -",
        "C6 - E6 - G6 - E6 -",
        "F#6 - - - D6 - - -",
        "G6 - F#6 - E6 - D6 -",
        "B5 - - - G5 - B5 -",
        "C6 - B5 - A5 - G5 -",
        "A5 - - - - - - -",
    ], music_box, 0.2, gate=1.6)
    CH_D = {"D": ("D3", ["D4", "F#4", "A4"])}
    for b, c in enumerate(chords):
        root, tones = (CH_D | CH)[c]
        for k in (0, 4):
            n = int(s.step * 3.8 * SR)
            s.add(s.at(b, k), tri(hz(midi(root)), n) * env(n, rel=0.1), 0.2)
        for k in range(8):  # 오르골 분산화음
            m = midi(tones[[0, 1, 2, 1][k % 4]]) + 12
            s.add(s.at(b, k), music_box(hz(m), int(s.step * 1.5 * SR)), 0.05)
        s.hat(s.at(b, 2), 0.04)
        s.hat(s.at(b, 6), 0.04)
    return s.render()


def solitaire() -> np.ndarray:
    s = Song(88)
    chords = ["Fmaj7", "Dm7", "Gm7", "C7", "Fmaj7", "Dm7", "Gm7", "C7"]
    s.melody([
        "A5 - - C6 - - A5 G5",
        "F5 - - - - - E5 F5",
        "G5 - - Bb5 - - A5 G5",
        "E5 - - - - - - -",
        "C6 - - A5 - - F6 E6",
        "D6 - - C6 - - A5 -",
        "Bb5 - A5 - G5 - E5 -",
        "F5 - - - - - - -",
    ], soft_lead, 0.2, gate=0.95)
    for b, c in enumerate(chords):
        root, tones = CH[c]
        for k in (0, 4):
            n = int(s.step * 3.6 * SR)
            s.add(s.at(b, k), tri(hz(midi(root)), n) * env(n, rel=0.15), 0.24)
        n = int(s.step * 7.8 * SR)
        for m in tones:  # 부드럽게 깔리는 화음
            s.add(s.at(b, 0), sine(hz(midi(m)), n) * env(n, att=0.15, rel=0.5), 0.05)
        for k in (1, 3, 5, 7):
            s.hat(s.at(b, k), 0.035)
        s.kick(s.at(b, 0), 0.22)
    return s.render()


SONGS = {"stairs": stairs, "tetris": tetris, "mole": mole, "sacheon": sacheon, "card_flip": card_flip, "solitaire": solitaire}


def save(name: str, x: np.ndarray) -> None:
    path = OUT / f"bgm_{name}_v1.wav"
    data = (np.clip(x, -1, 1) * 32767).astype("<i2").tobytes()
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data)
    print(f"{path.name}  {len(x) / SR:.1f}초  {path.stat().st_size // 1024}KB")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name, make in SONGS.items():
        save(name, make())
