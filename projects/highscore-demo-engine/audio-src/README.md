# HighScore demo engine: audio

Everything in `public/audio/music` and `public/audio/sfx` is **original**. It is synthesized from maths
(oscillators, noise, filters, a synthetic reverb) by the Python scripts in this folder. No samples, loops,
recordings or third-party audio are used, so there is nothing to license: HighScore may use these files
commercially, edit them and hand them to affiliates.

## Regenerate

```bash
pip install numpy scipy          # ffmpeg must be on the PATH
python3 audio-src/build_audio.py # music + sfx + public/audio/manifest.json (about 30 s)
python3 audio-src/build_audio.py --cue anthem-60   # one cue
python3 audio-src/build_audio.py --only sfx
```

The build is deterministic (fixed seeds). `python3 audio-src/analyze.py public/audio/music/anthem-60.mp3 0,6,14,23,35,43,53 --impacts 6,23,30,53`
prints loudness per section, spectrum balance, clipping, tail silence and how far each hit is from its mark.

| File | What it does |
|---|---|
| `synth.py` | Oscillators, filters, drums, impacts, risers, reverb, limiter |
| `music.py` | The composer: sections (problem, pulse, build, climax, warm, drive, finale) and the cue plans |
| `sfx.py` | The 19 sound effects |
| `build_audio.py` | Renders, masters to -14 LUFS / -1 dBFS, encodes MP3 224 kbps, writes the manifest |
| `build_vo_piper.py` | Optional free narration with Piper (needs huggingface.co; not part of the default build) |

## Music cues (120 BPM, a beat is 0.5 s, a bar is 2 s)

| Cue | Length | Hits land at (s) |
|---|---|---|
| `anthem-60` | 60.0 | 6 logo, 23 arena, 26 / 29 / 32 cuts, 30 celebration, 35, 43, 53 finale |
| `anthem-30` | 30.0 | 3, 10, 13 / 18 cuts, 15 celebration, 20, 25 finale |
| `anthem-15` | 15.0 | 0.5, 3.5 / 9.5 cuts, 6.5 celebration, 11.5 finale |
| `pulse-60` | 60.0 | same marks as `anthem-60`; F major, bells instead of the saw lead, lighter drums |

Every cue ends in 0.35 s of digital silence. The mix dips 2 dB around 2.4 kHz to leave room for a narrator;
the video engine should still duck the music by 4 to 6 dB under speech.

To change the storyboard timing, edit the cue plan at the bottom of `music.py` (section start and end
seconds, the `hits` list and the `auto` level curve). Keep section edges on half seconds so they stay on a beat.

## Swapping in other audio

Music, sound effects and narration are separate files, and the engine reads them by path:

- **Music:** drop a file in `public/audio/music/` and add an entry to the `music` list in
  `public/audio/manifest.json` (`id`, `file`, `title`, `durationSec`). Use only music you have a commercial
  licence for, and keep the licence with the file. Note that `build_audio.py` rewrites the entries it owns
  (`anthem-*`, `pulse-60`) and every `sfx` entry, and keeps the others.
- **Sound effects:** replace a WAV in `public/audio/sfx/` under the same name, or add a new one and list it.
- **Narration:** put one file per line in `public/audio/vo/<voice>/` (a recorded voice actor, or a licensed
  text-to-speech voice) and point the video config at it.
