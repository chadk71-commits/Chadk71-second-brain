// Motion clips recorded from the real app with a frozen, stepped clock (see lib/motion.mjs).
//   run(page, h) navigates, then returns { vt, frames, clip?, onFrame? }.
// Game clips use the owner's own "Game Master > Game library > Preview" (the game with its built-in sample numbers).
import { DEMO_SALE } from './shots.mjs';

// Approved monthly games only. closer-kart-turbo / closer-kart-racer are third-party candidates and are never captured.
export const GAME_CLIPS = [
  ['rise', 'Rise of the Closers'], ['referral', 'Referral Frenzy'], ['madness', 'Sales Madness'], ['kart', 'Closer Kart'],
  ['galactic', 'Galactic Sales'], ['slam', 'Summer Slam'], ['heroes', 'Agency Heroes'], ['clash', 'Clash of the Closers'],
  ['gridiron', 'Gridiron Challenge'], ['monster', 'Monster Mash'], ['treasure', 'Treasure Hunters'], ['santa', 'Santa’s Sales Workshop'],
];
// The preview stage is widened so the game renders at 960 CSS px; captured at 2x it fills a 1920-wide frame.
const STAGE_CSS = `.rt-gm-overlay-box{width:1010px!important;max-width:none!important;max-height:none!important}
.rt-gm-stage{width:960px!important;padding:0!important;margin:0 auto!important;border:0!important;max-height:none!important;overflow:visible!important}
.rt-gm-stage .ehg-root{width:960px!important}`;

const gameClip = ([id, title]) => ({
  id: `game-${id}`, title: `Monthly game: ${title}`, role: 'owner', dpr: 2, css: STAGE_CSS, meta: { game: id },
  run: async (page, h) => {
    await h.nav(page, "Owner's Dashboard");
    await h.clickText(page, 'Game Master', { scope: 'main' }); await h.settle(page, 900);
    await h.clickText(page, 'Game library', { scope: 'main' }); await h.settle(page, 900);
    const ok = await page.evaluate((t) => {
      const norm = (s) => s.replace(/[’']/g, "'").toLowerCase();
      const b = [...document.querySelectorAll('button[data-act=preview]')].find((x) => norm((x.parentElement.parentElement || x.parentElement).textContent).includes(norm(t)));
      if (b) b.click();
      return !!b;
    }, title);
    if (!ok) throw new Error(`no Preview button for ${title}`);
    await page.waitForSelector('.rt-gm-stage .ehg-root', { timeout: 20000 });
    await page.waitForTimeout(700);
    await page.evaluate(() => { const o = document.querySelector('.rt-gm-overlay-box'); if (o) o.scrollIntoView({ block: 'center' }); });
    const r = await page.evaluate(() => { const b = document.querySelector('.rt-gm-stage .ehg-root').getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; });
    const clip = { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) };
    const vt = await h.startVirtualTime();
    return { vt, frames: 150, clip };
  },
});

export const CLIPS = [
  { id: 'sale-celebration', title: 'A sale is saved and the celebration plays', role: 'producer', dpr: 2,
    run: async (page, h) => {
      await h.fillSale(page);
      await h.scrollTo(page, '#rt-add-sale-panel', 150);
      const vt = await h.startVirtualTime();
      return { vt, frames: 210, onFrame: async (i) => {
        if (i === 12) await page.evaluate(() => { const b = document.querySelector('#addForm button[type=submit]'); b.scrollIntoView({ block: 'center' }); });
        if (i === 24) await page.evaluate(() => document.querySelector('#addForm button[type=submit]').click());
      } };
    } },
  { id: 'celebration-legendary', title: 'Legendary Protection cinematic (Celebration Studio preview)', role: 'owner', dpr: 2,
    run: async (page, h) => {
      await h.nav(page, "Owner's Dashboard");
      await h.clickText(page, 'Game Master', { scope: 'main' }); await h.settle(page, 1200);
      const vt = await h.startVirtualTime();
      return { vt, frames: 300, onFrame: async (i) => { if (i === 6) await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /Preview/.test(x.textContent) && x.offsetParent && x.closest('.rt-own-gamemaster, main') && /▶/.test(x.textContent)); if (b) b.click(); }); } };
    } },
  { id: 'office-tv', title: 'Office TV: this month’s game on the big screen', role: 'owner', dpr: 2,
    run: async (page, h) => {
      await h.nav(page, 'Arena');
      await h.clickText(page, 'Office TV'); await h.settle(page, 2500);
      const vt = await h.startVirtualTime();
      return { vt, frames: 240 };
    } },
  ...GAME_CLIPS.map(gameClip),
];
export { DEMO_SALE };
