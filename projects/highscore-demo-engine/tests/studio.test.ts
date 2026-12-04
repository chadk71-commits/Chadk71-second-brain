import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { after, before, test } from 'node:test';
import type { ChildProcess } from 'node:child_process';
import { createStudioApp, isSafeId, safeFileName } from '../studio/server';

const root = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-studio-'));
const paths = { root, configsDir: path.join(tmp, 'configs'), publicDir: path.join(tmp, 'public'), outDir: path.join(tmp, 'out') };
const flagship = JSON.parse(fs.readFileSync(path.join(root, 'configs', 'flagship-60.json'), 'utf8'));
const renderCalls: string[][] = [];

/** A pretend renderer: prints the same JSON lines as scripts/render.ts, then exits. */
const fakeRender = (args: string[]): ChildProcess => {
  renderCalls.push(args);
  const child = new EventEmitter() as ChildProcess;
  const stdout = new PassThrough();
  Object.assign(child, { stdout, stderr: new PassThrough(), kill: () => true });
  setTimeout(() => {
    stdout.write('Detected differing memory\n{"type":"bundle"}\n');
    stdout.write('{"type":"progress","format":"square","progress":0.5,"renderedFrames":900,"totalFrames":1800}\n');
    stdout.write(`{"type":"done","format":"square","output":${JSON.stringify(path.join(paths.outDir, 'flagship-60-square.mp4'))}}\n{"type":"finished"}\n`);
    stdout.end();
    setTimeout(() => child.emit('close', 0), 10);
  }, 20);
  return child;
};

let base = '';
let server: ReturnType<ReturnType<typeof createStudioApp>['listen']>;
const call = async (url: string, init?: RequestInit) => {
  const res = await fetch(base + url, init);
  return { status: res.status, body: (await res.json().catch(() => ({}))) as any };
};
const json = (method: string, body: unknown): RequestInit => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

before(async () => {
  fs.mkdirSync(paths.configsDir, { recursive: true });
  fs.mkdirSync(paths.outDir, { recursive: true });
  fs.writeFileSync(path.join(paths.configsDir, 'flagship-60.json'), JSON.stringify(flagship, null, 2));
  fs.writeFileSync(path.join(tmp, 'secret.json'), '{"secret":true}');
  server = createStudioApp({ paths, spawnRender: fakeRender }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => {
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('ids and upload names are sanitised', () => {
  assert.ok(isSafeId('partner-cut-2'));
  for (const bad of ['', '../x', 'A', 'a b', 'a/b', '-a', 'a.json', 'x'.repeat(80)]) assert.equal(isSafeId(bad), false, bad);
  assert.equal(safeFileName('../../etc/My Voice (final).MP3', 'narration'), 'my-voice-final.mp3');
  assert.equal(safeFileName('logo.svg', 'logo'), 'logo.svg');
  assert.equal(safeFileName('evil.sh', 'music'), null);
  assert.equal(safeFileName('page.html', 'logo'), null);
  assert.equal(safeFileName('track.mp3', 'logo'), null);
});

test('lists and reads configs', async () => {
  const list = await call('/api/configs');
  assert.deepEqual(list.body.configs.map((c: any) => c.id), ['flagship-60']);
  const one = await call('/api/configs/flagship-60');
  assert.equal(one.body.config.cta.headline, flagship.cta.headline);
  assert.equal((await call('/api/configs/nope')).status, 404);
});

test('save validates and writes; bad ids and bad configs are rejected', async () => {
  const edited = structuredClone(flagship);
  edited.cta.headline = 'BOOK A DEMO';
  const ok = await call('/api/configs/flagship-60', json('PUT', { config: edited }));
  assert.equal(ok.status, 200);
  assert.equal(JSON.parse(fs.readFileSync(path.join(paths.configsDir, 'flagship-60.json'), 'utf8')).cta.headline, 'BOOK A DEMO');

  const broken = structuredClone(flagship);
  broken.scenes[0].durationSec = 'six';
  assert.equal((await call('/api/configs/flagship-60', json('PUT', { config: broken }))).status, 422);
  assert.equal(JSON.parse(fs.readFileSync(path.join(paths.configsDir, 'flagship-60.json'), 'utf8')).cta.headline, 'BOOK A DEMO');

  for (const bad of ['..%2Fsecret', 'Bad_ID', 'a.b', '%2E%2E%2F%2E%2E%2Fx']) {
    const r = await call(`/api/configs/${bad}`, json('PUT', { config: edited }));
    assert.ok(r.status >= 400, `${bad} -> ${r.status}`);
    assert.ok((await call(`/api/configs/${bad}`)).status >= 400);
  }
  assert.deepEqual(fs.readdirSync(paths.configsDir), ['flagship-60.json']);
  assert.equal(fs.readFileSync(path.join(tmp, 'secret.json'), 'utf8'), '{"secret":true}');
});

test('duplicate makes a new file and never overwrites', async () => {
  const copy = structuredClone(flagship);
  copy.affiliate = { ...copy.affiliate, enabled: true, partnerName: 'Northwind Partners' };
  const made = await call('/api/configs/flagship-60/duplicate', json('POST', { newId: 'northwind-affiliate', title: 'Northwind affiliate video', config: copy }));
  assert.equal(made.status, 200);
  const onDisk = JSON.parse(fs.readFileSync(path.join(paths.configsDir, 'northwind-affiliate.json'), 'utf8'));
  assert.equal(onDisk.id, 'northwind-affiliate');
  assert.equal(onDisk.title, 'Northwind affiliate video');
  assert.equal(onDisk.affiliate.partnerName, 'Northwind Partners');
  assert.equal(JSON.parse(fs.readFileSync(path.join(paths.configsDir, 'flagship-60.json'), 'utf8')).id, 'flagship-60');
  assert.equal((await call('/api/configs/flagship-60/duplicate', json('POST', { newId: 'northwind-affiliate', title: 'again' }))).status, 409);
  assert.ok((await call('/api/configs/flagship-60/duplicate', json('POST', { newId: '../oops', title: 'x' }))).status >= 400);
  const plain = await call('/api/configs/flagship-60/duplicate', json('POST', { newId: 'plain-copy', title: 'Plain copy' }));
  assert.equal(plain.status, 200);
  assert.equal(plain.body.config.id, 'plain-copy');
});

test('upload sanitises names, keeps files inside public/user and refuses other types', async () => {
  const send = (q: string, body = 'abc') => call(`/api/upload?${q}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body });
  const up = await send(`kind=narration&filename=${encodeURIComponent('../../Line 1 (take 2).WAV')}&durationSec=3.2`);
  assert.equal(up.status, 200);
  assert.equal(up.body.file, 'user/narration/line-1-take-2.wav');
  assert.equal(up.body.durationSec, 3.2); // not real audio, so the browser's measurement is used
  assert.ok(fs.existsSync(path.join(paths.publicDir, 'user', 'narration', 'line-1-take-2.wav')));
  assert.equal((await send('kind=music&filename=run.sh')).status, 400);
  assert.equal((await send('kind=elsewhere&filename=a.mp3')).status, 400);
  assert.equal((await send('kind=logo&filename=logo.png', '')).status, 400);
  const assets = await call('/api/assets');
  assert.ok(assets.body.uploads.some((u: any) => u.file === 'user/narration/line-1-take-2.wav' && u.kind === 'narration'));
  assert.ok(Array.isArray(assets.body.modules) && assets.body.modules.length > 0);
  const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  assert.deepEqual(walk(paths.publicDir).map((f) => path.relative(paths.publicDir, f)), [path.join('user', 'narration', 'line-1-take-2.wav')]);
});

test('render runs one job at a time and reports progress from the JSON lines', async () => {
  assert.equal((await call('/api/render', json('POST', { id: 'missing', formats: ['square'] }))).status, 404);
  assert.ok((await call('/api/render', json('POST', { id: 'flagship-60', formats: ['cinema'] }))).status >= 400);
  const started = await call('/api/render', json('POST', { id: 'flagship-60', formats: ['square'] }));
  assert.equal(started.status, 200);
  assert.equal(started.body.job.status, 'running');
  assert.equal((await call('/api/render', json('POST', { id: 'flagship-60', formats: ['square'] }))).status, 409);
  let job = started.body.job;
  for (let i = 0; i < 100 && job.status === 'running'; i += 1) {
    await new Promise((r) => setTimeout(r, 20));
    job = (await call('/api/render/status')).body.job;
  }
  assert.equal(job.status, 'finished');
  assert.equal(job.formats.square.done, true);
  assert.deepEqual(job.outputs, ['flagship-60-square.mp4']);
  const args = renderCalls.at(-1)!;
  assert.deepEqual(args.slice(0, 2), ['--config', 'configs/flagship-60.json']);
  assert.ok(args.includes('--json') && args[args.indexOf('--format') + 1] === 'square');
});
