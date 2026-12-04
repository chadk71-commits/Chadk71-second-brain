# highscore-demo-engine — project rules

Part of the second-brain vault (see `../../CLAUDE.md`). Wiki page: `wiki/highscore-demo-engine.md`.

Remotion + React + TypeScript engine that renders HighScore marketing videos from `configs/*.json`.

## Rules
- Never modify the HighScore platform from here. Captures come only from its sealed offline preview
  (`npm run capture`), never a live site or database. Synthetic data only.
- Never show a feature that is not shipped: `src/config/modules.ts` status must be `live`. Keep
  `docs/CLAIMS.md` in step with what the videos show.
- No performance claims, no real vendors in the "problem" scene, no stock footage.
- Do not publish or deploy videos without the owner's say-so.
- Narration, music and sound effects must stay independently replaceable (config + `public/audio/`).

## Commands
`npm run studio` · `npm run render -- --format all` · `npm run render -- --stills` · `npm test` · `npm run typecheck`

## Before finishing a change
Run `npm test` and `npm run typecheck`; render `--frames` for the scene you touched in all three formats and
look at them. The flagship must stay exactly 60.0 s.
