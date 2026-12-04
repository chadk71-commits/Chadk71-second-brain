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
    cdp.send('Emulation.setVirtualTimePolicy', { policy: 'advance', budget: ms });
  });
  const stop = async () => { try { await cdp.send('Emulation.setVirtualTimePolicy', { policy: 'advance', budget: 1e9 }); await cdp.detach(); } catch (e) { /* closing */ } };
  return { cdp, advance, stop };
}

/**
 * Records `frames` frames. `onFrame(i)` may act between frames (clicks etc.).
 * clip: CSS px region {x,y,width,height}; output is scaled/padded to out.width x out.height.
 */
export async function record(page, vt, { file, frames, fps = 30, clip = null, width = 1920, height = 1080, crf = 15, onFrame = null, pad = '#060D18' }) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const vf = `scale=${width}:${height}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=${pad.replace('#', '0x')},format=yuv420p`;
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-', '-vf', vf, '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-movflags', '+faststart', '-an', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => { ff.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exit ${c}`)))); });
  const step = 1000 / fps;
  for (let i = 0; i < frames; i += 1) {
    if (onFrame) await onFrame(i);
    const { data } = await vt.cdp.send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}), captureBeyondViewport: false });
    if (!ff.stdin.write(Buffer.from(data, 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
    await vt.advance(step);
  }
  ff.stdin.end();
  await done;
  // Where the captured region sits inside the padded output frame.
  let content = { x: 0, y: 0, w: width, h: height };
  if (clip) { const k = Math.min(width / clip.width, height / clip.height); const w = Math.round(clip.width * k); const hh = Math.round(clip.height * k); content = { x: Math.round((width - w) / 2), y: Math.round((height - hh) / 2), w, h: hh }; }
  return { frames, fps, width, height, content };
}
