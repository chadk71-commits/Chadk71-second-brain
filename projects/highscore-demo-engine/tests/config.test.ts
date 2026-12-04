import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { MODULES, liveModules } from '../src/config/modules';
import { FPS, parseConfig, sceneStarts, totalFrames, totalSeconds } from '../src/config/schema';
import { allSfx, audioManifest, captionCues, musicVolume, toSrt } from '../src/lib/audio';
import { manifest } from '../src/lib/captures';

const dir = path.resolve(__dirname, '..', 'configs');
const configs = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => ({ file: f, config: parseConfig(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))) }));
const flagship = configs.find((c) => c.config.id === 'flagship-60')!.config;
const pub = (p: string) => path.resolve(__dirname, '..', 'public', p);

test('every config file is valid and its id matches its file name', () => {
  assert.ok(configs.length >= 1);
  for (const { file, config } of configs) assert.equal(`${config.id}.json`, file);
});

test('the flagship is exactly 60 seconds at 30 fps', () => {
  assert.equal(FPS, 30);
  assert.equal(totalSeconds(flagship), 60);
  assert.equal(totalFrames(flagship), 1800);
  const starts = sceneStarts(flagship);
  assert.deepEqual(starts.map((s) => s.from), [0, 180, 420, 690, 1050, 1290, 1590]);
  assert.equal(starts.reduce((n, s) => n + s.durationInFrames, 0), 1800);
});

test('the flagship storyboard text is what the brief asks for', () => {
  const text = Object.fromEntries(flagship.scenes.map((s) => [s.type, s.text]));
  assert.deepEqual(text.problem, ['TOO MANY SYSTEMS.', 'NOT ENOUGH CONNECTION.']);
  assert.deepEqual(text.oneSource, ['ONE PLATFORM.', 'ONE SOURCE OF TRUTH.']);
  assert.deepEqual(text.measure, ['EVERYTHING MEASURED.']);
  assert.deepEqual(text.gamify, ['REAL WORK.', 'REAL COMPETITION.', 'REAL EXCITEMENT.']);
  assert.deepEqual(text.rewards, ['REAL ACHIEVEMENTS.', 'REAL REWARDS.']);
  assert.deepEqual(text.operations, ['CONNECTED PEOPLE.', 'INTELLIGENT OPERATIONS.']);
  assert.equal(flagship.cta.headline, 'REQUEST A PERSONAL DEMO');
  assert.equal(flagship.brand.tagline, 'THE BUSINESS OF WINNING.');
});

test('the finale leaves the call to action on screen for at least three seconds', () => {
  const finale = flagship.scenes.find((s) => s.type === 'finale')!;
  const ctaLands = 2.2 * Math.min(1, finale.durationSec / 5.5) + 0.4; // see scenes/Finale.tsx
  assert.ok(finale.durationSec - ctaLands - 0.35 >= 3, 'CTA must hold ≥ 3 s before the fade');
});

test('no config features a module that HighScore has not shipped', () => {
  for (const { config } of configs) {
    for (const id of config.featured.modules) {
      const m = MODULES.find((x) => x.id === id);
      assert.ok(m, `${config.id}: unknown module ${id}`);
      assert.equal(m!.status, 'live', `${config.id}: module ${id} is not live in HighScore`);
    }
    assert.equal(liveModules(config.featured.modules).length, config.featured.modules.length);
  }
});

test('narration lines are in order, do not overlap and fit inside the video', () => {
  for (const { config } of configs) {
    const cues = captionCues(config);
    for (let i = 1; i < cues.length; i += 1) assert.ok(cues[i].from >= cues[i - 1].to - 1e-6, `${config.id}: caption ${i} overlaps`);
    for (const l of config.audio.narration.lines) assert.ok(l.startSec < totalSeconds(config), `${config.id}: ${l.id} starts after the end`);
    assert.ok(toSrt(cues).length === 0 || toSrt(cues).includes('-->'));
  }
});

test('every referenced asset exists (music, narration files, clips, sound effects)', () => {
  for (const { config } of configs) {
    if (config.audio.music.file) assert.ok(fs.existsSync(pub(config.audio.music.file)), `${config.id}: music ${config.audio.music.file}`);
    for (const l of config.audio.narration.lines) if (l.file) assert.ok(fs.existsSync(pub(l.file)), `${config.id}: narration ${l.file}`);
    for (const id of config.featured.arenaGames) assert.ok(manifest.sequences[id], `${config.id}: clip ${id} is not in the capture manifest`);
    for (const cue of allSfx(config)) assert.ok(audioManifest.sfx?.some((s) => s.id === cue.id), `${config.id}: sound "${cue.id}" missing`);
  }
  for (const s of Object.values(manifest.screens)) assert.ok(fs.existsSync(pub(s.file)), s.file);
  for (const s of Object.values(manifest.sequences)) assert.ok(fs.existsSync(pub(s.file)), s.file);
  for (const s of audioManifest.sfx ?? []) assert.ok(fs.existsSync(pub(s.file)), s.file);
});

test('third-party candidate games are never featured', () => {
  for (const { config } of configs) for (const id of config.featured.arenaGames) assert.ok(!/closer-kart-(turbo|racer)/.test(id), `${config.id}: ${id}`);
});

test('music ducks under narration only when a narration file is attached', () => {
  const quiet = musicVolume(flagship, 30 * 30);
  assert.ok(quiet > 0 && quiet <= flagship.audio.music.volume + 1e-9);
  const withVo = parseConfig({ ...flagship, audio: { ...flagship.audio, narration: { ...flagship.audio.narration, lines: [{ id: 'x', text: 'one two three four five six', startSec: 10, file: 'audio/vo/x.mp3', durationSec: 3 }] } } });
  assert.ok(Math.abs(musicVolume(withVo, 11 * 30) - flagship.audio.music.volume * flagship.audio.music.duckTo) < 1e-6);
  assert.ok(Math.abs(musicVolume(withVo, 20 * 30) - flagship.audio.music.volume) < 1e-6);
  assert.equal(musicVolume(withVo, totalFrames(withVo)), 0);
});
