# HighScore Demo Studio

A control panel, in your web browser, for making routine changes to HighScore videos without touching code.
It runs only on your own computer. Nothing is uploaded or published anywhere.

## Start it

```
npm run studio
```

Then open **http://localhost:4600**. To stop it, press `Ctrl+C` in the terminal window.

## The screen

- **Top bar** – pick which video you are working on. **Save** writes your changes (it lights up, and shows
  "Unsaved changes", when there is something to save; `Ctrl+S` works too). **Duplicate** makes a copy under a new
  name. **Revert** throws away everything since the last save.
- **Left** – the video itself. Switch between Landscape, Vertical and Square. Below it is the scene strip: click
  a scene to play just that part (it loops if "Loop the selected scene" is ticked), or **Play all** for the whole
  video. Scenes that are switched off are greyed out.
- **Right** – the controls, grouped in panels. Click a panel title to open or close it.

Every change shows in the preview straight away. **Nothing is written to disk until you press Save.**

## What you can change

| Panel | What it does |
| --- | --- |
| Scenes | Switch a scene on or off, set its length in seconds, edit the words on screen. A running total warns you if the flagship is not exactly 60.0 seconds. |
| Narration & captions | Edit each line and when it starts. Attach, replace or remove the recording for a single line. Turn narration or captions on or off and set the volume. |
| Music | Choose a built-in track or upload your own, set its volume and how far it drops under the narration. |
| Sound effects | On or off, and volume. |
| Arena games & celebration | Choose which game clips appear and in what order, and which celebration plays after the sale. |
| Modules featured | Tick the modules to show. Modules that are not released yet are listed but cannot be ticked, so a video can never advertise them. |
| Brand & call to action | The closing button text, the line and link under it, the tagline, the three brand statements and the five brand colours. |
| Affiliate partner | Partner name, referral link, QR code and partner logo. **Save as a new affiliate video** makes a separate copy for that partner and leaves the original alone. |
| Story data | The made-up agency, employee and sale used in the story. Use invented figures only. |
| Export | Tick the formats, press **Render video**, watch the progress bars, then click a file to download it. **Poster + thumbnail** makes the still images. |

## Good to know

- **Rendering uses the saved version.** If you have unsaved changes, Render saves them first.
- A full 60-second render takes a few minutes per format. Only one render runs at a time.
- Finished files are in the project's `out` folder: `<video>-landscape.mp4`, `-vertical.mp4`, `-square.mp4`,
  the posters, the thumbnail and the caption files (`.srt`, `.vtt`).
- Files you upload are kept in `public/user/` (narration, music, logo). Audio: MP3, WAV, M4A, AAC or OGG.
  Logos: PNG, JPG, WebP or SVG.
- Only upload music and voice recordings you made yourself or hold a commercial licence for.
- If the preview says it is paused, a field has a value the video cannot use (for example an empty scene
  length). The message names the field; fix it and the preview carries on.
- If a game or screen says "not captured", the picture for it has not been recorded yet. Run `npm run capture`.
- Each video is one file in the `configs` folder. Deleting a video means deleting its file there.

## For developers

`studio/server.ts` is an Express server (bound to 127.0.0.1) with Vite middleware serving `studio/ui`. It serves
`public/` at `/` and `out/` at `/out`, and exposes a small JSON API under `/api` (configs, duplicate, assets,
upload, render, render status, outputs). Saves are validated with `parseConfig`; ids must match `[a-z0-9-]`.
Rendering spawns `scripts/render.ts --json`. Set `STUDIO_PORT` to use another port. API tests:
`npx tsx --test tests/studio.test.ts`.
