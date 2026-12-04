#!/usr/bin/env python3
"""Regenerates every original audio asset of the HighScore demo engine.

    python3 audio-src/build_audio.py            # music + sfx + manifest
    python3 audio-src/build_audio.py --only sfx # or: music
    python3 audio-src/build_audio.py --cue anthem-60

Deterministic: fixed seeds, no samples, no network. Needs numpy, scipy and ffmpeg.
Narration is built separately (audio-src/build_vo_piper.py) and merged into the manifest if present.
"""
import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
import wave

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import synth as S   # noqa: E402
import music        # noqa: E402
import sfx          # noqa: E402

ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, 'public', 'audio')
SR = S.SR
TARGET_LUFS = -14.0
CEILING = 10 ** (-1.0 / 20)      # -1 dBFS sample peak
MP3_KBPS = 224


def write_wav(path, x, bits=16):
    x = np.clip(np.asarray(x, float), -1.0, 1.0)
    if x.ndim == 1:
        x = x[:, None]
    if bits == 16:
        # TPDF dither, except where the signal is exactly zero (keeps digital silence silent)
        r = np.random.default_rng(12345)
        d = (r.uniform(-0.5, 0.5, x.shape) + r.uniform(-0.5, 0.5, x.shape)) / 32767.0
        d[np.abs(x) == 0] = 0
        data = np.round(np.clip(x + d, -1, 1) * 32767.0).astype('<i2')
    else:
        data = np.round(x * (2 ** 31 - 1)).astype('<i4')
    with wave.open(path, 'wb') as w:
        w.setnchannels(x.shape[1])
        w.setsampwidth(bits // 8)
        w.setframerate(SR)
        w.writeframes(data.tobytes())


def lufs(path):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                       capture_output=True, text=True)
    tail = r.stderr[r.stderr.rfind('Summary:'):]
    i = float(re.search(r'I:\s+(-?[\d.]+) LUFS', tail).group(1))
    tp = float(re.search(r'Peak:\s+(-?[\d.]+) dBFS', tail).group(1))
    lra = float(re.search(r'LRA:\s+(-?[\d.]+) LU', tail).group(1))
    return i, tp, lra


def master(x, target=TARGET_LUFS):
    """Soft clip, limit to -1 dBFS and trim to the target integrated loudness."""
    x = x / max(1e-9, np.abs(x).max()) * 0.9
    gain = 1.0
    y = x
    with tempfile.TemporaryDirectory() as td:
        tmp = os.path.join(td, 'm.wav')
        for _ in range(6):
            y = S.limiter(np.tanh(x * gain * 1.15) / 1.15, CEILING * 0.985)
            write_wav(tmp, y, 32)
            i, tp, _ = lufs(tmp)
            if abs(i - target) < 0.15:
                break
            gain *= 10 ** ((target - i) / 20)
    return y


def to_mp3(wav, mp3):
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', f'{MP3_KBPS}k',
                    '-ar', str(SR), '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', mp3], check=True)


def duration(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path], capture_output=True, text=True)
    return float(r.stdout.strip())


def build_music(only=None):
    os.makedirs(os.path.join(OUT, 'music'), exist_ok=True)
    entries = []
    for cue_id in music.CUES:
        if only and cue_id != only:
            continue
        x, meta = music.render_cue(cue_id)
        y = master(x)
        with tempfile.TemporaryDirectory() as td:
            wav = os.path.join(td, cue_id + '.wav')
            write_wav(wav, y, 16)
            mp3 = os.path.join(OUT, 'music', cue_id + '.mp3')
            to_mp3(wav, mp3)
            i, tp, lra = lufs(wav)
        meta.update(file=f'audio/music/{cue_id}.mp3', lufs=round(i, 1), truePeakDb=round(tp, 1), license='Original, synthesized for HighScore. Free to use commercially.')
        entries.append(meta)
        print(f'music  {cue_id:10s} {len(y) / SR:6.3f}s  {i:6.1f} LUFS  TP {tp:5.1f} dB  LRA {lra:4.1f}  impacts {meta["impacts"]}')
        if os.environ.get('KEEP_WAV'):
            write_wav(os.path.join(os.environ['KEEP_WAV'], cue_id + '.wav'), y, 16)
    return entries


def build_sfx():
    os.makedirs(os.path.join(OUT, 'sfx'), exist_ok=True)
    entries = []
    for sid, title, y in sfx.render_all():
        path = os.path.join(OUT, 'sfx', sid + '.wav')
        write_wav(path, y, 16)
        entries.append(dict(id=sid, file=f'audio/sfx/{sid}.wav', title=title, durationSec=round(len(y) / SR, 3)))
        print(f'sfx    {sid:14s} {len(y) / SR:5.2f}s  peak {20 * np.log10(np.abs(y).max()):5.1f} dB')
    return entries


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', choices=['music', 'sfx'])
    ap.add_argument('--cue')
    a = ap.parse_args()
    man_path = os.path.join(OUT, 'manifest.json')
    man = json.load(open(man_path)) if os.path.exists(man_path) else {}
    if a.only != 'sfx':
        new = build_music(a.cue)
        old = {m['id']: m for m in man.get('music', [])}
        old.update({m['id']: m for m in new})
        man['music'] = [old[k] for k in music.CUES if k in old]
    if a.only != 'music' and not a.cue:
        man['sfx'] = build_sfx()
    vo_path = os.path.join(OUT, 'vo', 'piper', 'lines.json')
    if os.path.exists(vo_path):
        man.setdefault('vo', {})['piper'] = json.load(open(vo_path))
    man = {k: man[k] for k in ('music', 'sfx', 'vo') if k in man}
    json.dump(man, open(man_path, 'w'), indent=2)
    print('wrote', os.path.relpath(man_path, ROOT))


if __name__ == '__main__':
    main()
