#!/usr/bin/env node
// HighScore demo engine: capture real screens and motion clips from the sealed synthetic preview.
//   node capture/capture.mjs                 everything (stills, clips, assets, manifest)
//   node capture/capture.mjs --stills        only stills        --clips   only motion clips
//   node capture/capture.mjs --only id,id    only these ids (stills or clips); the manifest is merged
// See capture/README.md.
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import * as h from './lib/harness.mjs';
import { SHOTS, DEMO_SALE } from './shots.mjs';
import { CLIPS } from './clips.mjs';
import { startVirtualTime, startSlowMotion, startSteppedClock, record } from './lib/motion.mjs';

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const only = args.includes('--only') ? new Set(args[args.indexOf('--only') + 1].split(',')) : null;
const doStills = !flag('--clips') || flag('--stills');
const doClips = !flag('--stills') || flag('--clips');
const PUBLIC = path.join(h.PROJECT, 'public');
const OUT = path.join(PUBLIC, 'captures');
const DEBUG = path.join(h.HERE, '..', '.debug');
const MANIFEST = path.join(OUT, 'manifest.json');
const helpers = { ...h, fillSale: (page) => h.fillSale(page, DEMO_SALE), DEMO_SALE };
fs.mkdirSync(path.join(OUT, 'screens'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'seq'), { recursive: true });
fs.mkdirSync(DEBUG, { recursive: true });

const manifest = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : {};
manifest.screens = manifest.screens || {}; manifest.sequences = manifest.sequences || {};
const problems = [];

async function stills() {
  const todo = SHOTS.filter((s) => !only || only.has(s.id));
  for (const role of [...new Set(todo.map((s) => s.role))]) {
    const app = await h.openApp({ role });
    for (const s of todo.filter((x) => x.role === role)) {
      const t = Date.now();
      try {
        await app.page.keyboard.press('Escape').catch(() => {});
        await app.page.evaluate(() => window.scrollTo(0, 0));
        await app.page.evaluate((keep) => { if (keep) document.body.removeAttribute('data-cap-nobanner'); else document.body.setAttribute('data-cap-nobanner', '1'); }, s.banners === true);
        await s.go(app.page, helpers);
        if (s.top) { if (s.top.startsWith('AUTO:')) await h.scrollToText(app.page, s.top.slice(5)); else await h.scrollTo(app.page, s.top); }
        await h.settle(app.page, 500);
        const file = path.join(OUT, 'screens', `${s.id}.jpg`);
        await app.page.screenshot({ path: file, type: 'jpeg', quality: 90 });
        const rects = await h.rects(app.page, s.rects || {});
        manifest.screens[s.id] = { file: `captures/screens/${s.id}.jpg`, width: h.VIEWPORT.width * 2, height: h.VIEWPORT.height * 2, title: s.title, rects };
        // class map for choosing highlight selectors (debug only, git-ignored)
        const dump = await app.page.evaluate(() => { const o = {}; for (const e of document.querySelectorAll('main *, body > div *')) { if (!e.offsetParent) continue; const r = e.getBoundingClientRect(); if (r.width < 60 || r.height < 24 || r.bottom < 0 || r.top > innerHeight) continue; for (const c of e.classList) { o[c] = o[c] || { n: 0, r: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], t: (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40) }; o[c].n += 1; } } return o; });
        fs.writeFileSync(path.join(DEBUG, `${s.id}.json`), JSON.stringify(dump));
        const bad = await app.page.evaluate(() => /not switched on yet|could not|Kish|example\.test|\(synthetic\)|\(example\)/i.test(document.body.innerText) ? (document.body.innerText.match(/[^\n]*(not switched on yet|could not|Kish|example\.test|\(synthetic\)|\(example\))[^\n]*/i) || [''])[0].slice(0, 120) : '');
        if (bad) problems.push(`${s.id}: page text contains "${bad}"`);
        console.log(`still ${s.id} (${Date.now() - t} ms) rects: ${Object.keys(rects).join(', ') || '-'}`);
      } catch (e) { problems.push(`${s.id}: ${String(e).split('\n')[0]}`); console.log(`still ${s.id} FAILED: ${String(e).split('\n')[0]}`); }
    }
    if (app.errors.length) problems.push(`${role}: console errors: ${[...new Set(app.errors)].slice(0, 4).join(' | ')}`);
    await app.browser.close();
  }
}

async function clips() {
  for (const c of CLIPS.filter((x) => !only || only.has(x.id))) {
    const t = Date.now();
    const app = await h.openApp({ role: c.role || 'owner', dpr: c.dpr || 1, css: c.css || '', viewport: c.viewport });
    try {
      const ctx = { ...helpers, startVirtualTime: () => startVirtualTime(app.page), startSlowMotion: (rate) => startSlowMotion(app.page, rate), startSteppedClock: () => startSteppedClock(app.page) };
      const plan = await c.run(app.page, ctx); // -> { vt, frames, clip?, onFrame? }
      const file = path.join(OUT, 'seq', `${c.id}.mp4`);
      const info = await record(app.page, plan.vt, { file, frames: plan.frames, clip: plan.clip || null, onFrame: plan.onFrame || null });
      await plan.vt.stop();
      manifest.sequences[c.id] = { file: `captures/seq/${c.id}.mp4`, width: info.width, height: info.height, fps: info.fps, frames: info.frames, title: c.title, ...(plan.clip ? { content: info.content } : {}) };
      console.log(`clip ${c.id} ${info.frames} frames (${Math.round((Date.now() - t) / 1000)} s)`);
    } catch (e) { problems.push(`${c.id}: ${String(e).split('\n')[0]}`); console.log(`clip ${c.id} FAILED: ${String(e).split('\n').slice(0, 3).join(' ')}`); }
    if (app.errors.length) problems.push(`${c.id}: console errors: ${[...new Set(app.errors)].slice(0, 3).join(' | ')}`);
    await app.browser.close().catch(() => {});
  }
}

// Game art and celebration art straight from the platform's game library copy.
const CANDIDATES = new Set(['closer-kart-turbo', 'closer-kart-racer']); // third-party candidates, terms not recorded: never used
function assets() {
  const games = path.join(h.REPO, 'platform', 'site', 'games');
  const thumbs = path.join(PUBLIC, 'games', 'thumbs');
  fs.mkdirSync(thumbs, { recursive: true });
  for (const f of fs.readdirSync(path.join(games, 'thumbs'))) { if (!CANDIDATES.has(path.basename(f, '.svg'))) fs.copyFileSync(path.join(games, 'thumbs', f), path.join(thumbs, f)); }
  const cel = path.join(PUBLIC, 'celebrations', 'legendary-protection');
  fs.mkdirSync(cel, { recursive: true });
  const src = path.join(games, 'celebrations', 'legendary-protection', 'assets');
  for (const f of fs.readdirSync(src)) fs.copyFileSync(path.join(src, f), path.join(cel, f));
}

async function gameList() {
  // The real catalog, read from the game library itself (id, name, month, what it counts).
  const app = await h.openApp({ role: 'owner', dpr: 1 });
  const list = await app.page.evaluate(async () => {
    const base = window.EASYHUB_GAMES_BASE;
    const lib = window.EasyHubGames || await import(`${base}easyhub-games.js`);
    return (lib.GAMES || []).map((g) => ({ id: g.id, title: g.name, month: g.month || null, icon: g.icon || null, theme: g.mechanic || g.description || null, approved: !g.stage || g.stage === 'approved' }));
  });
  await app.browser.close();
  return list.filter((g) => g.approved && !CANDIDATES.has(g.id)).map((g) => ({ id: g.id, title: g.title, month: g.month, theme: g.theme, thumb: `games/thumbs/${g.id}.svg` }));
}

if (doStills) await stills();
if (doClips) await clips();
assets();
manifest.games = await gameList().catch((e) => { problems.push(`games: ${e.message}`); return manifest.games || []; });
// Only what is on disk and still defined is listed.
for (const [k, v] of Object.entries(manifest.screens)) { if (!SHOTS.some((x) => x.id === k) || !fs.existsSync(path.join(PUBLIC, v.file))) delete manifest.screens[k]; else delete v.role; }
for (const [k, v] of Object.entries(manifest.sequences)) { if (!CLIPS.some((x) => x.id === k) || !fs.existsSync(path.join(PUBLIC, v.file))) delete manifest.sequences[k]; else { delete v.crop; delete v.game; } }
let commit = 'unknown';
try { commit = execSync('git rev-parse HEAD', { cwd: h.REPO }).toString().trim(); } catch (e) { /* not a git checkout */ }
const ordered = { generatedAt: new Date().toISOString(), source: { repo: 'highscore-engagement-2.0', commit }, viewport: { ...h.VIEWPORT, dpr: 2 }, screens: manifest.screens, sequences: manifest.sequences, games: manifest.games };
fs.writeFileSync(MANIFEST, `${JSON.stringify(ordered, null, 1)}\n`);
console.log(`\nmanifest: ${Object.keys(ordered.screens).length} screens, ${Object.keys(ordered.sequences).length} clips, ${ordered.games.length} games`);
if (problems.length) { console.log('\nCHECK THESE:'); for (const p of problems) console.log(` - ${p}`); }
