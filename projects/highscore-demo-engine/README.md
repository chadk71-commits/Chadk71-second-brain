# HighScore Demo Engine

**HighScore — The Business of Winning.**
A reusable, programmatic video production engine (Remotion + React + TypeScript) that turns the *real* HighScore
interface into cinematic marketing videos: the 60-second flagship trailer, shorter social cuts, module demos and
personalised affiliate versions, in landscape, vertical and square.

Nothing here touches the production platform. Product footage is captured from HighScore's own sealed offline
preview with invented people and figures only.

## What is in the box

| Folder | What it is |
|---|---|
| `configs/` | One JSON file per video. **This is what you edit** (or let the Demo Studio edit). |
| `src/scenes/` | The scene library: Problem, One Source, Measure, Gamify, Rewards, Operations, Finale. |
| `src/components/` | Reusable animation parts: the real logo, screen camera, highlights, kinetic headlines, chips, stamps, particles, light beams, captions, audio layer, QR code. |
| `src/config/` | The config schema and the module list (with the "is it really shipped?" gate). |
| `public/captures/` | Real HighScore screens (`screens/`) and motion clips (`seq/`) + `manifest.json`. |
| `public/games/`, `public/celebrations/` | The actual Arena game art and celebration art from the game library. |
| `public/audio/` | Original music, sound effects and narration, each replaceable on its own. |
| `capture/` | The script that re-captures the product when HighScore changes. |
| `audio-src/` | The script that synthesises the music and sound effects. |
| `studio/` | The Demo Studio: preview and edit in the browser, then export. |
| `scripts/render.ts` | The command-line renderer. |
| `out/` | Finished videos, captions, poster and thumbnail. |
| `docs/` | How to regenerate videos, the storyboard, and what is (and is not) claimed on screen. |

## Setup (once)

```bash
cd projects/highscore-demo-engine
npm install
```

Needs Node 20+ and, for rendering, about 2 GB of free memory. Remotion downloads its own headless Chrome on first
render (or set `REMOTION_BROWSER=/path/to/chrome-headless-shell`).

## Preview

```bash
npm run studio      # Demo Studio at http://localhost:4600  (the friendly one)
npm run remotion    # Remotion Studio: frame-by-frame timeline for developers
```

In the Demo Studio you can play the whole video or one scene, switch scenes on and off, change durations, on-screen
text, narration, music, sound-effect level, the featured Arena games, the celebration, the modules, the call to
action and affiliate branding, then press **Render**. See `studio/README.md`.

## Render

```bash
npm run render                              # flagship, landscape 1920x1080
npm run render -- --format all              # landscape + vertical 1080x1920 + square 1080x1080
npm run render -- --config configs/trailer-30.json --format all
npm run render -- --stills                  # poster (3 shapes) + 1280x720 thumbnail
npm run render -- --stems                   # also music / narration / sfx as separate WAV files
npm run render -- --frames 45,900           # single frames, for a quick look
```

Output is MP4 (H.264 video, AAC audio, 30 fps) in `out/`, with `.srt` and `.vtt` caption files beside it. The
flagship is exactly 1,800 frames = 60.0 seconds (`npm test` checks this).

## The videos

| Config | Length | Purpose |
|---|---|---|
| `flagship-90.json` | 90 s | Website and direct marketing: the slower flagship with close-ups held longer |
| `flagship-60.json` | 60 s | Website and direct marketing (same story, faster) |
| `trailer-30.json` | 30 s | Social media and outreach |
| `teaser-15.json` | 15 s | Generate interest |
| `module-arena-rewards-45.json` | 45 s | Module demo: Arena and Reward Vault |
| `affiliate-60-example.json` | 60 s | Partner version with referral link and QR code (duplicate per partner) |
| `overview-180.json` | 3 min | Product overview **template** (scene timings set; narration still to be written) |

A new video is a new JSON file: copy one, change the `id` to match the file name, edit. Every scene scales its own
animation to whatever duration you give it.

## Changing things without code

- **On-screen text, durations, scenes on/off:** `scenes[]` in the config.
- **Call to action:** `cta.headline`, `cta.subline`, `cta.url`.
- **Narration:** `audio.narration.lines[]`. Each line has `text` (also the caption), `startSec`, and `file`. Record
  or generate a line, drop it under `public/audio/vo/…` (or upload it in the Studio), set `file` and `durationSec`.
  Lines without a file are shown as captions only. Music ducks automatically while a line plays.
- **Music:** `audio.music.file` (anything under `public/`), `volume`, `duckTo`.
- **Sound effects:** `audio.sfx.enabled`, `audio.sfx.volume`. Swap a sound by replacing its file in
  `public/audio/sfx/` (same name).
- **Featured Arena games and celebration:** `featured.arenaGames`, `featured.celebration` (ids from
  `public/captures/manifest.json`).
- **Modules shown:** `featured.modules` (ids from `src/config/modules.ts`).
- **Affiliate:** `affiliate.enabled`, `partnerName`, `referralUrl`, `showQr`, `logoFile`.
- **Demo story figures:** `story` (invented employee, sale, tokens, ranks).

## Honesty rules built into the engine

- Only modules marked `live` in `src/config/modules.ts` can be rendered; AI workflow plugins and BI dashboards are
  listed as `planned` and are refused until HighScore ships them. `npm test` fails if a config features one.
- Every product screen is a capture of the real interface. The "problem" scene deliberately uses made-up,
  generic tools, not any real vendor.
- Synthetic data only: the agency, employees, customers and figures are invented. No performance-improvement
  claims are made anywhere.
- The two third-party "Closer Kart" candidate games are excluded (their licence terms are not recorded).

See `docs/CLAIMS.md` for the full list of what the trailer shows and where each item comes from.

## When HighScore changes

`docs/REGENERATING.md` is the step-by-step guide: re-capture the screens, check the manifest, re-render.

## Licences and things to know

- **Remotion** is free for individuals and for companies of up to three people; larger companies need a paid
  Remotion company licence for commercial use (https://remotion.pro/license). Check which applies before
  publishing.
- **Music and sound effects** are original, synthesised by `audio-src/` for this project: free to use
  commercially.
- **Inter** (the typeface) is under the SIL Open Font License.
- **Game and celebration art** comes from HighScore's own game library.

## Tests

```bash
npm test          # config validity, exact 60 s, storyboard text, shipped-modules gate, assets exist, Studio API
npm run typecheck
```
