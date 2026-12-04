# Regenerating videos when HighScore changes

The videos are built from three replaceable layers. Change only the layer that moved.

| What changed in HighScore | What to do here | Time |
|---|---|---|
| A screen looks different (new tile, new colours, new figures) | Re-capture, re-render | ~10 min |
| A new module shipped | Add/flip it to `live` in `src/config/modules.ts`, capture its screen, tick it in the Studio, re-render | ~20 min |
| A new monthly game or celebration | Re-capture (adds the clip), pick it under **Arena** in the Studio, re-render | ~15 min |
| New wording, CTA, narration, music | Edit the config (Studio or JSON), re-render | minutes |
| New logo | Update `src/components/brand.tsx` (it mirrors `platform/src/ui/highscore.js`) or set `brand.logoFile` | minutes |

## 1. Re-capture the product

```bash
# from projects/highscore-demo-engine, with the HighScore repo checked out next to the vault
cd ../../../highscore-engagement-2.0 && git pull && npm ci --ignore-scripts && node platform/dev/buildPreview.js && cd -
HIGHSCORE_REPO=../../../highscore-engagement-2.0 npm run capture
```

What this does (details in `capture/README.md`):

- builds HighScore's own **sealed preview** (made-up people and sales, a private database inside the browser tab,
  no live address or key in it: the build refuses to finish otherwise);
- opens it in a headless browser **with the network blocked**, never through a web server;
- swaps the agency name for the synthetic "Summit Ridge Insurance" and hides the test banner;
- saves stills to `public/captures/screens/`, motion clips to `public/captures/seq/`, the real game art to
  `public/games/`, and rewrites `public/captures/manifest.json` (ids, sizes, and the highlight rectangles the
  scenes point at).

It never writes to the HighScore repository and never contacts production.

## 2. Check

```bash
npm test                              # every referenced screen, clip and sound exists; flagship is still 60.0 s
npm run render -- --frames 300,600,900,1200,1500   # quick look at one frame per scene
```

If a scene points at a highlight rectangle that no longer exists it falls back to the whole screen rather than
failing, so a missing highlight is the thing to look for in the frames.

## 3. Re-render

```bash
npm run render -- --format all        # flagship in all three shapes
npm run render -- --stills            # poster + thumbnail
for c in trailer-30 teaser-15 module-arena-rewards-45; do npm run render -- --config configs/$c.json --format all; done
```

Affiliate versions: in the Demo Studio open the flagship, **Affiliate → Save as a new affiliate video**, enter the
partner's name and referral link, Render. Or copy `configs/affiliate-60-example.json`.

## Adding a new scene type

1. Create `src/scenes/MyScene.tsx` (a React component taking `{ scene }`; use `useT()` for seconds and
   `useLayout()` / `stage()` for the three shapes) and export a `mySceneSfx(durationSec)` cue list.
2. Register both in `src/scenes/index.ts` and add the type name to `SCENE_TYPES` in `src/config/schema.ts`.
3. Use it in any config: `{ "id": "my-scene", "type": "myScene", "label": "…", "enabled": true, "durationSec": 8, "text": ["…"] }`.

## Adding a new screen to capture

Add an entry to the shot list in `capture/` (see its README), run `npm run capture`, then reference the new id
from a scene or from `src/config/modules.ts`.

## Rules that must survive every regeneration

- Synthetic data only. Never capture from the live site or a real database.
- Do not feature a module until HighScore's own docs mark it done.
- No performance-improvement claims without evidence.
- Keep the logo undistorted: scale it with `size`, never with separate width/height.
