/**
 * HighScore Demo Studio — local server.
 *
 *   npm run studio      → http://localhost:4600
 *
 * One small Express app: a JSON API over the files in /configs, /public and /out, plus Vite
 * (middleware mode) serving the React UI in studio/ui. It listens on 127.0.0.1 only: this is a
 * desk tool, never a public site.
 */
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Express, type Request, type Response } from 'express';
import { MODULES } from '../src/config/modules';
import { FORMATS, parseConfig, type VideoConfig } from '../src/config/schema';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT_ROOT = path.resolve(HERE, '..');

export type StudioPaths = { root: string; configsDir: string; publicDir: string; outDir: string };
export const defaultPaths = (root = PROJECT_ROOT): StudioPaths => ({ root, configsDir: path.join(root, 'configs'), publicDir: path.join(root, 'public'), outDir: path.join(root, 'out') });

/* ------------------------------------------------------------------ helpers */

const ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;
export const isSafeId = (id: unknown): id is string => typeof id === 'string' && ID_RE.test(id);

const UPLOAD_KINDS = {
  narration: ['mp3', 'wav', 'm4a', 'aac', 'ogg'],
  music: ['mp3', 'wav', 'm4a', 'aac', 'ogg'],
  logo: ['png', 'jpg', 'jpeg', 'webp', 'svg'],
} as const;
export type UploadKind = keyof typeof UPLOAD_KINDS;

/** Turn any browser-supplied file name into a harmless one: no folders, no odd characters. */
export const safeFileName = (raw: string, kind: UploadKind): string | null => {
  const base = String(raw || '').replace(/\\/g, '/').split('/').pop() ?? '';
  const dot = base.lastIndexOf('.');
  if (dot <= 0) return null;
  const ext = base.slice(dot + 1).toLowerCase();
  if (!(UPLOAD_KINDS[kind] as readonly string[]).includes(ext)) return null;
  const stem = base
    .slice(0, dot)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${stem || 'file'}.${ext}`;
};

const readJson = (file: string, fallback: unknown = null) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
};

const zodMessage = (e: unknown) => {
  const issues = (e as { issues?: { path: (string | number)[]; message: string }[] })?.issues;
  if (Array.isArray(issues)) return issues.slice(0, 6).map((i) => `${i.path.join('.') || 'config'}: ${i.message}`).join('; ');
  return String((e as Error)?.message ?? e);
};

const probeDuration = (file: string): Promise<number> =>
  new Promise((resolve) => {
    execFile('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { timeout: 8000 }, (err, stdout) => {
      const n = Number(String(stdout).trim());
      resolve(!err && Number.isFinite(n) && n > 0 ? Math.round(n * 1000) / 1000 : 0);
    });
  });

const walk = (dir: string, base = dir): string[] => {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name), base) : [path.relative(base, path.join(dir, e.name)).replace(/\\/g, '/')]));
};

/* ------------------------------------------------------------------ render jobs */

type FormatState = { progress: number; done: boolean; output?: string };
export type RenderJob = {
  id: number;
  configId: string;
  kind: 'video' | 'stills' | 'frames';
  status: 'running' | 'finished' | 'failed';
  stage: string;
  formats: Record<string, FormatState>;
  outputs: string[];
  error?: string;
  startedAt: number;
  finishedAt?: number;
  log: string[];
};

/* ------------------------------------------------------------------ app */

export type StudioOptions = {
  paths?: Partial<StudioPaths>;
  /** Replace the real renderer (tests). Receives the CLI arguments after `scripts/render.ts`. */
  spawnRender?: (args: string[], cwd: string) => ChildProcess;
};

export const createStudioApp = (options: StudioOptions = {}): Express => {
  const paths: StudioPaths = { ...defaultPaths(), ...options.paths };
  const app = express();
  let job: RenderJob | null = null;
  let jobSeq = 0;

  const configFile = (id: string) => path.join(paths.configsDir, `${id}.json`);
  const listConfigs = () =>
    fs.existsSync(paths.configsDir)
      ? fs
          .readdirSync(paths.configsDir)
          .filter((f) => f.endsWith('.json') && isSafeId(f.slice(0, -5)))
          .map((f) => {
            const raw = readJson(path.join(paths.configsDir, f), {}) as Partial<VideoConfig>;
            return { id: f.slice(0, -5), title: String(raw.title ?? f), purpose: String(raw.purpose ?? ''), affiliate: !!raw.affiliate?.enabled };
          })
          .sort((a, b) => a.id.localeCompare(b.id))
      : [];
  const writeConfig = (id: string, config: VideoConfig) => {
    fs.mkdirSync(paths.configsDir, { recursive: true });
    fs.writeFileSync(configFile(id), `${JSON.stringify({ ...config, id }, null, 2)}\n`);
  };
  const fail = (res: Response, code: number, message: string) => res.status(code).json({ error: message });

  const api = express.Router();
  api.use(express.json({ limit: '2mb' }));

  // ---- configs
  api.get('/configs', (_req, res) => res.json({ configs: listConfigs() }));

  api.get('/configs/:id', (req, res) => {
    const { id } = req.params;
    if (!isSafeId(id)) return fail(res, 400, 'Video ids use lowercase letters, numbers and dashes only.');
    if (!fs.existsSync(configFile(id))) return fail(res, 404, `No video called "${id}".`);
    try {
      res.json({ config: parseConfig(readJson(configFile(id))) });
    } catch (e) {
      fail(res, 422, `configs/${id}.json is not a valid video: ${zodMessage(e)}`);
    }
  });

  api.put('/configs/:id', (req, res) => {
    const { id } = req.params;
    if (!isSafeId(id)) return fail(res, 400, 'Video ids use lowercase letters, numbers and dashes only.');
    let config: VideoConfig;
    try {
      config = parseConfig({ ...(req.body?.config ?? req.body), id });
    } catch (e) {
      return fail(res, 422, `Not saved: ${zodMessage(e)}`);
    }
    writeConfig(id, config);
    res.json({ ok: true, config });
  });

  api.post('/configs/:id/duplicate', (req, res) => {
    const { id } = req.params;
    const newId = req.body?.newId;
    if (!isSafeId(id) || !isSafeId(newId)) return fail(res, 400, 'Video ids use lowercase letters, numbers and dashes only.');
    if (fs.existsSync(configFile(newId))) return fail(res, 409, `A video called "${newId}" already exists.`);
    // Duplicate what is on screen (unsaved edits included) when the browser sends it, else the saved file.
    const source = req.body?.config ?? (fs.existsSync(configFile(id)) ? readJson(configFile(id)) : null);
    if (!source) return fail(res, 404, `No video called "${id}".`);
    let config: VideoConfig;
    try {
      config = parseConfig({ ...source, id: newId, title: String(req.body?.title || `${source.title ?? id} (copy)`) });
    } catch (e) {
      return fail(res, 422, `Not duplicated: ${zodMessage(e)}`);
    }
    writeConfig(newId, config);
    res.json({ ok: true, config });
  });

  // ---- assets
  const uploads = () =>
    (Object.keys(UPLOAD_KINDS) as UploadKind[]).flatMap((kind) =>
      walk(path.join(paths.publicDir, 'user', kind)).map((f) => ({ kind, file: `user/${kind}/${f}`, name: f })),
    );

  api.get('/assets', (_req, res) => {
    res.json({
      captures: readJson(path.join(paths.publicDir, 'captures', 'manifest.json'), { viewport: { width: 1920, height: 1080, dpr: 2 }, screens: {}, sequences: {}, games: [] }),
      audio: readJson(path.join(paths.publicDir, 'audio', 'manifest.json'), { music: [], sfx: [] }),
      modules: MODULES,
      formats: FORMATS,
      uploads: uploads(),
    });
  });

  // ---- uploads: raw body, name + kind in the query string
  api.post('/upload', express.raw({ type: () => true, limit: '300mb' }), async (req: Request, res: Response) => {
    const kind = String(req.query.kind ?? '') as UploadKind;
    if (!(kind in UPLOAD_KINDS)) return fail(res, 400, 'Upload kind must be narration, music or logo.');
    const name = safeFileName(String(req.query.filename ?? ''), kind);
    if (!name) return fail(res, 400, `That file type is not accepted here. Use: ${UPLOAD_KINDS[kind].join(', ')}.`);
    const body = req.body as Buffer;
    if (!Buffer.isBuffer(body) || body.length === 0) return fail(res, 400, 'The file arrived empty.');
    const dir = path.join(paths.publicDir, 'user', kind);
    fs.mkdirSync(dir, { recursive: true });
    const target = path.join(dir, name);
    fs.writeFileSync(target, body);
    let durationSec = 0;
    if (kind !== 'logo') {
      durationSec = await probeDuration(target);
      const sent = Number(req.query.durationSec);
      if (!durationSec && Number.isFinite(sent) && sent > 0) durationSec = Math.round(sent * 1000) / 1000;
    }
    res.json({ ok: true, kind, file: `user/${kind}/${name}`, name, bytes: body.length, durationSec });
  });

  // ---- render
  const startRender = (args: string[]) =>
    options.spawnRender ? options.spawnRender(args, paths.root) : spawn('npx', ['tsx', 'scripts/render.ts', ...args], { cwd: paths.root, env: process.env });

  api.post('/render', (req, res) => {
    if (job && job.status === 'running') return fail(res, 409, 'A render is already running. Wait for it to finish.');
    const id = req.body?.id;
    if (!isSafeId(id) || !fs.existsSync(configFile(id))) return fail(res, 404, 'Save the video before rendering.');
    const stills = req.body?.stills === true;
    const frames = Array.isArray(req.body?.frames) ? req.body.frames.map(Number).filter((n: number) => Number.isInteger(n) && n >= 0).slice(0, 12) : [];
    const formats: string[] = (Array.isArray(req.body?.formats) ? req.body.formats : ['landscape']).filter((f: string) => f in FORMATS);
    if (!stills && formats.length === 0) return fail(res, 400, 'Choose at least one format.');
    const args = ['--config', `configs/${id}.json`, '--json'];
    if (stills) args.push('--stills');
    else {
      args.push('--format', formats.join(','));
      if (frames.length) args.push('--frames', frames.join(','));
    }
    const current: RenderJob = {
      id: (jobSeq += 1),
      configId: id,
      kind: stills ? 'stills' : frames.length ? 'frames' : 'video',
      status: 'running',
      stage: 'Preparing…',
      formats: Object.fromEntries((stills ? [] : formats).map((f) => [f, { progress: 0, done: false }])),
      outputs: [],
      startedAt: Date.now(),
      log: [],
    };
    job = current;
    const rel = (p: string) => path.relative(paths.outDir, p).replace(/\\/g, '/');
    const onLine = (line: string) => {
      if (!line.trim()) return;
      let ev: Record<string, unknown> | null = null;
      try {
        ev = line.trim().startsWith('{') ? JSON.parse(line) : null;
      } catch {
        ev = null;
      }
      if (!ev) {
        current.log.push(line.slice(0, 400));
        if (current.log.length > 40) current.log.shift();
        return;
      }
      const format = String(ev.format ?? '');
      if (ev.type === 'bundle') current.stage = 'Building the video project…';
      if (ev.type === 'progress' && current.formats[format]) {
        current.formats[format].progress = Number(ev.progress) || 0;
        current.stage = `Rendering ${format}…`;
      }
      if (ev.type === 'done' && typeof ev.output === 'string') {
        const out = rel(ev.output);
        if (!out.startsWith('..')) current.outputs.push(out);
        if (current.formats[format] && current.kind === 'video') current.formats[format] = { progress: 1, done: true, output: out };
      }
      if (ev.type === 'error') current.error = String(ev.message ?? 'Render failed');
    };
    let child: ChildProcess;
    try {
      child = startRender(args);
    } catch (e) {
      current.status = 'failed';
      current.error = String((e as Error).message);
      return fail(res, 500, current.error);
    }
    let buf = '';
    child.stdout?.on('data', (d: Buffer) => {
      buf += d.toString();
      const lines = buf.split('\n');
      buf = lines.pop() ?? '';
      lines.forEach(onLine);
    });
    child.stderr?.on('data', (d: Buffer) => {
      for (const l of d.toString().split('\n')) if (l.trim()) { current.log.push(l.slice(0, 400)); if (current.log.length > 40) current.log.shift(); }
    });
    child.on('error', (e) => {
      current.status = 'failed';
      current.error = String(e.message);
      current.finishedAt = Date.now();
    });
    child.on('close', (code) => {
      if (buf) onLine(buf);
      if (current.status !== 'running') return;
      current.status = code === 0 ? 'finished' : 'failed';
      if (code === 0) for (const f of Object.values(current.formats)) { f.progress = 1; f.done = true; }
      if (code !== 0 && !current.error) current.error = current.log.slice(-3).join(' ') || `The renderer stopped (code ${code}).`;
      current.stage = code === 0 ? 'Finished' : 'Failed';
      current.finishedAt = Date.now();
    });
    res.json({ ok: true, job: current });
  });

  api.get('/render/status', (_req, res) => res.json({ job }));

  api.get('/outputs', (_req, res) => {
    const files = walk(paths.outDir)
      .filter((f) => /\.(mp4|png|jpg|srt|vtt|wav)$/i.test(f))
      .map((f) => {
        const st = fs.statSync(path.join(paths.outDir, f));
        return { file: f, url: `/out/${f.split('/').map(encodeURIComponent).join('/')}`, bytes: st.size, modified: st.mtimeMs };
      })
      .sort((a, b) => b.modified - a.modified);
    res.json({ files });
  });

  api.use((_req, res) => fail(res, 404, 'Unknown API route.'));
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  api.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, _next: unknown) => {
    fail(res, err.status ?? 500, err.type === 'entity.too.large' ? 'That file is too large.' : err.message);
  });

  app.use('/api', api);
  app.use('/out', express.static(paths.outDir, { fallthrough: true }));
  // The project's public/ folder at the site root, so Remotion's staticFile() paths resolve in the player.
  app.use(express.static(paths.publicDir, { index: false, fallthrough: true }));
  return app;
};

/* ------------------------------------------------------------------ start */

export const startStudio = async (port = Number(process.env.STUDIO_PORT) || 4600) => {
  const app = createStudioApp();
  const { createServer } = await import('vite');
  const react = (await import('@vitejs/plugin-react')).default;
  const uiRoot = path.join(HERE, 'ui');
  const vite = await createServer({
    root: uiRoot,
    configFile: false,
    appType: 'custom',
    plugins: [react()],
    publicDir: false,
    cacheDir: path.join(PROJECT_ROOT, 'node_modules', '.vite-studio'),
    server: { middlewareMode: true, fs: { allow: [PROJECT_ROOT] }, hmr: { port: port + 1, host: '127.0.0.1' } },
    optimizeDeps: { include: ['react', 'react-dom/client', 'remotion', '@remotion/player', 'zod', 'qrcode'] },
    clearScreen: false,
  });
  app.use(vite.middlewares);
  app.get('*', async (req, res, next) => {
    if (path.extname(req.path)) return res.status(404).end(); // a missing asset must not come back as the page
    try {
      const html = await vite.transformIndexHtml(req.originalUrl, fs.readFileSync(path.join(uiRoot, 'index.html'), 'utf8'));
      res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
    } catch (e) {
      next(e);
    }
  });
  const server = app.listen(port, '127.0.0.1', () => {
    console.log(`\n  HighScore Demo Studio  →  http://localhost:${port}\n  (local only; press Ctrl+C to stop)\n`);
  });
  const stop = async () => {
    await vite.close();
    await new Promise<void>((r) => server.close(() => r()));
  };
  return { server, vite, stop, port };
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startStudio().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
