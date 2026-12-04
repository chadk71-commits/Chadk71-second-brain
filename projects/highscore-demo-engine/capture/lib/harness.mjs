// Opens the REAL HighScore app (the sealed synthetic preview build) in a headless browser, fully offline.
// - The preview is served from disk through Playwright request interception (no HTTP server is started).
// - Every other network request is aborted, so nothing can reach a live system.
// - Synthetic token / live-feed fixtures are answered by a small pretend server injected before the app starts.
// - Cosmetic clean-up (dev banner, agency name, joke names) happens in the page only; the platform repo is untouched.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RENAME, TEXT_FIXES, AGENCY, SEED_FIRST, LAST_NAMES } from '../fixtures/names.mjs';
import { SEED_PATCH } from '../fixtures/seedPatch.mjs';
import * as TOKENS from '../fixtures/tokens.mjs';
import { FEED } from '../fixtures/live.mjs';

const require = createRequire(import.meta.url);
export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT = path.resolve(HERE, '..', '..');
export const REPO = path.resolve(process.env.HIGHSCORE_REPO || path.join(PROJECT, '..', '..', '..', 'highscore-engagement-2.0'));
export const PREVIEW = path.join(REPO, 'platform', 'dev', 'preview', 'out');
export const ORIGIN = 'http://highscore.local';
export const VIEWPORT = { width: 1920, height: 1080 };
const HEADLESS_SHELL = process.env.HEADLESS_SHELL || '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2' };

export function playwright() {
  try { return require('playwright'); } catch (e) { /* fall through */ }
  for (const p of ['/opt/node22/lib/node_modules/playwright', '/usr/lib/node_modules/playwright', '/usr/local/lib/node_modules/playwright']) {
    try { return require(p); } catch (e) { /* next */ }
  }
  const { execSync } = require('node:child_process');
  return require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
}

export function assertPreview() {
  if (!fs.existsSync(path.join(PREVIEW, 'index.html'))) {
    throw new Error(`Sealed preview not found at ${PREVIEW}.\nBuild it in the HighScore repo first:\n  npm ci --ignore-scripts && node platform/dev/buildPreview.js`);
  }
}

// Runs in the page before any app script. `cfg` carries the fixtures.
function initScript(cfg) {
  // ---- deterministic "now" helpers for the live feed
  const now = Date.now();
  const feed = cfg.feed.map((i) => ({ ...i, at: new Date(now - i.minutesAgo * 60000).toISOString(), day: new Date(now - i.minutesAgo * 60000).toISOString().slice(0, 10) }));
  const lastRe = new RegExp(`\\b(${cfg.seedFirst.join('|')}) (${Object.keys(cfg.lastNames).join('|')})\\b`, 'g');
  const renameStr = (x) => {
    let s = x;
    for (const [a, b] of cfg.rename) if (s.includes(a)) s = s.split(a).join(b);
    if (lastRe.test(s)) s = s.replace(lastRe, (_, f, l) => `${f} ${cfg.lastNames[l]}`);
    lastRe.lastIndex = 0;
    return s;
  };
  const deepRename = (v, seen = new Set()) => {
    if (!v || typeof v !== 'object' || seen.has(v)) return;
    seen.add(v);
    for (const k of Object.keys(v)) {
      const x = v[k];
      if (typeof x === 'string') { const s = /last/i.test(k) && cfg.lastNames[x] ? cfg.lastNames[x] : renameStr(x); if (s !== x) v[k] = s; } else deepRename(x, seen);
    }
  };
  const wallets = JSON.parse(JSON.stringify(cfg.wallets));
  const ok = (data) => ({ data, error: null });
  const fail = (message, code = 'P0001') => ({ data: null, error: { code, message } });
  const pretend = async (name, a, me, extra) => {
    const table = extra && extra.table ? extra.table : () => [];
    const wallet = (id) => (wallets[id] = wallets[id] || { pending: 0, available: 0, reserved: 0, redeemed: 0, earned_month: 0, earned_total: 0 });
    switch (name) {
      case 'token_wallet': return ok([wallet(a.p_recipient || (me && me.id))]);
      case 'token_pool_totals': return ok(cfg.poolTotals);
      case 'token_budget_report': return ok(cfg.budgetReport);
      case 'token_rule_forecast': return ok({ events_30_days: 6, tokens: 6 * (a.p_amount || 0), planning_cost: 0.6 * (a.p_amount || 0), cost_per_token: 0.1 });
      case 'token_overspent': return ok([]);
      case 'token_request': {
        const cat = table('token_catalog'); const reqs = table('token_redemptions');
        const i = cat.find((c) => c.item_key === a.p_item_key && c.active);
        if (!i) return fail('That reward is not available');
        const w = wallet(me.id);
        if (w.available < i.price) return fail('Not enough available tokens');
        w.available -= i.price; w.reserved += i.price;
        const id = `00000000-0000-4000-8000-${String(900 + reqs.length).padStart(12, '0')}`;
        reqs.push({ id, recipient_id: me.id, item_key: i.item_key, item_label: i.label, price: i.price, status: 'reserved', requested_at: new Date().toISOString(), note: a.p_note || null });
        return ok(id);
      }
      case 'token_cancel': {
        const r = table('token_redemptions').find((x) => x.id === a.p_id);
        if (r && r.status === 'reserved') { const w = wallet(r.recipient_id); w.reserved -= r.price; w.available += r.price; r.status = 'cancelled'; }
        return ok(null);
      }
      case 'token_decide': {
        const r = table('token_redemptions').find((x) => x.id === a.p_id);
        if (r) { if (a.p_approve) r.status = 'approved'; else { const w = wallet(r.recipient_id); w.reserved -= r.price; w.available += r.price; r.status = 'declined'; } }
        return ok(null);
      }
      case 'token_fulfil': {
        const r = table('token_redemptions').find((x) => x.id === a.p_id);
        if (r) { const w = wallet(r.recipient_id); w.reserved -= r.price; w.redeemed += r.price; r.status = 'fulfilled'; }
        return ok(null);
      }
      case 'token_gift': { const w = wallet(me.id); w.available -= a.p_amount; wallet(a.p_to).available += a.p_amount; return ok(null); }
      case 'live_feed': return ok(JSON.parse(JSON.stringify(feed.filter((i) => !a.p_before || i.at < a.p_before).slice(0, a.p_limit || 30))));
      case 'live_react': {
        const i = feed.find((x) => x.type === a.p_kind && x.id === a.p_id);
        if (!i) return ok({ reactions: {}, mine: [] });
        const mine = new Set(i.mine);
        if (a.p_on) { if (!mine.has(a.p_emoji)) i.reactions[a.p_emoji] = (i.reactions[a.p_emoji] || 0) + 1; mine.add(a.p_emoji); } else if (mine.has(a.p_emoji)) { i.reactions[a.p_emoji] -= 1; if (!i.reactions[a.p_emoji]) delete i.reactions[a.p_emoji]; mine.delete(a.p_emoji); }
        i.mine = [...mine];
        return ok({ reactions: { ...i.reactions }, mine: [...i.mine] });
      }
      default: return ok(null);
    }
  };
  // ---- wrap the preview's hook: fixtures into the seed, token/live functions answered here
  let hook;
  Object.defineProperty(window, '__devSbOptions', {
    configurable: true,
    get() { return hook; },
    set(fn) {
      hook = (ctx) => {
        deepRename(ctx.team); deepRename(ctx.seed);
        for (const [t, rows] of Object.entries(cfg.seed)) ctx.seed[t] = JSON.parse(JSON.stringify(rows));
        if (typeof cfg.seedPatch === 'string') { try { (new Function('seed', 'team', cfg.seedPatch))(ctx.seed, ctx.team); } catch (e) { console.error('seedPatch', e); } }
        const extra = fn(ctx) || {};
        const orig = extra.rpc;
        extra.rpc = (name, args, who, more) => (/^(token|live)_/.test(name) ? pretend(name, args, who, more) : orig(name, args, who, more));
        return extra;
      };
    },
  });
  // ---- cosmetic clean-up, applied continuously
  const fixes = cfg.textFixes.map(([src, flags, to]) => [new RegExp(src, flags), to]);
  const fixText = (node) => {
    const t = node.nodeValue;
    if (!t || t.length < 3) return;
    let s = t;
    for (const [re, to] of fixes) s = s.replace(re, to);
    s = renameStr(s);
    if (s !== t) node.nodeValue = s;
  };
  const sweep = (root) => {
    if (!root) return;
    if (root.nodeType === 3) { fixText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) fixText(n);
    const ws = [...(root.querySelectorAll ? root.querySelectorAll('[data-eh-workspace]:not([data-cap])') : [])];
    if (root.matches && root.matches('[data-eh-workspace]:not([data-cap])')) ws.push(root);
    for (const el of ws) {
      el.setAttribute('data-cap', '1'); el.setAttribute('aria-label', `${cfg.agency.line1} ${cfg.agency.line2}`);
      const span = el.querySelector('span');
      for (const c of [...el.childNodes]) if (c.nodeType === 3) c.nodeValue = cfg.agency.line1;
      if (span) span.textContent = cfg.agency.line2;
    }
  };
  const start = () => {
    const css = document.createElement('style');
    css.textContent = `#dev-harness-banner,#preview-db-status{display:none!important}
      body[data-cap-nobanner] .rt-announce{display:none!important}
      body #nav [data-eh-workspace][data-cap]{font-size:19px!important;letter-spacing:-.5px!important;white-space:nowrap}
      body #nav [data-eh-workspace][data-cap] span{font-size:15px!important}
      *{caret-color:transparent!important} ::-webkit-scrollbar{width:0!important;height:0!important}
      ${cfg.css || ''}`;
    (document.head || document.documentElement).appendChild(css);
    sweep(document);
    new MutationObserver((list) => { for (const m of list) { if (m.type === 'characterData') fixText(m.target); for (const n of m.addedNodes) sweep(n); } })
      .observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  };
  if (document.documentElement) start(); else new MutationObserver((_, o) => { if (document.documentElement) { o.disconnect(); start(); } }).observe(document, { childList: true });
}

/**
 * @param {{role?: 'owner'|'producer'|'service', dpr?: number, shell?: boolean, args?: string[], css?: string, seedPatch?: string, viewport?: {width:number,height:number}, mute?: boolean}} o
 */
export async function openApp(o = {}) {
  assertPreview();
  const { chromium } = playwright();
  const role = o.role || 'owner';
  const browser = await chromium.launch({
    ...(o.shell ? { executablePath: HEADLESS_SHELL } : {}),
    args: ['--mute-audio', '--force-color-profile=srgb', '--font-render-hinting=none', ...(o.args || [])],
  });
  const context = await browser.newContext({ viewport: o.viewport || VIEWPORT, deviceScaleFactor: o.dpr || 2, reducedMotion: 'no-preference', colorScheme: 'light', locale: 'en-US', timezoneId: 'America/New_York' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e).slice(0, 300)}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 300)}`); });
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== ORIGIN) { if (/^https?:$/.test(url.protocol)) return route.abort(); return route.continue(); }
    let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.resolve(PREVIEW, rel);
    if (!file.startsWith(PREVIEW) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: 'not found' });
    return route.fulfill({ status: 200, contentType: TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', body: fs.readFileSync(file) });
  });
  // Animation frames go through a switch, so a stepped capture clock (lib/motion.mjs) can take them over even for
  // code that kept its own reference to requestAnimationFrame at start-up. Until then it is the browser's own.
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window); const caf = window.cancelAnimationFrame.bind(window);
    window.__capNativeRaf = raf;
    window.requestAnimationFrame = (cb) => (window.__capRaf ? window.__capRaf(cb) : raf(cb));
    window.cancelAnimationFrame = (h) => (window.__capCaf ? window.__capCaf(h) : caf(h));
  });
  await page.addInitScript(initScript, {
    rename: Object.entries(RENAME), seedFirst: SEED_FIRST, lastNames: LAST_NAMES, textFixes: TEXT_FIXES, agency: AGENCY, css: o.css || '', seedPatch: `${SEED_PATCH}\n${o.seedPatch || ''}`,
    seed: TOKENS.SEED, wallets: TOKENS.WALLETS, poolTotals: TOKENS.POOL_TOTALS, budgetReport: TOKENS.BUDGET_REPORT, feed: FEED,
  });
  await page.goto(`${ORIGIN}/index.html#${role}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__previewDb && document.querySelector('#nav button'), null, { timeout: 60000 });
  await page.evaluate(() => window.__previewDb.ready);
  await page.waitForTimeout(1200);
  return { browser, context, page, errors, role };
}

// Clicks the first visible element whose own text equals `text` (case-insensitive).
export async function clickText(page, text, { scope = '', timeout = 4000 } = {}) {
  const esc = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const loc = (scope ? page.locator(scope) : page).getByText(new RegExp(`^\\s*${esc}\\s*$`, 'i')).locator('visible=true').first();
  await loc.click({ timeout });
  await page.waitForTimeout(350);
}
export async function nav(page, label) { await clickText(page, label, { scope: '#nav' }); await settle(page); }
export async function settle(page, ms = 600) {
  await page.evaluate(async () => { if (window.Retention && window.Retention.idle) { try { await window.Retention.idle(); } catch (e) { /* ignore */ } } });
  await page.waitForTimeout(ms);
}
// Scrolls so that `selector` (first match) sits `offset` px from the top of the viewport.
export async function scrollTo(page, selector, offset = 110) {
  await page.evaluate(([sel, off]) => { const e = typeof sel === 'string' ? document.querySelector(sel) : null; if (e) window.scrollTo(0, Math.max(0, e.getBoundingClientRect().top + window.scrollY - off)); }, [selector, offset]);
  await page.waitForTimeout(250);
}
// Viewport rects (CSS px) for named selectors. A selector may end with `[[n]]` to pick the n-th match.
export async function rects(page, map) {
  return page.evaluate((m) => {
    const out = {};
    for (const [name, sel] of Object.entries(m)) {
      const mm = /^(.*)\[\[(\d+)\]\]$/.exec(sel);
      const list = [...document.querySelectorAll(mm ? mm[1] : sel)].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed');
      const e = list[mm ? Number(mm[2]) : 0];
      if (!e) continue;
      const r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      out[name] = { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    }
    return out;
  }, map);
}

// Scrolls a heading / label with this exact text to the top of the viewport. `text#last` picks the last match.
export async function scrollToText(page, spec, offset = 96) {
  const [text, which] = spec.split('#');
  await page.evaluate(([t, w, off]) => {
    const want = t.trim().toLowerCase();
    const all = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,legend,button,.rt-eyebrow,div,span,p')].filter((e) => e.offsetParent && e.children.length <= 1 && (e.textContent || '').trim().toLowerCase() === want);
    const e = w === 'last' ? all[all.length - 1] : all[0];
    if (e) window.scrollTo(0, Math.max(0, e.getBoundingClientRect().top + window.scrollY - off));
  }, [text, which || '', offset]);
  await page.waitForTimeout(300);
}

// Opens "Add a sale" and types the invented demo sale (no save).
export async function fillSale(page, sale) {
  // The form lives on Dashboard > Sales, behind the "+ Add a sale" button.
  await nav(page, 'Dashboard');
  await clickText(page, 'Sales', { scope: '.rt-lb-tabs' });
  await settle(page, 500);
  if (!(await page.locator('#rt-add-sale-panel').isVisible().catch(() => false))) await clickText(page, '+ Add a sale');
  await settle(page, 700);
  const form = page.locator('form:has(input[name=policy_number])').first();
  for (const [k, v] of Object.entries(sale)) {
    const f = form.locator(`[name=${k}]`).locator('visible=true').first();
    if (!(await f.count())) continue;
    const tag = await f.evaluate((e) => e.tagName);
    if (tag === 'SELECT') await f.selectOption(v, { timeout: 1500 }).catch(() => {});
    else { await f.fill(String(v), { timeout: 2000 }).catch(() => {}); await f.dispatchEvent('change').catch(() => {}); }
  }
  // Policy type and lead source are pick-lists in front of hidden text fields.
  for (const label of [sale.policy_type, sale.source_text]) {
    await form.evaluate((f, l) => {
      for (const e of f.querySelectorAll('select')) {
        if (!e.offsetParent) continue;
        const o = [...e.options].find((x) => x.text.trim() === l) || [...e.options].find((x) => x.value && x.text.toLowerCase().includes(l.toLowerCase()));
        if (o) { e.value = o.value; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); break; }
      }
    }, label);
  }
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await settle(page, 400);
  return form;
}
