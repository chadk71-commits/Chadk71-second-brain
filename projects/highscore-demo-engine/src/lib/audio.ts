import rawAudio from '../../public/audio/manifest.json';
import { FPS, lineSeconds, sceneStarts, totalFrames, type VideoConfig } from '../config/schema';
import { SCENES } from '../scenes';

type AudioManifest = {
  music?: { id: string; file: string; title: string; durationSec: number }[];
  sfx?: { id: string; file: string; title: string; durationSec: number }[];
};
export const audioManifest = rawAudio as unknown as AudioManifest;
export const sfxFile = (id: string) => audioManifest.sfx?.find((s) => s.id === id)?.file;

/** Every sound-effect cue of the video in absolute frames. */
export const allSfx = (config: VideoConfig) =>
  sceneStarts(config).flatMap(({ scene, from, durationInFrames }) =>
    SCENES[scene.type]
      .sfx(durationInFrames / FPS, config)
      .filter((cue) => cue.at >= 0 && cue.at < durationInFrames / FPS)
      .map((cue) => ({ ...cue, frame: from + Math.round(cue.at * FPS), sceneId: scene.id })),
  );

/** Music level for a frame: ducks under narration, fades at the very end. */
export const musicVolume = (config: VideoConfig, frame: number) => {
  const { music, narration } = config.audio;
  const t = frame / FPS;
  const total = totalFrames(config) / FPS;
  let duck = 0;
  if (narration.enabled) {
    for (const l of narration.lines) {
      if (!l.file) continue;
      const a = l.startSec;
      const b = l.startSec + lineSeconds(l);
      const env = Math.min(Math.max(0, (t - (a - 0.25)) / 0.25), 1, Math.max(0, (b + 0.45 - t) / 0.45));
      duck = Math.max(duck, env);
    }
  }
  const level = music.volume * (1 - duck * (1 - music.duckTo));
  const fadeIn = Math.min(1, t / 0.08);
  const fadeOut = Math.min(1, Math.max(0, (total - t) / 0.5));
  return Math.max(0, level * fadeIn * fadeOut);
};

/** Caption cues: each narration line split into short, readable chunks. */
export type CaptionCue = { from: number; to: number; text: string };
export const captionCues = (config: VideoConfig): CaptionCue[] => {
  const cues: CaptionCue[] = [];
  const lines = [...config.audio.narration.lines].sort((a, b) => a.startSec - b.startSec);
  lines.forEach((l, li) => {
    const dur = lineSeconds(l);
    const next = lines[li + 1]?.startSec ?? Infinity;
    const end = Math.min(l.startSec + dur + 0.25, next - 0.05);
    const parts = l.text.match(/[^.!?:,]+[.!?:,]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [l.text];
    // Merge tiny fragments, split long ones, so each cue is 2-8 words.
    const chunks: string[] = [];
    for (const p of parts) {
      const words = p.split(/\s+/);
      if (chunks.length && (chunks[chunks.length - 1].split(/\s+/).length + words.length <= 7)) chunks[chunks.length - 1] += ` ${p}`;
      else if (words.length > 9) {
        const mid = Math.ceil(words.length / 2);
        chunks.push(words.slice(0, mid).join(' '), words.slice(mid).join(' '));
      } else chunks.push(p);
    }
    const chars = chunks.reduce((n, c) => n + c.length, 0) || 1;
    let at = l.startSec;
    chunks.forEach((c, i) => {
      const len = ((end - l.startSec) * c.length) / chars;
      cues.push({ from: at, to: i === chunks.length - 1 ? end : at + len, text: c });
      at += len;
    });
  });
  return cues;
};

const stamp = (s: number, sep: string) => {
  const ms = Math.round(s * 1000);
  const p = (n: number, l = 2) => String(n).padStart(l, '0');
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}${sep}${p(ms % 1000, 3)}`;
};
export const toSrt = (cues: CaptionCue[]) => cues.map((c, i) => `${i + 1}\n${stamp(c.from, ',')} --> ${stamp(c.to, ',')}\n${c.text}\n`).join('\n');
export const toVtt = (cues: CaptionCue[]) => `WEBVTT\n\n${cues.map((c) => `${stamp(c.from, '.')} --> ${stamp(c.to, '.')}\n${c.text}\n`).join('\n')}`;
