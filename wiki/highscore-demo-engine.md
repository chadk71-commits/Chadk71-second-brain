---
title: HighScore Demo Engine
type: project
sources: [projects/highscore-demo-engine/README.md, projects/highscore-demo-engine/docs/CLAIMS.md]
updated: 2026-12-04
---
# HighScore Demo Engine

Remotion + React + TypeScript engine in `projects/highscore-demo-engine/` that renders HighScore marketing
videos (60 s flagship, 30 s trailer, 15 s teaser, module demos, affiliate cuts) in landscape, vertical and
square from one JSON config per video.

## Details
- Product footage is captured from HighScore's sealed offline preview with invented data only; the production
  platform is never touched.
- Only shipped features can be shown: AI workflow plugins and BI dashboards are marked planned and blocked.
- Music and sound effects are original (synthesised). Narration is not recorded yet (unverified whether a
  paid voice service will be used); captions carry the script meanwhile.
- A local Demo Studio (`npm run studio`) edits configs and renders without code.
- Remotion needs a paid company licence for companies of more than three people.

## Related
- [[index]]
- [[log]]
