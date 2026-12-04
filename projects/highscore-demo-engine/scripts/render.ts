/**
 * HighScore video renderer.
 *
 *   npm run render                                  flagship, landscape
 *   npm run render -- --format all                  landscape + vertical + square
 *   npm run render -- --config configs/my-cut.json  any config file
 *   npm run render -- --stills                      poster (3 formats) + thumbnail
 *   npm run render -- --frames 45,300,900           debug stills of single frames
 *   npm run render -- --stems                       also export music / narration / sfx as separate WAVs
 *   npm run render -- --no-narration --no-music     switch stems off for one render
 *
 * Output: out/<config id>-<format>.mp4 (H.264 + AAC, 30 fps) plus .srt / .vtt captions.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { FORMATS, parseConfig, type FormatId, type VideoConfig } from '../src/config/schema';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const opt = (name: string, fallback = '') => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : fallback;
};
const json = flag('json');
const say = (event: Record<string, unknown>, text: string) => console.log(json ? JSON.stringify(event) : text);

/** Use an already-installed Chrome if there is one (CI / cloud); otherwise Remotion downloads its own. */
export const findBrowser = (): string | undefined => {
  if (process.env.REMOTION_BROWSER && fs.existsSync(process.env.REMOTION_BROWSER)) return process.env.REMOTION_BROWSER;
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH || '/opt/pw-browsers';
  if (!fs.existsSync(base)) return undefined;
  for (const dir of fs.readdirSync(base).filter((d) => d.startsWith('chromium_headless_shell-')).sort().reverse()) {
    const p = path.join(base, dir, 'chrome-headless-shell-linux64', 'chrome-headless-shell');
    if (fs.existsSync(p)) return p;
  }
  return undefined;
};

export const loadConfig = (file: string): VideoConfig => parseConfig(JSON.parse(fs.readFileSync(path.resolve(ROOT, file), 'utf8')));

async function main() {
  const configFile = opt('config', 'configs/flagship-60.json');
  const config = loadConfig(configFile);
  if (flag('no-narration')) config.audio.narration.enabled = false;
  if (flag('no-music')) config.audio.music.enabled = false;
  if (flag('no-sfx')) config.audio.sfx.enabled = false;
  if (flag('no-captions')) config.audio.captions.enabled = false;
  const formatArg = flag('all') ? 'all' : opt('format', 'landscape');
  const formats = (formatArg === 'all' ? Object.keys(FORMATS) : formatArg.split(',')) as FormatId[];
  for (const f of formats) if (!FORMATS[f]) throw new Error(`Unknown format "${f}". Use landscape, vertical, square or all.`);
  const outDir = path.resolve(ROOT, opt('out', 'out'));
  fs.mkdirSync(outDir, { recursive: true });
  const browserExecutable = findBrowser();
  const crf = Number(opt('crf', '18'));
  const concurrency = opt('concurrency') ? Number(opt('concurrency')) : undefined;

  say({ type: 'bundle' }, 'Bundling…');
  const serveUrl = await bundle({ entryPoint: path.join(ROOT, 'src/index.ts'), publicDir: path.join(ROOT, 'public') });
  const { captionCues, toSrt, toVtt } = await import('../src/lib/audio');

  if (flag('stills')) {
    for (const id of ['poster-landscape', 'poster-vertical', 'poster-square', 'thumbnail']) {
      const inputProps = { config, thumbnail: id === 'thumbnail' };
      const composition = await selectComposition({ serveUrl, id, inputProps, browserExecutable });
      const output = path.join(outDir, `${config.id}-${id}.png`);
      await renderStill({ composition, serveUrl, output, inputProps, browserExecutable });
      say({ type: 'done', output }, `✔ ${path.relative(ROOT, output)}`);
    }
    return;
  }

  const frames = opt('frames') ? opt('frames').split(',').map(Number) : null;
  for (const format of formats) {
    const inputProps = { config };
    const composition = await selectComposition({ serveUrl, id: `video-${format}`, inputProps, browserExecutable });
    if (frames) {
      for (const frame of frames) {
        const output = path.join(outDir, 'frames', `${config.id}-${format}-${String(frame).padStart(4, '0')}.jpg`);
        fs.mkdirSync(path.dirname(output), { recursive: true });
        await renderStill({ composition, serveUrl, output, inputProps, frame: Math.min(frame, composition.durationInFrames - 1), imageFormat: 'jpeg', jpegQuality: 88, browserExecutable });
        say({ type: 'done', output }, `✔ ${path.relative(ROOT, output)}`);
      }
      continue;
    }
    const output = path.join(outDir, `${config.id}-${format}.mp4`);
    const started = Date.now();
    await renderMedia({
      composition,
      serveUrl,
      codec: 'h264',
      audioCodec: 'aac',
      audioBitrate: '256k',
      pixelFormat: 'yuv420p',
      crf,
      outputLocation: output,
      inputProps,
      browserExecutable,
      concurrency,
      chromiumOptions: { gl: 'swangle' },
      onProgress: ({ progress, renderedFrames }) => {
        if (json) console.log(JSON.stringify({ type: 'progress', format, progress, renderedFrames, totalFrames: composition.durationInFrames }));
        else if (renderedFrames % 150 === 0) console.log(`  ${format}: ${Math.round(progress * 100)}%`);
      },
    });
    say({ type: 'done', format, output }, `✔ ${path.relative(ROOT, output)}  (${composition.durationInFrames} frames, ${((Date.now() - started) / 1000).toFixed(0)} s)`);

    if (flag('stems')) {
      for (const stem of ['music', 'narration', 'sfx'] as const) {
        const stems = { music: stem === 'music', narration: stem === 'narration', sfx: stem === 'sfx' };
        const stemOut = path.join(outDir, `${config.id}-stem-${stem}.wav`);
        await renderMedia({ composition, serveUrl, codec: 'wav', outputLocation: stemOut, inputProps: { config, stems }, browserExecutable });
        say({ type: 'done', output: stemOut }, `✔ ${path.relative(ROOT, stemOut)}`);
      }
    }
  }
  if (!frames) {
    const cues = captionCues(config);
    fs.writeFileSync(path.join(outDir, `${config.id}.srt`), toSrt(cues));
    fs.writeFileSync(path.join(outDir, `${config.id}.vtt`), toVtt(cues));
    say({ type: 'captions' }, `✔ out/${config.id}.srt / .vtt`);
  }
  say({ type: 'finished' }, 'Finished.');
}

main().catch((e) => {
  say({ type: 'error', message: String(e?.message ?? e) }, `Render failed: ${e?.stack ?? e}`);
  process.exit(1);
});
