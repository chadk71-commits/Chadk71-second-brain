#!/usr/bin/env python3
"""Numeric "listening": section loudness, spectrum balance, clipping, DC, tail silence, impact timing.
usage: python3 audio-src/analyze.py file.(wav|mp3) [sectionStart,...] [--impacts t1,t2]"""
import subprocess, sys
import numpy as np
SR = 48000

def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True).stdout
    return np.frombuffer(raw, '<f4').reshape(-1, 2).astype(float)

def db(v):
    return 20 * np.log10(max(v, 1e-12))

def bands(x):
    m = x.mean(axis=1)
    sp = np.abs(np.fft.rfft(m * np.hanning(len(m)))) ** 2
    f = np.fft.rfftfreq(len(m), 1 / SR)
    edges = [20, 60, 120, 250, 500, 1000, 2000, 4000, 8000, 16000]
    tot = sp[(f >= 20) & (f < 16000)].sum() + 1e-20
    return ' '.join(f'{10 * np.log10(sp[(f >= a) & (f < b)].sum() / tot + 1e-12):5.1f}' for a, b in zip(edges, edges[1:]))

def onset(x, t, win=0.05):
    """Offset (s) of the hit near t: first moment the 3-12 kHz envelope passes 35% of its local peak."""
    from scipy import signal
    sos = signal.butter(4, [3000 / (SR / 2), 12000 / (SR / 2)], 'band', output='sos')
    a, b = int((t - win) * SR), int((t + win) * SR)
    seg = signal.sosfilt(sos, x[max(0, a - 2400):b].mean(axis=1))[min(2400, a):]
    e = np.convolve(np.abs(seg), np.ones(24) / 24, 'same')
    lo = int((win - 0.045) * SR)
    k0 = lo + int(np.argmin(e[lo:int((win + 0.01) * SR)]))      # the quietest moment just before the hit
    after = e[k0:]
    k = k0 + int(np.argmax(after > max(0.35 * e[k0:int((win + 0.02) * SR)].max(), 2.0 * e[k0])))
    return (k + max(0, a)) / SR - t

if __name__ == '__main__':
    path = sys.argv[1]
    x = load(path)
    dur = len(x) / SR
    secs = [float(v) for v in sys.argv[2].split(',')] if len(sys.argv) > 2 and not sys.argv[2].startswith('--') else [0]
    imp = []
    if '--impacts' in sys.argv:
        imp = [float(v) for v in sys.argv[sys.argv.index('--impacts') + 1].split(',')]
    print(f'{path}: {dur:.4f}s peak {db(np.abs(x).max()):.2f} dBFS  rms {db(np.sqrt((x**2).mean())):.1f}  DC {x.mean(axis=0)}  clipped {(np.abs(x) >= 0.999).sum()}')
    print(f'last 0.3s peak {db(np.abs(x[-int(.3*SR):]).max()):.1f} dB; last 1.0s rms {db(np.sqrt((x[-SR:]**2).mean())):.1f}; first 5ms peak {db(np.abs(x[:240]).max()):.1f}')
    mid, side = x.mean(axis=1), (x[:, 0] - x[:, 1]) / 2
    print(f'side/mid {db(np.sqrt((side**2).mean()) / np.sqrt((mid**2).mean())):.1f} dB')
    print('section      rms    crest | 20-60 60-120 120-250 250-500 500-1k 1k-2k 2k-4k 4k-8k 8k-16k (dB rel. total)')
    secs = secs + [dur]
    for a, b in zip(secs, secs[1:]):
        s = x[int(a * SR):int(b * SR)]
        r = np.sqrt((s ** 2).mean())
        print(f'{a:5.1f}-{b:5.1f} {db(r):6.1f} {db(np.abs(s).max() / (r + 1e-12)):6.1f} | {bands(s)}')
    for t in imp:
        print(f'impact {t:6.2f}: onset offset {onset(x, t) * 1000:+.1f} ms')
