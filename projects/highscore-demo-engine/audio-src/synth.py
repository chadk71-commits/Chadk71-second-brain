"""Small numpy/scipy synthesis toolkit used by build_audio.py.

Everything here is generated from maths (oscillators, noise, filters). There are no samples and no
third-party recordings, so the output is original and free to use commercially.
"""
import functools
import numpy as np
from scipy import signal
from scipy.ndimage import maximum_filter1d, minimum_filter1d, uniform_filter1d

SR = 48000


def mtof(m):
    return 440.0 * 2.0 ** ((np.asarray(m, float) - 69.0) / 12.0)


def rng(seed):
    return np.random.default_rng(int(seed) & 0x7FFFFFFF)


def n_of(sec):
    return int(round(sec * SR))


def tt(n):
    return np.arange(n) / SR


# ---------------------------------------------------------------- oscillators
def saw(freq, n, ph=0.0):
    """Band-limited (polyBLEP) sawtooth. freq may be a scalar or an array of length n."""
    f = np.broadcast_to(np.asarray(freq, float), (n,))
    dt = f / SR
    t = (ph + np.cumsum(dt)) % 1.0
    s = 2.0 * t - 1.0
    m = t < dt
    x = t[m] / dt[m]
    s[m] -= x + x - x * x - 1.0
    m = t > 1.0 - dt
    x = (t[m] - 1.0) / dt[m]
    s[m] -= x * x + x + x + 1.0
    return s


def square(freq, n, ph=0.0):
    return 0.5 * (saw(freq, n, ph) - saw(freq, n, ph + 0.5))


def sine(freq, n, ph=0.0):
    f = np.broadcast_to(np.asarray(freq, float), (n,))
    return np.sin(2 * np.pi * (ph + np.cumsum(f) / SR))


def noise(n, seed):
    return rng(seed).uniform(-1.0, 1.0, n)


# -------------------------------------------------------------------- filters
@functools.lru_cache(maxsize=None)
def _sos(kind, lo, hi, order):
    ny = SR / 2
    if kind == 'low':
        return signal.butter(order, min(lo, ny * 0.98) / ny, 'low', output='sos')
    if kind == 'high':
        return signal.butter(order, lo / ny, 'high', output='sos')
    return signal.butter(order, [lo / ny, min(hi, ny * 0.98) / ny], 'band', output='sos')


def lp(x, fc, order=2):
    return signal.sosfilt(_sos('low', float(fc), 0.0, order), x, axis=0)


def hp(x, fc, order=2):
    return signal.sosfilt(_sos('high', float(fc), 0.0, order), x, axis=0)


def bp(x, lo, hi, order=2):
    return signal.sosfilt(_sos('band', float(lo), float(hi), order), x, axis=0)


def peak_eq(x, fc, gain_db, q=1.0):
    """RBJ peaking EQ."""
    a = 10 ** (gain_db / 40.0)
    w = 2 * np.pi * fc / SR
    al = np.sin(w) / (2 * q)
    b = [1 + al * a, -2 * np.cos(w), 1 - al * a]
    aa = [1 + al / a, -2 * np.cos(w), 1 - al / a]
    return signal.lfilter(np.array(b) / aa[0], np.array(aa) / aa[0], x, axis=0)


def shelf_hi(x, fc, gain_db):
    a = 10 ** (gain_db / 40.0)
    w = 2 * np.pi * fc / SR
    al = np.sin(w) / 2 * np.sqrt(2.0)
    c = np.cos(w)
    sq = 2 * np.sqrt(a) * al
    b = [a * ((a + 1) + (a - 1) * c + sq), -2 * a * ((a - 1) + (a + 1) * c), a * ((a + 1) + (a - 1) * c - sq)]
    aa = [(a + 1) - (a - 1) * c + sq, 2 * ((a - 1) - (a + 1) * c), (a + 1) - (a - 1) * c - sq]
    return signal.lfilter(np.array(b) / aa[0], np.array(aa) / aa[0], x, axis=0)


# ------------------------------------------------------------------ envelopes
def adsr(n, a=0.005, d=0.1, s=0.7, r=0.08):
    """Attack / decay / sustain, with the release INSIDE the n samples."""
    e = np.full(n, s, float)
    na, nd, nr = max(1, n_of(a)), max(1, n_of(d)), max(1, n_of(r))
    na = min(na, n)
    e[:na] = np.linspace(0, 1, na, endpoint=False)
    k = min(nd, n - na)
    if k > 0:
        e[na:na + k] = 1 + (s - 1) * (1 - np.exp(-np.linspace(0, 5, k)))
    nr = min(nr, n)
    e[-nr:] *= np.linspace(1, 0, nr)
    return e


def fade_edges(x, a=0.002, r=0.004):
    n = len(x)
    na, nr = min(n, n_of(a)), min(n, n_of(r))
    e = np.ones(n)
    e[:na] = np.linspace(0, 1, na, endpoint=False)
    e[-nr:] *= np.linspace(1, 0, nr)
    return x * (e if x.ndim == 1 else e[:, None])


def pan(x, p):
    """Mono -> stereo, equal power. p in [-1, 1]."""
    a = (p + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], axis=1)


def st(x):
    return x if x.ndim == 2 else np.stack([x, x], axis=1)


# ---------------------------------------------------------------- instruments
def supersaw(freq, dur, voices=5, detune=0.011, seed=1, width=0.9):
    n = n_of(dur)
    r = rng(seed)
    out = np.zeros((n, 2))
    for v in range(voices):
        d = 0.0 if voices == 1 else (v / (voices - 1) - 0.5) * 2 * detune
        s = saw(freq * (1 + d), n, r.uniform())
        p = 0.0 if voices == 1 else (v / (voices - 1) - 0.5) * 2 * width * (1 if v % 2 else -1)
        out += pan(s, p)
    return out / np.sqrt(voices)


@functools.lru_cache(maxsize=4096)
def pad_note(midi, dur, bright=0.5, seed=1):
    """Detuned-saw pad with a slow filter opening. Release tail of 0.35 s is appended."""
    full = dur + 0.35
    n = n_of(full)
    x = supersaw(float(mtof(midi)), full, voices=7, detune=0.009, seed=seed + int(midi))
    x += 0.35 * supersaw(float(mtof(midi + 12)), full, voices=3, detune=0.006, seed=seed + 77 + int(midi))
    dark, mid, hi = lp(x, 650), lp(x, 1900), lp(x, 5200)
    t = tt(n) / full
    m = np.clip(bright * (0.55 + 0.45 * np.sin(np.pi * t)), 0, 1)[:, None]
    y = dark * (1 - m) + (mid * 0.7 + hi * 0.3) * m
    e = np.ones(n)
    na, nr = n_of(0.07), n_of(0.35)
    e[:na] = np.linspace(0, 1, na)
    e[-nr:] = np.linspace(1, 0, nr) ** 1.5
    return y * e[:, None]


@functools.lru_cache(maxsize=4096)
def pluck_note(midi, dur=0.4, bright=1.0, seed=3):
    n = n_of(dur)
    f = float(mtof(midi))
    r = rng(seed + int(midi))
    x = saw(f, n, r.uniform()) * 0.7 + square(f * 1.003, n, r.uniform()) * 0.5
    t = tt(n)
    e = np.exp(-t / 0.055) * bright
    y = lp(x, 800) * (1 - e) + lp(x, 6500) * e
    return fade_edges(y * np.exp(-t / (dur * 0.42)), 0.001, 0.01)


@functools.lru_cache(maxsize=4096)
def bass_note(midi, dur, drive=1.6, bright=0.6):
    n = n_of(dur)
    f = float(mtof(midi))
    x = saw(f, n, 0.1) * 0.7 + saw(f * 1.006, n, 0.6) * 0.45
    t = tt(n)
    e = np.exp(-t / 0.09) * bright
    y = lp(x, 220) * (1 - e) + lp(x, 1500) * e
    y = y + 0.9 * sine(f, n)                                   # solid fundamental
    y = np.tanh(y * drive) / np.tanh(drive)
    return y * adsr(n, 0.004, 0.12, 0.75, min(0.03, dur / 3))


@functools.lru_cache(maxsize=4096)
def lead_note(midi, dur, seed=5):
    full = dur + 0.12
    n = n_of(full)
    f = float(mtof(midi))
    t = tt(n)
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.6 * t) * np.clip((t - 0.14) / 0.2, 0, 1)
    r = rng(seed + int(midi))
    x = np.zeros((n, 2))
    for i, d in enumerate((-0.007, 0.0, 0.007)):
        x += pan(saw(f * vib * (1 + d), n, r.uniform()), (i - 1) * 0.6)
    x += st(square(f * vib * 0.5, n, 0.2)) * 0.5
    e = np.exp(-t / 0.12)[:, None]
    y = lp(x, 2600) * (1 - 0.6 * e) + lp(x, 7000) * (0.25 + 0.6 * e)
    env = np.ones(n)
    na, nr = n_of(0.008), n_of(0.12)
    env[:na] = np.linspace(0, 1, na)
    env[-nr:] = np.linspace(1, 0, nr)
    return y * env[:, None] * 0.6


@functools.lru_cache(maxsize=4096)
def bell_note(midi, dur=1.2, index=2.2, ratio=3.5):
    n = n_of(dur)
    f = float(mtof(midi))
    t = tt(n)
    mod = np.sin(2 * np.pi * f * ratio * t) * index * np.exp(-t / 0.18)
    y = np.sin(2 * np.pi * f * t + mod) * np.exp(-t / (dur * 0.3))
    y += 0.3 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t / (dur * 0.15))
    return fade_edges(y, 0.001, 0.02)


# ---------------------------------------------------------------------- drums
@functools.lru_cache(maxsize=64)
def kick(punch=1.0, length=0.42):
    n = n_of(length)
    t = tt(n)
    f = 44 + 150 * np.exp(-t / 0.028) + 40 * np.exp(-t / 0.09)
    body = sine(f, n) * np.exp(-t / 0.19)
    click = hp(noise(n, 11), 2500) * np.exp(-t / 0.0035) * 0.5
    y = np.tanh((body * 1.5 + click) * punch * 1.3)
    return fade_edges(y, 0.0003, 0.02)


@functools.lru_cache(maxsize=64)
def snare(seed=21, tone=1.0):
    n = n_of(0.34)
    t = tt(n)
    nz = bp(noise(n, seed), 900, 9000) * np.exp(-t / 0.085)
    tn = sine(185 + 60 * np.exp(-t / 0.02), n) * np.exp(-t / 0.055) * tone
    return fade_edges(np.tanh((nz * 1.1 + tn * 0.9) * 1.4), 0.0003, 0.02)


@functools.lru_cache(maxsize=64)
def clap(seed=31):
    n = n_of(0.36)
    t = tt(n)
    nz = bp(noise(n, seed), 1000, 5500)
    e = np.zeros(n)
    for d in (0.0, 0.011, 0.022):
        k = n_of(d)
        e[k:] = np.maximum(e[k:], np.exp(-(t[:n - k]) / 0.009))
    k = n_of(0.03)
    e[k:] = np.maximum(e[k:], 0.75 * np.exp(-(t[:n - k]) / 0.085))
    return fade_edges(nz * e * 1.6, 0.0003, 0.02)


@functools.lru_cache(maxsize=64)
def hat(open_=False, seed=41):
    n = n_of(0.3 if open_ else 0.07)
    t = tt(n)
    nz = hp(noise(n, seed), 7500, 4)
    # a little metallic ring
    ring = sum(square(f, n, 0.1 * i) for i, f in enumerate((4107.0, 5411.0, 6833.0, 8121.0))) * 0.12
    y = (nz + hp(ring, 6000)) * np.exp(-t / (0.085 if open_ else 0.017))
    return fade_edges(y, 0.0002, 0.006)


@functools.lru_cache(maxsize=16)
def crash(length=2.4, seed=51):
    n = n_of(length)
    t = tt(n)
    a = hp(noise(n, seed), 3200) * np.exp(-t / (length * 0.3))
    b = hp(noise(n, seed + 1), 3200) * np.exp(-t / (length * 0.3))
    y = np.stack([a, b * 0.9 + a * 0.1], axis=1)
    y += st(bp(noise(n, seed + 2), 5000, 11000) * np.exp(-t / 0.12)) * 0.8
    return fade_edges(y, 0.0005, 0.08)


@functools.lru_cache(maxsize=16)
def boom(length=2.6, seed=61, size=1.0):
    """Cinematic low impact: sub sweep + thump + a little air."""
    n = n_of(length)
    t = tt(n)
    sub = sine(33 + 62 * np.exp(-t / 0.07), n) * np.exp(-t / (0.75 * size))
    thump = lp(noise(n, seed), 160) * np.exp(-t / 0.16) * 2.4
    air = bp(noise(n, seed + 1), 300, 2400) * np.exp(-t / 0.05) * 0.7
    y = np.tanh((sub * 1.3 + thump + air) * 1.5)
    return fade_edges(y, 0.0003, 0.15)


@functools.lru_cache(maxsize=16)
def tom(midi=45):
    n = n_of(0.3)
    t = tt(n)
    f = float(mtof(midi))
    y = sine(f * (1 + 0.6 * np.exp(-t / 0.03)), n) * np.exp(-t / 0.11)
    y += lp(noise(n, 71 + midi), 900) * np.exp(-t / 0.02) * 0.4
    return fade_edges(np.tanh(y * 1.6), 0.0003, 0.02)


# ------------------------------------------------------------------------- fx
@functools.lru_cache(maxsize=32)
def sweep_noise(dur, f0=250.0, f1=9000.0, seed=81, shape=2.0, bw=0.55):
    """Noise through a band that glides from f0 to f1 (bank of fixed bands, cross-faded)."""
    n = n_of(dur)
    nzl, nzr = noise(n, seed), noise(n, seed + 1)
    bands = np.geomspace(120, 14000, 28)
    t = np.linspace(0, 1, n)
    centre = np.log(f0) + (np.log(f1) - np.log(f0)) * t ** (1.0 if f1 > f0 else 0.7)
    out = np.zeros((n, 2))
    for fc in bands:
        w = np.exp(-0.5 * ((np.log(fc) - centre) / bw) ** 2)
        lo, hi = fc / 1.12, fc * 1.12
        out[:, 0] += bp(nzl, lo, hi, 1) * w
        out[:, 1] += bp(nzr, lo, hi, 1) * w
    amp = t ** shape if f1 > f0 else (1 - t) ** shape
    return out * amp[:, None] * 2.2


@functools.lru_cache(maxsize=32)
def riser(dur=2.0, seed=91):
    n = n_of(dur)
    t = np.linspace(0, 1, n)
    y = sweep_noise(dur, 300.0, 11000.0, seed, 2.2)
    f = 180 * 2 ** (t * 3.0)
    tone = lp(saw(f, n, 0.3) + saw(f * 1.012, n, 0.7), 5000) * t ** 2.5 * 0.22
    y = y + st(tone)
    trem = 1 - 0.35 * t * (0.5 + 0.5 * np.sin(2 * np.pi * (4 + 12 * t) * t * dur))
    return fade_edges(y * trem[:, None], 0.01, 0.004)


@functools.lru_cache(maxsize=32)
def downlifter(dur=1.6, seed=95):
    y = sweep_noise(dur, 9000.0, 300.0, seed, 1.6)
    return fade_edges(y, 0.002, 0.1)


def reverse_swell(dur=1.2, seed=97):
    c = crash(dur + 0.2, seed)[::-1][-n_of(dur):]
    return fade_edges(c * 0.9, 0.02, 0.003)


def make_ir(dur=2.4, seed=101, lo=260, hi=7200, pre=0.012):
    n = n_of(dur)
    t = tt(n)
    env = np.exp(-t / (dur / 6.2))
    ir = np.stack([noise(n, seed), noise(n, seed + 1)], axis=1) * env[:, None]
    ir = hp(lp(ir, hi), lo)
    k = n_of(pre)
    ir = np.concatenate([np.zeros((k, 2)), ir])[:n]
    ir /= np.sqrt((ir ** 2).sum(axis=0)).max()
    return ir


def reverb(x, ir):
    n = len(x)
    return np.stack([signal.fftconvolve(x[:, c], ir[:, c])[:n] for c in (0, 1)], axis=1)


def ping_pong(x, delay, fb=0.42, taps=5, damp=3800):
    """Stereo ping-pong delay; returns only the wet signal (same length)."""
    n = len(x)
    out = np.zeros_like(x)
    cur = lp(x.mean(axis=1), damp)
    d = n_of(delay)
    g = 1.0
    for k in range(1, taps + 1):
        g *= fb if k > 1 else 0.6
        off = d * k
        if off >= n:
            break
        out[off:, (k % 2)] += cur[:n - off] * g
        cur = lp(cur, damp)
    return out


# -------------------------------------------------------------------- master
def limiter(x, ceiling=0.89, look=0.004, release=0.09):
    pk = np.abs(x).max(axis=1)
    k = max(3, n_of(look) * 2 + 1)
    env = maximum_filter1d(pk, size=k, mode='nearest')
    g = np.minimum(1.0, ceiling / np.maximum(env, 1e-9))
    g = minimum_filter1d(g, size=k, mode='nearest')
    # smooth release: one-pole on the gain going back up, instant going down
    rel = np.exp(-1.0 / (release * SR))
    b, a = [1 - rel], [1, -rel]
    sm = signal.lfilter(b, a, g)
    g = np.minimum(g, sm)
    g = uniform_filter1d(g, size=k, mode='nearest')
    y = x * g[:, None]
    return np.clip(y, -ceiling, ceiling)


def soft_clip(x, drive=1.0):
    return np.tanh(x * drive) / np.tanh(drive) if drive != 1.0 else np.tanh(x)


def glue(x, thresh_db=-16.0, ratio=2.2, attack=0.02, release=0.18):
    """Gentle bus compressor (RMS detector, linked stereo)."""
    p = (x ** 2).mean(axis=1)
    win = n_of(0.03)
    rms = np.sqrt(uniform_filter1d(p, size=win, mode='nearest') + 1e-12)
    db = 20 * np.log10(rms + 1e-9)
    over = np.maximum(0.0, db - thresh_db)
    gr = -over * (1 - 1 / ratio)
    a = np.exp(-1.0 / (attack * SR))
    r = np.exp(-1.0 / (release * SR))
    # two-stage smoothing (cheap approximation of attack/release)
    sm = signal.lfilter([1 - a], [1, -a], gr)
    sm = np.minimum(sm, signal.lfilter([1 - r], [1, -r], sm))
    return x * (10 ** (sm / 20))[:, None]
