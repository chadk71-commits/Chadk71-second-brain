"""Original synthesized sound effects for the HighScore video engine (no samples)."""
import numpy as np
import synth as S
from synth import SR, n_of, pan, st, tt


def _place(buf, x, t, g=1.0, p=0.0):
    x = pan(x, p) if x.ndim == 1 else x
    i = n_of(t)
    j = min(len(buf), i + len(x))
    if j > i:
        buf[i:j] += x[:j - i] * g


def _verb(x, dur=1.2, wet=0.25, seed=301):
    tail = np.concatenate([x, np.zeros((n_of(dur * 0.7), 2))])
    return tail + S.reverb(tail, S.make_ir(dur, seed, 400, 8000)) * wet


def whoosh_short():
    d = 0.42
    n = n_of(d)
    t = np.linspace(0, 1, n)
    env = np.sin(np.pi * t) ** 1.6
    sweep = np.stack([env * (1 - t) ** 0.5, env * t ** 0.5], axis=1)   # left to right
    return S.sweep_noise(d, 500.0, 7000.0, 201, 0.0001, 0.6) * sweep


def whoosh_long():
    d = 1.1
    n = n_of(d)
    t = np.linspace(0, 1, n)
    up = S.sweep_noise(d, 250.0, 6000.0, 205, 0.0001, 0.7)
    env = np.sin(np.pi * t ** 1.4) ** 2
    y = up * np.stack([env * t ** 0.5, env * (1 - t) ** 0.5], axis=1)
    y += st(S.lp(S.noise(n, 207), 220) * env * 0.5)
    return y


def impact_deep():
    y = st(S.boom(2.8, 211, 1.15))
    y[:n_of(1.2)] += S.crash(1.2, 213) * 0.12
    return _verb(y, 1.8, 0.18, 303)[:n_of(3.2)]


def impact_bright():
    d = 1.4
    n = n_of(d)
    t = tt(n)
    y = st(S.boom(1.4, 215, 0.45)) * 0.6
    y += S.crash(1.4, 217) * 0.5
    for i, m in enumerate((74, 78, 81, 86)):
        y += pan(S.bell_note(m, d, 1.6) , (i - 1.5) * 0.4) * 0.22
    return _verb(y * np.exp(-t / 0.7)[:, None], 1.6, 0.25, 305)


def riser_2s():
    return S.riser(2.0, 221)


def glitch_fx():
    import music
    y = np.zeros((n_of(0.35), 2))
    _place(y, music.glitch(0.2, 231), 0.0, 0.9, -0.5)
    _place(y, music.glitch(0.16, 233), 0.14, 0.8, 0.5)
    return y


def tick():
    n = n_of(0.045)
    t = tt(n)
    y = S.sine(2400, n) * np.exp(-t / 0.004) + S.hp(S.noise(n, 241), 4000) * np.exp(-t / 0.002) * 0.5
    return st(S.fade_edges(y, 0.0002, 0.005))


def pop():
    n = n_of(0.13)
    t = tt(n)
    f = 420 + 700 * np.exp(-t / 0.018)
    y = S.sine(f, n) * np.exp(-t / 0.035)
    return st(S.fade_edges(y, 0.0005, 0.01))


def swell_reverse():
    return S.reverse_swell(1.4, 251)


def _coin(seed=0, base=88):
    n = n_of(0.5)
    t = tt(n)
    f1, f2 = float(S.mtof(base)), float(S.mtof(base + 5))
    k = n_of(0.07)
    f = np.where(np.arange(n) < k, f1, f2)
    y = S.square(f, n) * 0.4 + S.sine(f * 2, n) * 0.5 + S.sine(f * 3.01, n) * 0.2
    y = S.lp(y, 9000) * np.exp(-np.maximum(0, t - 0.07) / 0.13)
    return S.fade_edges(y, 0.0005, 0.02)


def coin():
    return _verb(st(_coin()), 0.8, 0.15, 307)


def coins_burst():
    r = S.rng(261)
    y = np.zeros((n_of(1.25), 2))
    times = np.sort(np.concatenate([np.linspace(0, 0.9, 12), r.uniform(0, 0.9, 6)]))
    for i, tm in enumerate(times):
        _place(y, _coin(i, 86 + int(r.integers(0, 4)) * 2), tm, 0.5 * (1 - 0.4 * tm), r.uniform(-0.7, 0.7))
    return _verb(y, 0.9, 0.18, 309)[:n_of(1.7)]


def level_up():
    y = np.zeros((n_of(1.0), 2))
    for i, m in enumerate((74, 78, 81, 86, 90)):
        x = S.pluck_note(m, 0.45) + 0.5 * S.bell_note(m + 12, 0.45, 1.2)
        _place(y, x, i * 0.085, 0.5, (i - 2) * 0.25)
    return _verb(y, 1.2, 0.3, 311)[:n_of(1.5)]


def fanfare_win():
    y = np.zeros((n_of(2.0), 2))
    # da-da-da DAAA: three pickup notes then a held major chord
    for i, (tm, m) in enumerate(((0.0, 69), (0.14, 69), (0.28, 74))):
        for mm in (m, m + 4 if i == 2 else m, m + 12):
            _place(y, S.lead_note(mm, 0.11), tm, 0.3)
    for mm in (74, 78, 81, 86, 90):
        x = S.lead_note(mm, 1.3) * np.exp(-tt(n_of(1.42)) / 0.9)[:, None]
        _place(y, x, 0.44, 0.24)
    _place(y, S.crash(1.5, 271), 0.44, 0.25)
    _place(y, S.boom(1.4, 273, 0.5), 0.44, 0.5)
    for i, m in enumerate((86, 90, 93, 98)):
        _place(y, S.bell_note(m, 0.8, 1.4), 0.6 + i * 0.09, 0.14, (i - 1.5) * 0.4)
    return _verb(y, 1.6, 0.28, 313)[:n_of(2.6)]


def crowd_cheer():
    d = 2.6
    n = n_of(d)
    t = tt(n)
    r = S.rng(281)
    y = np.zeros((n, 2))
    # voices: many slowly wobbling formant bands of noise
    for i in range(14):
        fc = r.uniform(500, 2600)
        nz = S.bp(S.noise(n, 283 + i), fc * 0.82, fc * 1.22)
        wob = 0.55 + 0.45 * np.sin(2 * np.pi * r.uniform(1.5, 6) * t + r.uniform(0, 6))
        y += pan(nz * wob, r.uniform(-0.9, 0.9)) * 0.5
    # applause: a dense rain of tiny claps
    k = n_of(0.012)
    grain_env = np.exp(-tt(k) / 0.003)
    for i in range(520):
        tm = r.uniform(0, d - 0.05)
        g = S.bp(S.noise(k, 1000 + i), 1200, 6000, 1) * grain_env
        _place(y, g, tm, r.uniform(0.25, 0.7), r.uniform(-1, 1))
    env = np.minimum(1, t / 0.35) * np.minimum(1, (d - t) / 1.1) ** 1.4
    y = S.hp(y, 300) * env[:, None]
    return _verb(y, 1.4, 0.3, 315)[:n_of(3.0)] * np.minimum(1, (3.0 - tt(n_of(3.0))) / 0.4)[:, None]


def sparkle():
    r = S.rng(291)
    y = np.zeros((n_of(0.9), 2))
    for i in range(12):
        m = 96 + int(r.choice([0, 2, 4, 7, 9, 12, 14]))
        _place(y, S.bell_note(m, 0.35, 1.0, 2.01), i * 0.045 + r.uniform(0, 0.02), 0.28 * (1 - i / 16), r.uniform(-0.8, 0.8))
    return _verb(y, 1.0, 0.3, 317)[:n_of(1.3)]


def notification():
    y = np.zeros((n_of(0.6), 2))
    _place(y, S.bell_note(81, 0.5, 1.0, 2.0), 0.0, 0.5, -0.1)
    _place(y, S.bell_note(88, 0.5, 1.0, 2.0), 0.12, 0.5, 0.1)
    return _verb(y, 0.8, 0.15, 319)[:n_of(0.9)]


def error_buzz():
    n = n_of(0.34)
    t = tt(n)
    y = S.lp(S.square(110, n) + S.square(116.5, n), 900)
    gate = (np.arange(n) < n_of(0.13)) | (np.arange(n) > n_of(0.18))
    y = y * gate * np.minimum(1, (0.34 - t) / 0.06)
    return st(S.fade_edges(S.lp(y, 1400), 0.004, 0.02)) * 0.7


def stamp():
    n = n_of(0.4)
    t = tt(n)
    y = S.sine(70 + 130 * np.exp(-t / 0.015), n) * np.exp(-t / 0.09)
    y += S.bp(S.noise(n, 331), 400, 3500) * np.exp(-t / 0.012) * 0.8
    y += S.bell_note(93, 0.4, 0.8) * 0.12 * (t > 0.03)
    return _verb(st(np.tanh(y * 1.6)), 0.6, 0.12, 321)[:n_of(0.6)]


def sub_drop():
    d = 1.6
    n = n_of(d)
    t = tt(n)
    f = 28 + 110 * np.exp(-t / 0.28)
    y = S.sine(f, n) * np.minimum(1, t / 0.01) * np.exp(-t / 0.7)
    return st(S.fade_edges(np.tanh(y * 1.4), 0.002, 0.2))


SFX = [
    ('whoosh-short', 'Whoosh (short)', whoosh_short, -4),
    ('whoosh-long', 'Whoosh (long)', whoosh_long, -4),
    ('impact-deep', 'Impact (deep cinematic boom)', impact_deep, -1.5),
    ('impact-bright', 'Impact (bright)', impact_bright, -2),
    ('riser-2s', 'Riser (2 s)', riser_2s, -4),
    ('glitch', 'Glitch stutter', glitch_fx, -6),
    ('tick', 'UI tick', tick, -8),
    ('pop', 'UI pop', pop, -6),
    ('swell-reverse', 'Reverse swell', swell_reverse, -4),
    ('coin', 'Coin', coin, -5),
    ('coins-burst', 'Coins burst', coins_burst, -4),
    ('level-up', 'Level up', level_up, -4),
    ('fanfare-win', 'Win fanfare', fanfare_win, -3),
    ('crowd-cheer', 'Crowd cheer', crowd_cheer, -6),
    ('sparkle', 'Sparkle', sparkle, -6),
    ('notification', 'Notification', notification, -6),
    ('error-buzz', 'Error buzz (soft)', error_buzz, -9),
    ('stamp', 'Approval stamp', stamp, -3),
    ('sub-drop', 'Sub drop', sub_drop, -2),
]


def render_all():
    out = []
    for sid, title, fn, peak_db in SFX:
        y = np.asarray(fn(), float)
        y = y - y.mean(axis=0)
        y = S.fade_edges(y, 0.0005, 0.012)
        y = y / max(1e-9, np.abs(y).max()) * 10 ** (peak_db / 20)
        out.append((sid, title, y))
    return out
