"""홈 화면 BGM 데모 생성기 (낮/밤 버전 공용 악보)
- 96 BPM, F장조, 4/4, 32마디 = 80초, 끊김 없는 루프
- 낮/밤은 같은 템포·조·길이라서 같은 재생 위치에서 크로스페이드 가능
"""
import numpy as np
import scipy.signal as ss
import scipy.io.wavfile as wf

SR = 44100
BPM = 96
E = 60 / BPM / 2            # 8분음표 길이(초)
BARS = 32
L = int(round(BARS * 8 * E * SR))
TAIL = SR * 4
rng = np.random.default_rng(7)

NOTE = {'C': 0, 'C#': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7,
        'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11}


def m(name):
    p, o = name[:-1], int(name[-1])
    return 12 * (o + 1) + NOTE[p]


def hz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


# ---------------- 악보 ----------------
A = [
    [('A4', 2), ('C5', 2), ('D5', 1), ('C5', 1), ('A4', 2)],
    [('G4', 2), ('A4', 2), ('C5', 4)],
    [('D5', 2), ('F5', 2), ('D5', 1), ('C5', 1), ('A4', 2)],
    [('C5', 3), ('A4', 1), ('G4', 4)],
    [('A4', 2), ('C5', 2), ('D5', 1), ('C5', 1), ('F5', 2)],
    [('E5', 2), ('D5', 2), ('C5', 4)],
    [('D5', 2), ('C5', 2), ('A4', 2), ('G4', 2)],
    [('F4', 4), (None, 4)],
]
A2 = A[:6] + [
    [('D5', 2), ('F5', 2), ('E5', 2), ('C5', 2)],
    [('F5', 6), (None, 2)],
]
B = [
    [('F5', 4), ('D5', 4)],
    [('E5', 4), ('C5', 4)],
    [('C5', 2), ('A4', 2), ('E5', 4)],
    [('D5', 6), (None, 2)],
    [('D5', 2), ('F5', 2), ('D5', 2), ('Bb4', 2)],
    [('C5', 2), ('E5', 2), ('G5', 4)],
    [('F5', 2), ('D5', 2), ('Bb4', 2), ('A4', 2)],
    [('G4', 2), ('A4', 2), ('Bb4', 2), ('C5', 2)],
]
MELODY = A + A2 + B + A

CH = {  # 근음(베이스용), 코드 구성음(피치클래스 이름)
    'F': ('F', ['F', 'A', 'C']), 'Am': ('A', ['A', 'C', 'E']),
    'Bb': ('Bb', ['Bb', 'D', 'F']), 'C': ('C', ['C', 'E', 'G']),
    'Dm': ('D', ['D', 'F', 'A']), 'Gm7': ('G', ['G', 'Bb', 'D', 'F']),
    'C7': ('C', ['C', 'E', 'G', 'Bb']),
}
CA = [['F'], ['Am'], ['Bb'], ['C'], ['F'], ['Am'], ['Bb', 'C'], ['F']]
CB = [['Bb'], ['C'], ['Am'], ['Dm'], ['Bb'], ['C'], ['Gm7'], ['C7']]
CHORDS = CA + CA + CB + CA
SECTION = ['A1'] * 8 + ['A2'] * 8 + ['B'] * 8 + ['A3'] * 8


def chord_at(bar, eighth):
    cs = CHORDS[bar]
    return cs[min(eighth * len(cs) // 8, len(cs) - 1)]


def tones(chord, octave):
    root, ts = CH[chord]
    out, base = [], None
    for t in ts:
        x = m(t + str(octave))
        if base is not None and x < base:
            x += 12
        base = x if base is None else base
        out.append(x)
    return sorted(out)


# ---------------- 악기 ----------------
def env(n, a, d, s, r_n, total):
    e = np.ones(total)
    na, nd = max(1, int(a * SR)), max(1, int(d * SR))
    e[:na] = np.linspace(0, 1, na)
    e[na:na + nd] = np.linspace(1, s, len(e[na:na + nd]))
    e[na + nd:n] = s
    rel = total - n
    if rel > 0:
        last = e[n - 1] if n > 0 else s
        e[n:] = last * np.exp(-np.arange(rel) / (r_n * SR))
    return e


def phase(f, total, vib=0.0, vib_delay=0.18):
    t = np.arange(total) / SR
    ramp = np.clip((t - vib_delay) / 0.25, 0, 1)
    inst = f * (1 + vib * ramp * np.sin(2 * np.pi * 5.2 * t))
    return np.cumsum(inst) / SR


def pulse_lead(f, dur, vel, duty=0.25):
    n = int(dur * SR); tot = n + int(0.3 * SR)
    ph = phase(f, tot, vib=0.004) % 1
    w = np.where(ph < duty, 1.0, -1.0); w -= w.mean()
    return 0.22 * vel * w * env(n, 0.008, 0.12, 0.65, 0.06, tot)


def flute_lead(f, dur, vel):
    n = int(dur * SR); tot = n + int(0.4 * SR)
    ph = phase(f, tot, vib=0.006, vib_delay=0.12)
    w = np.sin(2 * np.pi * ph) + 0.25 * np.sin(4 * np.pi * ph) + 0.08 * np.sin(6 * np.pi * ph)
    w += 0.015 * rng.standard_normal(tot)  # 숨소리 약간
    return 0.30 * vel * w * env(n, 0.05, 0.15, 0.8, 0.12, tot)


def tri_bass(f, dur, vel):
    n = int(dur * SR); tot = n + int(0.08 * SR)
    ph = phase(f, tot) % 1
    w = 2 * np.abs(2 * ph - 1) - 1
    w = np.round(w * 8) / 8  # 4비트 삼각파 느낌(NES 스타일 계단)
    return 0.42 * vel * w * env(n, 0.004, 0.05, 0.9, 0.03, tot)


def kalimba(f, dur, vel):
    tot = int(1.2 * SR); t = np.arange(tot) / SR
    w = (np.sin(2 * np.pi * f * t) * np.exp(-t * 4.5)
         + 0.35 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 9)
         + 0.12 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 30))
    w *= np.minimum(1, t / 0.002)
    return 0.16 * vel * w


def music_box(f, dur, vel):
    tot = int(2.0 * SR); t = np.arange(tot) / SR
    w = (np.sin(2 * np.pi * f * t) * np.exp(-t * 2.2)
         + 0.25 * np.sin(2 * np.pi * f * 3.01 * t) * np.exp(-t * 6)
         + 0.08 * np.sin(2 * np.pi * f * 6.1 * t) * np.exp(-t * 14))
    w *= np.minimum(1, t / 0.003)
    return 0.12 * vel * w


def pad(f, dur, vel):
    n = int(dur * SR); tot = n + int(0.6 * SR)
    out = np.zeros(tot)
    for det in (-0.004, 0.004):
        ph = phase(f * (1 + det), tot) % 1
        out += np.where(ph < 0.5, 1.0, -1.0)
    return 0.035 * vel * out * env(n, 0.35, 0.3, 0.85, 0.35, tot)


def kick(vel):
    tot = int(0.18 * SR); t = np.arange(tot) / SR
    f = 50 + 110 * np.exp(-t * 35)
    return 0.45 * vel * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 22)


_hp = ss.butter(2, 7000, 'hp', fs=SR, output='sos')
_bp = ss.butter(2, [1200, 5000], 'bandpass', fs=SR, output='sos')


def hat(vel, decay=40):
    tot = int(0.08 * SR); t = np.arange(tot) / SR
    nz = ss.sosfilt(_hp, rng.standard_normal(tot))
    return 0.10 * vel * nz * np.exp(-t * decay)


def snare(vel):
    tot = int(0.2 * SR); t = np.arange(tot) / SR
    nz = ss.sosfilt(_bp, rng.standard_normal(tot))
    body = np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30)
    return 0.16 * vel * (nz * np.exp(-t * 18) + 0.5 * body)


# ---------------- 렌더링 ----------------
def place(buf, sig, t_sec):
    i = int(round(t_sec * SR))
    j = min(len(buf), i + len(sig))
    buf[i:j] += sig[:j - i]


def delay_fx(x, time, fb, mix, taps=5):
    out = x.copy(); d = int(time * SR)
    for k in range(1, taps + 1):
        g = mix * fb ** (k - 1)
        out[d * k:] += g * x[:len(x) - d * k]
    return out


def lowpass(x, fc):
    return ss.sosfilt(ss.butter(2, fc, 'lp', fs=SR, output='sos'), x)


def render(mode):
    day = mode == 'day'
    N = L + TAIL
    lead, bass, arp, pd, drum = (np.zeros(N) for _ in range(5))

    # 멜로디
    for bar, notes in enumerate(MELODY):
        pos = bar * 8
        sec = SECTION[bar]
        for name, d in notes:
            if name:
                v = 0.9 if sec != 'B' else 0.85
                f = hz(m(name))
                sig = pulse_lead(f, d * E * 0.92, v) if day else flute_lead(f, d * E * 0.96, v * 0.9)
                place(lead, sig, pos * E)
            pos += d

    for bar in range(BARS):
        sec = SECTION[bar]
        t0 = bar * 8 * E
        # 베이스
        for beat in range(4):
            ch = chord_at(bar, beat * 2)
            root = m(CH[ch][0] + '2')
            if root < m('E2'):
                root += 12
            if day:
                pat = [root, root + 7, root + 12, root + 7]
                place(bass, tri_bass(hz(pat[beat]), E * 1.7, 1.0), t0 + beat * 2 * E)
            elif beat % 2 == 0:
                place(bass, tri_bass(hz(root), E * 3.6, 0.8), t0 + beat * 2 * E)

        # 아르페지오 (낮: 칼림바 / 밤: 오르골)
        for e8 in range(8):
            ch = chord_at(bar, e8)
            tn = tones(ch, 5 if day else 6)
            seq = tn + [tn[0] + 12] + tn[::-1][1:]
            note = seq[e8 % len(seq)]
            if day:
                if sec == 'A1' and e8 % 4 != 0:
                    continue
                if sec == 'B' and e8 % 2 == 1:
                    continue
                place(arp, kalimba(hz(note), 0, 0.9 if e8 % 2 == 0 else 0.6), t0 + e8 * E)
            else:
                if sec in ('A1', 'A3') and e8 % 2 == 1:
                    continue
                if sec == 'A2' and e8 % 4 == 3:
                    continue
                place(arp, music_box(hz(note), 0, 0.9 if e8 % 2 == 0 else 0.55), t0 + e8 * E)

        # 패드 (밤 전용, 낮은 B구간만 아주 살짝)
        if (not day) or sec == 'B':
            for half, ch in enumerate(CHORDS[bar]):
                span = 8 // len(CHORDS[bar])
                for x in tones(ch, 4):
                    place(pd, pad(hz(x), span * E * 0.98, 1.0 if not day else 0.6), t0 + half * span * E)

        # 드럼
        for e8 in range(8):
            t = t0 + e8 * E
            if day:
                if e8 % 2 == 1:
                    place(drum, hat(0.9 if sec != 'A1' else 0.6), t)
                if e8 == 0 or (sec != 'A1' and e8 == 5):
                    place(drum, kick(0.9), t)
                if sec != 'A1' and e8 in (2, 6):
                    place(drum, snare(0.6 if sec == 'B' else 0.75), t)
            else:
                if e8 % 2 == 1:
                    place(drum, hat(0.45, decay=25), t)  # 쉐이커
                if e8 == 0 and sec != 'A1':
                    place(drum, kick(0.5), t)

    lead = lowpass(lead, 5000 if day else 3000)
    lead = delay_fx(lead, E * 1.5, 0.35, 0.18 if day else 0.3)
    arp = delay_fx(arp, E * 3, 0.3, 0.15 if day else 0.25)
    mix = lead + 0.95 * bass + arp + pd + 0.9 * drum
    if not day:
        mix = lowpass(mix, 7000)

    # 루프 이음새: 끝에서 넘친 잔향을 앞부분에 겹쳐서 이음새 없이 반복
    mix[:TAIL] += mix[L:L + TAIL]
    mix = mix[:L]
    mix = np.tanh(mix * 1.1) / np.tanh(1.1)
    target = 0.20 if day else 0.16  # 밤은 낮보다 조금 작게
    mix *= target / np.sqrt((mix ** 2).mean())
    mix = np.clip(mix, -0.95, 0.95)
    return mix.astype(np.float32)


if __name__ == '__main__':
    import sys
    outdir = sys.argv[1]
    day = render('day'); night = render('night')
    wf.write(f'{outdir}/home_day.wav', SR, day)
    wf.write(f'{outdir}/home_night.wav', SR, night)

    # 낮→밤 전환 데모: 낮 40초 재생 후 같은 위치에서 3초 크로스페이드
    s, fl = int(40 * SR), int(3 * SR)
    fade = np.linspace(0, 1, fl)
    demo = day.copy()
    demo[s:s + fl] = day[s:s + fl] * np.cos(fade * np.pi / 2) + night[s:s + fl] * np.sin(fade * np.pi / 2)
    demo[s + fl:] = night[s + fl:]
    wf.write(f'{outdir}/day_to_night_demo.wav', SR, demo.astype(np.float32))
    print('length sec', L / SR)
