"""날씨 앰비언스 (BGM 위에 겹쳐 재생하는 루프용 효과음, 스테레오)
- rain: 빗소리 바탕 + 잔빗방울 + 처마 낙숫물
- heat: 말매미(지속 울음) 여러 마리 + 참매미(맴맴) 가끔
"""
import sys
import numpy as np
import scipy.signal as ss
import scipy.io.wavfile as wf

SR = 44100
LOOP = 40.0            # 루프 길이(초)
XF = 3.0               # 이음새 크로스페이드(초)
N = int((LOOP + XF) * SR)
rng = np.random.default_rng(11)


def bp(x, lo, hi, order=2):
    return ss.sosfilt(ss.butter(order, [lo, hi], 'bandpass', fs=SR, output='sos'), x)


def lp(x, fc, order=2):
    return ss.sosfilt(ss.butter(order, fc, 'lp', fs=SR, output='sos'), x)


def pink(n):
    w = rng.standard_normal(n)
    b, a = [0.049922035, -0.095993537, 0.050612699, -0.004408786], [1, -2.494956002, 2.017265875, -0.522189400]
    return ss.lfilter(b, a, w)


def slow_wobble(n, rate, depth):
    t = np.arange(n) / SR
    ph = rng.uniform(0, 2 * np.pi, 3)
    w = sum(np.sin(2 * np.pi * rate * k * t + ph[i]) / k for i, k in enumerate((1, 1.7, 2.9)))
    return 1 + depth * w / 1.8


def place(buf, sig, i):
    j = min(len(buf), i + len(sig))
    if i < len(buf):
        buf[i:j] += sig[:j - i]


def loopify(x):
    """끝 XF초를 앞부분에 이퀄파워 크로스페이드 → 끊김 없는 LOOP초 루프"""
    L, F = int(LOOP * SR), int(XF * SR)
    out = x[:L].copy()
    g = np.linspace(0, 1, F)[:, None]
    out[:F] = x[:F] * np.sin(g * np.pi / 2) + x[L:L + F] * np.cos(g * np.pi / 2)
    return out


# ---------------- 비 ----------------
def rain():
    out = np.zeros((N, 2))
    for ch in range(2):
        base = bp(pink(N), 300, 9000) * slow_wobble(N, 0.07, 0.25)
        hiss = bp(rng.standard_normal(N), 4000, 12000) * 0.25
        out[:, ch] = 0.5 * base / np.std(base) * 0.12 + hiss * 0.12
    # 잔빗방울(톡톡)
    for _ in range(int(70 * (LOOP + XF))):
        i = rng.integers(0, N)
        n = int(rng.uniform(0.004, 0.015) * SR)
        t = np.arange(n) / SR
        f = rng.uniform(1800, 6500)
        s = rng.standard_normal(n) * np.exp(-t / (n / SR / 4))
        s = bp(s, f * 0.7, min(f * 1.4, 20000))
        pan = rng.uniform(0, 1)
        amp = rng.uniform(0.02, 0.09)
        place(out[:, 0], s * amp * np.sqrt(1 - pan), i)
        place(out[:, 1], s * amp * np.sqrt(pan), i)
    # 처마 낙숫물(퐁) - 가끔, 귀엽게
    t_cur = 0.5
    while t_cur < LOOP + XF:
        n = int(0.12 * SR); t = np.arange(n) / SR
        f0 = rng.uniform(900, 1500)
        f = f0 * (0.65 + 0.35 * np.exp(-t * 60))
        s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 35) * np.minimum(1, t / 0.001)
        pan = rng.uniform(0.2, 0.8)
        amp = rng.uniform(0.05, 0.1)
        i = int(t_cur * SR)
        place(out[:, 0], s * amp * np.sqrt(1 - pan), i)
        place(out[:, 1], s * amp * np.sqrt(pan), i)
        t_cur += rng.uniform(0.9, 2.8)
    return out


# ---------------- 매미 ----------------
# 실제 매미는 배의 진동막(tymbal)이 초당 수백 번 '딸깍'거리고, 그 딸깍마다
# 몸통이 4~6kHz로 짧게 울린다. → 딸깍 펄스열 * 짧은 공명음으로 합성.
def click_kernel(fc, decay_ms=1.2):
    n = int(0.006 * SR); t = np.arange(n) / SR
    k = (np.sin(2 * np.pi * fc * t) + 0.35 * np.sin(2 * np.pi * fc * 1.9 * t)) * np.exp(-t / (decay_ms / 1000))
    return k / np.abs(k).max()


def click_train(rate, amp, jitter=0.04):
    """rate, amp: 샘플별 배열. 순간 반복수(Hz)에 맞춰 펄스를 찍는다."""
    jit = 1 + jitter * rng.standard_normal(len(rate))
    ph = np.cumsum(rate * jit) / SR
    idx = np.nonzero(np.diff(np.floor(ph)) > 0)[0]
    imp = np.zeros(len(rate))
    imp[idx] = amp[idx] * rng.uniform(0.7, 1.0, len(idx))
    return imp


def malmaemi(dur, fc, rate0):
    """말매미: '치이이이이-' 길게 이어지며 천천히 부풀었다 잦아드는 울음"""
    n = int(dur * SR); t = np.arange(n) / SR
    swell = np.sin(np.pi * t / dur) ** 0.5
    pulsing = 1 - 0.35 * (0.5 + 0.5 * np.sin(2 * np.pi * rng.uniform(5, 8) * t))
    rate = np.full(n, float(rate0))
    imp = click_train(rate, swell * pulsing, jitter=0.15)
    return ss.fftconvolve(imp, click_kernel(fc))[:n]


def chammaemi(reps, fc):
    """참매미: '맴-맴-맴-맴 매애앰' 음절 반복, 마지막 음절은 길게 내려감"""
    out = []
    for k in range(reps):
        last = k == reps - 1
        d = 0.75 if last else rng.uniform(0.22, 0.28)
        n = int(d * SR); t = np.arange(n) / SR
        u = t / d
        e = np.sin(np.pi * u) ** 0.7
        rate = 420 * (0.75 + 0.35 * np.sin(np.pi * u)) * ((1 - 0.25 * u) if last else 1)
        f = fc * ((1 - 0.12 * u) if last else (0.95 + 0.08 * np.sin(np.pi * u)))
        imp = click_train(rate, e)
        # 음절 안에서 공명이 살짝 휘도록 두 커널을 섞음 ('매-앰' 느낌)
        a = ss.fftconvolve(imp * (1 - u), click_kernel(f.mean() * 1.04, 1.5))[:n]
        b = ss.fftconvolve(imp * u, click_kernel(f.mean() * 0.94, 1.5))[:n]
        out.append(a + b)
        out.append(np.zeros(int(0.07 * SR)))
    return np.concatenate(out)


def heat():
    out = np.zeros((N, 2))
    # 멀리 매미 떼: 말매미 여러 마리를 작게, 고음 깎아서
    for ch in range(2):
        far = np.zeros(N)
        for _ in range(4):
            dur = LOOP + XF
            s = malmaemi(dur, rng.uniform(4200, 5600), rng.uniform(180, 260))
            far += np.roll(s, rng.integers(0, N))
        far = lp(far, 4500)
        out[:, ch] += 0.25 * far / (np.std(far) + 1e-9) * 0.04
    # 말매미 (가까움/중간)
    for amp, fc_rng, gap in [(0.10, (4300, 5000), (3, 7)),
                             (0.06, (4800, 5600), (2, 5))]:
        t_cur = rng.uniform(0, 3)
        while t_cur < LOOP + XF:
            dur = rng.uniform(6, 12)
            s = malmaemi(dur, rng.uniform(*fc_rng), rng.uniform(320, 420))
            s /= np.abs(s).max() + 1e-9
            if amp < 0.08:
                s = lp(s, 6000)
            pan = rng.uniform(0.15, 0.85)
            i = int(t_cur * SR)
            place(out[:, 0], s * amp * np.sqrt(1 - pan), i)
            place(out[:, 1], s * amp * np.sqrt(pan), i)
            t_cur += dur + rng.uniform(*gap)
    return lp(out.T, 9000).T


def finish(x, rms):
    x = loopify(x)
    x *= rms / np.sqrt((x ** 2).mean())
    return np.clip(x, -0.95, 0.95).astype(np.float32)


if __name__ == '__main__':
    od = sys.argv[1]
    r = finish(rain(), 0.10)
    h = finish(heat(), 0.07)
    wf.write(f'{od}/weather_rain.wav', SR, r)
    wf.write(f'{od}/weather_heat.wav', SR, h)

    # BGM과 겹쳐 들어보는 미리듣기 (앰비언스는 루프 2번 = 80초)
    for name, amb, bgm, bgm_gain in [('preview_rain_night', r, 'home_night', 0.8),
                                     ('preview_heat_day', h, 'home_day', 0.85)]:
        _, b = wf.read(f'{od}/{bgm}.wav')
        a = np.concatenate([amb, amb])[:len(b)]
        mix = b[:, None] * bgm_gain + a
        mix = (mix * min(1.0, 0.95 / np.abs(mix).max())).astype(np.float32)
        wf.write(f'{od}/{name}.wav', SR, mix)
    print('ok')
