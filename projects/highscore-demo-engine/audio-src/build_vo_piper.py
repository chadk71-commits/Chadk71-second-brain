#!/usr/bin/env python3
"""OPTIONAL free narration with Piper (open-source neural TTS). Not run by build_audio.py.

    pip install piper-tts
    python3 audio-src/build_vo_piper.py            # needs access to huggingface.co for the voice files
    python3 audio-src/build_audio.py --only sfx    # merges vo/piper/lines.json into public/audio/manifest.json

Voice: en_US-libritts_r-medium (trained on LibriTTS-R, CC BY 4.0: commercial use allowed with attribution).
Each line is written to public/audio/vo/piper/line-NN.wav at -16 LUFS. Lines that overrun their slot are
reported, never sped up by more than 8%.
"""
import json
import os
import re
import subprocess
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'audio', 'vo', 'piper')
CACHE = os.path.join(ROOT, 'audio-src', '.voices')
VOICE = 'en_US-libritts_r-medium'
BASE = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/libritts_r/medium/'
LICENSE = 'Piper (MIT) with voice en_US-libritts_r-medium, LibriTTS-R dataset, CC BY 4.0'
SPEAKER = os.environ.get('PIPER_SPEAKER', '0')
LINES = [  # (start second in the 60 s cut, text)
    (0.4, 'Too many systems. Too much information. Not enough connection.'),
    (6.3, 'Introducing HighScore. The business of winning.'),
    (10.0, 'One platform that connects your agency, your people and your performance.'),
    (14.3, 'Measure what matters. Track production, spot opportunities and build a culture of accountability.'),
    (21.0, 'But why stop there?'),
    (23.3, 'Turn everyday work into an interactive experience. Compete in monthly games. Celebrate every win. Challenge your coworkers.'),
    (35.2, 'Earn tokens. Unlock real rewards.'),
    (43.2, 'Run the whole operation from one connected platform: service, training, team messaging and the rules that drive results.'),
    (50.3, 'Built by an insurance agency owner, for insurance agency owners.'),
    (53.6, 'Everything connected. Everything measured. Every win rewarded.'),
    (57.3, 'HighScore. Schedule your personal demo today.'),
]
END = 60.0


def dur(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path], capture_output=True, text=True)
    return float(r.stdout.strip())


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(CACHE, exist_ok=True)
    for ext in ('.onnx', '.onnx.json'):
        dst = os.path.join(CACHE, VOICE + ext)
        if not os.path.exists(dst):
            print('downloading', VOICE + ext)
            urllib.request.urlretrieve(BASE + VOICE + ext, dst)
    model = os.path.join(CACHE, VOICE + '.onnx')
    out = []
    for i, (at, text) in enumerate(LINES, 1):
        raw = os.path.join(OUT, f'raw-{i:02d}.wav')
        final = os.path.join(OUT, f'line-{i:02d}.wav')
        subprocess.run([sys.executable, '-m', 'piper', '-m', model, '-s', SPEAKER, '--length-scale', '1.0', '--sentence-silence', '0.22', '-f', raw],
                       input=text.replace('HighScore', 'High Score'), text=True, check=True)
        slot = (LINES[i][0] if i < len(LINES) else END) - at - 0.1
        d = dur(raw)
        tempo = min(1.08, max(1.0, d / slot))
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', raw, '-af',
                        f'atempo={tempo:.4f},highpass=f=70,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000', '-ac', '1', '-c:a', 'pcm_s16le', final], check=True)
        os.remove(raw)
        d = dur(final)
        over = round(max(0.0, d - slot), 2)
        out.append(dict(id=f'line-{i:02d}', file=f'audio/vo/piper/line-{i:02d}.wav', text=text, startSec=at, durationSec=round(d, 2), slotSec=round(slot, 2), overrunSec=over))
        print(f'{i:02d} {d:5.2f}s slot {slot:5.2f}s tempo {tempo:.2f}' + (f'  OVERRUN {over}s' if over else ''))
    json.dump(dict(voice=VOICE, license=LICENSE, lines=out), open(os.path.join(OUT, 'lines.json'), 'w'), indent=2)


if __name__ == '__main__':
    main()
