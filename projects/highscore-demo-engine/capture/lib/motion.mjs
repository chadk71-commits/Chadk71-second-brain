// Deterministic motion capture: the page's clock is frozen (CDP virtual time) and advanced exactly 1/fps per
// frame, a screenshot is taken at every step and the frames are piped to ffmpeg. Every timer, requestAnimationFrame
// and CSS animation follows the virtual clock, so the clip is smooth and identical on every run, however slow the
// machine is.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export async function startVirtualTime(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setVirtualTimePolicy', { policy: 'pause' });
  const advance = (ms) => new Promise((resolve) => {
    cdp.once('Emulation.virtualTimeBudgetExpired', resolve);
    cdp.send('Emulation.setVirtualTimePolicy', { policy: 'pauseIfNetworkFetchesPending', budget: ms });
  });
  const stop = async () => { try { await cdp.send('Emulation.setVirtualTimePolicy', { policy: 'advance', budget: 1e9 }); await cdp.detach(); } catch (e) { /* closing */ } };
  // Run page script while the clock is frozen (Playwright's own evaluate can stall then).
  const run = (expression) => cdp.send('Runtime.evaluate', { expression });
  return { cdp, advance, stop, run };
}

// Slow-motion clock, for the few things a frozen clock cannot drive (work that finishes in real time: saving to the
// in-page database, the cinematic loading its art). The page keeps running, but every clock it can read
// (performance.now, Date, requestAnimationFrame, timers, CSS animations) runs at `rate` of real speed, and frames are
// taken every (1/fps)/rate real seconds. Same interface as startVirtualTime.
export async function startSlowMotion(page, rate = 0.2) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Animation.enable');
  await cdp.send('Animation.setPlaybackRate', { playbackRate: rate });
  await page.evaluate((k) => {
    if (window.__capSlow) return;
    window.__capSlow = true;
    const perf0 = performance.now(); const realNow = performance.now.bind(performance);
    const warp = (t) => perf0 + (t - perf0) * k;
    performance.now = () => warp(realNow());
    const RealDate = Date; const date0 = RealDate.now();
    const now = () => Math.round(date0 + (RealDate.now() - date0) * k);
    class SlowDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } }
    window.Date = SlowDate;
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => raf((t) => cb(warp(t)));
    const st = window.setTimeout.bind(window); const si = window.setInterval.bind(window);
    window.setTimeout = (f, ms, ...a) => st(f, (ms || 0) / k, ...a);
    window.setInterval = (f, ms, ...a) => si(f, (ms || 0) / k, ...a);
  }, rate);
  let t0 = null; let n = 0;
  const advance = async (ms) => { if (t0 === null) t0 = Date.now(); n += 1; const wait = t0 + (n * ms) / rate - Date.now(); if (wait > 0) await new Promise((r) => setTimeout(r, wait)); else { stats.late += 1; stats.worstMs = Math.max(stats.worstMs, Math.round(-wait)); } };
  const stats = { late: 0, worstMs: 0, rate };
  const stop = async () => { try { await cdp.detach(); } catch (e) { /* closing */ } };
  const run = (expression) => cdp.send('Runtime.evaluate', { expression });
  return { cdp, advance, stop, run, stats };
}

// Stepped page clock, for canvas pieces that draw once per animation frame and cap how far one frame may jump (so
// neither a frozen browser clock nor slow motion plays them at the right speed). The page's own clock functions are
// replaced: time only moves when a frame is taken, exactly 1/fps each, and every animation-frame callback, timer and
// CSS animation is stepped with it. Loading that needs real time (images) still completes. Same interface again.
export async function startSteppedClock(page) {
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => {
    if (window.__capStep) return;
    const nativeRaf = window.__capNativeRaf || window.requestAnimationFrame.bind(window);
    const perf0 = performance.now(); const RealDate = Date; const date0 = RealDate.now();
    let t = 0; let rafs = []; let timers = []; let id = 1e6;
    performance.now = () => perf0 + t;
    class StepDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(date0 + t); } static now() { return Math.round(date0 + t); } }
    window.Date = StepDate;
    window.__capRaf = (cb) => { id += 1; rafs.push([id, cb]); return id; };
    window.__capCaf = (h) => { rafs = rafs.filter((r) => r[0] !== h); };
    const add = (f, ms, every, a) => { id += 1; timers.push({ id, f, at: t + Math.max(0, ms || 0), every, a }); return id; };
    window.setTimeout = (f, ms, ...a) => add(f, ms, 0, a);
    window.setInterval = (f, ms, ...a) => add(f, ms, Math.max(1, ms || 0), a);
    const clear = (h) => { timers = timers.filter((x) => x.id !== h); };
    const nativeClearT = window.clearTimeout.bind(window); const nativeClearI = window.clearInterval.bind(window);
    window.clearTimeout = (h) => { clear(h); nativeClearT(h); }; window.clearInterval = (h) => { clear(h); nativeClearI(h); };
    const safe = (f, ...a) => { try { if (typeof f === 'function') f(...a); } catch (e) { console.error(e); } };
    window.__capStep = (ms) => new Promise((done) => {
      t += ms;
      for (let guard = 0; guard < 500; guard += 1) { const due = timers.filter((x) => x.at <= t).sort((p, q) => p.at - q.at)[0]; if (!due) break; if (due.every) due.at += due.every; else clear(due.id); safe(due.f, ...due.a); }
      const batch = rafs; rafs = [];
      for (const [, cb] of batch) safe(cb, perf0 + t);
      for (const a of document.getAnimations()) { try { if (a.playState !== 'finished') { a.pause(); a.currentTime = (Number(a.currentTime) || 0) + ms; } } catch (e) { /* not steppable */ } }
      nativeRaf(() => nativeRaf(() => done(true)));
    });
  });
  const advance = (ms) => cdp.send('Runtime.evaluate', { expression: `window.__capStep(${ms})`, awaitPromise: true });
  const stop = async () => { try { await cdp.detach(); } catch (e) { /* closing */ } };
  const run = (expression) => cdp.send('Runtime.evaluate', { expression });
  return { cdp, advance, stop, run };
}

/**
 * Records `frames` frames. `onFrame(i)` may act between frames (clicks etc.).
 * clip: CSS px region {x,y,width,height}; output is scaled/padded to out.width x out.height.
 */
export async function record(page, vt, { file, frames, fps = 30, clip = null, width = 1920, height = 1080, crf = 15, onFrame = null, pad = '#060D18' }) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const vf = `scale=${width}:${height}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=${pad.replace('#', '0x')},format=yuv420p`;
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-', '-vf', vf, '-c:v', 'libx264', '-preset', 'medium', '-crf', String(crf), '-movflags', '+faststart', '-an', file], { stdio: ['pipe', 'inherit', 'pipe'] });
  let ffErr = ''; let ffDead = null;
  ff.stderr.on('data', (d) => { ffErr += d; });
  ff.stdin.on('error', (e) => { ffDead = ffDead || e; });
  const done = new Promise((res, rej) => { ff.on('close', (c) => { if (c !== 0) ffDead = new Error(`ffmpeg exit ${c}: ${ffErr.trim().slice(-300)}`); (c === 0 ? res() : rej(ffDead)); }); });
  done.catch(() => {});
  // Nothing may wait forever: a stuck screenshot, clock step or encoder fails the clip instead of hanging the run.
  const guard = (p, what, i) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`${what} timed out at frame ${i}`)), 30000))]);
  // `clip` is given in viewport px; the browser wants page px, so add the scroll offset.
  const sc = clip ? await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY })) : null;
  const region = clip ? { ...clip, x: clip.x + sc.x, y: clip.y + sc.y, scale: 1 } : null;
  const step = 1000 / fps;
  for (let i = 0; i < frames; i += 1) {
    if (onFrame) await onFrame(i);
    if (ffDead) { ff.kill('SIGKILL'); throw ffDead; }
    const { data } = await guard(vt.cdp.send('Page.captureScreenshot', { format: 'png', ...(region ? { clip: region } : {}), captureBeyondViewport: false }), 'screenshot', i);
    if (!ff.stdin.write(Buffer.from(data, 'base64'))) await guard(new Promise((r) => ff.stdin.once('drain', r)), 'encoder', i).catch((e) => { ff.kill('SIGKILL'); throw ffDead || e; });
    await guard(vt.advance(step), 'clock step', i);
    if (process.env.CAP_VERBOSE && i % 30 === 0) console.log(`  frame ${i}/${frames}`);
  }
  ff.stdin.end();
  // A slow-motion clip is only smooth if every frame was taken on time; say so when it was not (use a lower rate).
  if (vt.stats && vt.stats.late > 2) console.log(`  WARNING ${vt.stats.late}/${frames} frames late (worst ${vt.stats.worstMs} ms) at rate ${vt.stats.rate}: lower the rate`);
  await done;
  // Where the captured region sits inside the padded output frame.
  let content = { x: 0, y: 0, w: width, h: height };
  if (clip) { const k = Math.min(width / clip.width, height / clip.height); const w = Math.round(clip.width * k); const hh = Math.round(clip.height * k); content = { x: Math.round((width - w) / 2), y: Math.round((height - hh) / 2), w, h: hh }; }
  return { frames, fps, width, height, content };
}
