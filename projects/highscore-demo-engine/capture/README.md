# Capture pipeline

Takes real screens and motion clips from the HighScore app for the video engine. Everything is regenerable:
delete `public/captures/` and run it again.

It opens the platform's **sealed offline preview** (the real app code, a pretend database, invented people) in
a headless browser, tidies the demo names, and saves:

| Output | Where |
| --- | --- |
| Still screens (3840×2160 JPEG, 1920×1080 layout at 2×) | `public/captures/screens/<id>.jpg` |
| Motion clips (1920×1080, 30 fps, H.264, no audio) | `public/captures/seq/<id>.mp4` |
| Game thumbnails | `public/games/thumbs/*.svg` |
| Legendary Protection art | `public/celebrations/legendary-protection/*.webp` |
| Index of all of it, with highlight rectangles | `public/captures/manifest.json` |

## Run it

One-time, in the HighScore repo (builds the preview; changes no tracked file there):

```bash
cd /home/user/highscore-engagement-2.0
npm ci --ignore-scripts
node platform/dev/buildPreview.js        # writes platform/dev/preview/out (git-ignored)
```

Then, from this project:

```bash
npm run capture                                   # everything, about 20 minutes
node capture/capture.mjs --stills                 # stills only (about 2 minutes)
node capture/capture.mjs --clips                  # clips only
node capture/capture.mjs --only goals,game-kart   # just these ids; the manifest is merged
CAP_VERBOSE=1 node capture/capture.mjs --clips --only office-tv   # print progress per second of clip
```

The HighScore repo is found at `/home/user/highscore-engagement-2.0`; set `HIGHSCORE_REPO` if it is elsewhere.
Needs `ffmpeg` and Playwright's Chromium. The run ends with a "CHECK THESE" list if anything looked wrong
(a failed screen, a console error, leftover placeholder text). Always look at the pictures before using them.

## The manifest

```jsonc
{ "generatedAt": "...", "source": { "repo": "highscore-engagement-2.0", "commit": "..." },
  "viewport": { "width": 1920, "height": 1080, "dpr": 2 },
  "screens":   { "<id>": { "file", "width", "height", "title", "rects": { "<name>": { "x","y","w","h" } } } },
  "sequences": { "<id>": { "file", "width", "height", "fps": 30, "frames", "title", "content"? } },
  "games":     [ { "id", "title", "month", "theme", "thumb" } ] }
```

`rects` are in layout pixels of the 1920×1080 viewport (multiply by 2 for image pixels). `content`, on game
clips only, is where the game sits inside the 1920×1080 frame (the rest is `#060D18` padding).

## Add a screen

Add an entry to `SHOTS` in `shots.mjs`: an `id`, the `role` that is signed in (`owner`, `producer`,
`service`), a `title`, a `go(page, h)` that clicks to the screen, and `rects` (name → CSS selector; `sel[[n]]`
picks the n-th visible match). To find your way around first:

```bash
node capture/probe.mjs owner "Dashboard>Quoted Leads" /tmp/look.png     # click by visible text, save a picture
```

After a run, `capture/.debug/<id>.json` lists the class names visible on that screen with their positions,
which is the quickest way to pick selectors for `rects`. Screens that change data (`leaderboard-after`) go last
for their role.

## Add a clip

Add an entry to `CLIPS` in `clips.mjs`. `run(page, h)` navigates, starts a clock and returns
`{ vt, frames, clip?, onFrame? }`. There are three clocks in `lib/motion.mjs`; all give exactly 1/30 s per frame:

- `h.startVirtualTime()`: the browser's clock is frozen and stepped. Use this by default (games, Office TV).
- `h.startSlowMotion(rate)`: the page runs slowed down in real time. For things that must finish real work
  mid-clip (saving a sale to the in-page database). The run warns if frames were late; lower the rate then.
- `h.startSteppedClock()`: the page's own clock functions are stepped. For the full-screen cinematic.

Use `vt.run("js")` to act while a clock is running (a normal Playwright click can stall under a frozen clock).

## Changing the made-up data

- `fixtures/names.mjs`: display names for the preview's joke names, the agency name, text clean-ups.
- `fixtures/tokens.mjs`: Reward Vault wallet, rewards, earning rules, budget.
- `fixtures/live.mjs`: the HighScore Live feed.
- `fixtures/seedPatch.mjs`: extra quoted leads.
- `shots.mjs` → `DEMO_SALE`: the sale typed into "Add a sale".

## Safety rules (do not relax)

1. **Offline only.** The preview is read from disk through the browser's request interception at the made-up
   address `http://highscore.local`. Every other request is blocked. Never start a web server for the
   platform and never point this at a live site or a real database.
2. **Invented data only.** Everything shown comes from the preview's seed plus the fixtures here. Never paste
   in real customers, staff, pay, or agency figures. Keep names obviously fictional but realistic.
3. **Never change the platform.** Nothing here writes to tracked files in the HighScore repo. Clean-ups (names,
   hidden developer banners) are applied in the browser at capture time.
4. **Show only what exists.** Capture screens as the app draws them; do not edit a screen to show a feature
   that is not built. Game clips come from the owner's own "Preview" in Game Master and keep its DEMO badge.
5. **Approved games only.** `closer-kart-turbo` and `closer-kart-racer` are third-party candidates and are
   never captured or copied (see `CANDIDATES` in `capture.mjs`).
