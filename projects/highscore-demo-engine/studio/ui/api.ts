import type { ModuleDef } from '../../src/config/modules';
import type { VideoConfig } from '../../src/config/schema';

export type ConfigSummary = { id: string; title: string; purpose: string; affiliate: boolean };
export type Assets = {
  captures: {
    screens: Record<string, { file: string; title?: string }>;
    sequences: Record<string, { file: string; title?: string; frames?: number; fps?: number }>;
    games?: { id: string; title: string; month?: number | string; theme?: string; thumb?: string }[];
  };
  audio: { music?: { id: string; file: string; title: string; durationSec: number }[]; sfx?: { id: string; file: string; title: string }[] };
  modules: ModuleDef[];
  uploads: { kind: 'narration' | 'music' | 'logo'; file: string; name: string }[];
};
export type RenderJob = {
  id: number;
  configId: string;
  kind: 'video' | 'stills' | 'frames';
  status: 'running' | 'finished' | 'failed';
  stage: string;
  formats: Record<string, { progress: number; done: boolean; output?: string }>;
  outputs: string[];
  error?: string;
  startedAt: number;
  finishedAt?: number;
};
export type OutputFile = { file: string; url: string; bytes: number; modified: number };

const call = async <T,>(url: string, init?: RequestInit): Promise<T> => {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  return data as T;
};
const json = (method: string, body: unknown): RequestInit => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export const api = {
  configs: () => call<{ configs: ConfigSummary[] }>('/api/configs').then((r) => r.configs),
  config: (id: string) => call<{ config: VideoConfig }>(`/api/configs/${id}`).then((r) => r.config),
  save: (config: VideoConfig) => call<{ config: VideoConfig }>(`/api/configs/${config.id}`, json('PUT', { config })).then((r) => r.config),
  duplicate: (id: string, newId: string, title: string, config: VideoConfig) => call<{ config: VideoConfig }>(`/api/configs/${id}/duplicate`, json('POST', { newId, title, config })).then((r) => r.config),
  assets: () => call<Assets>('/api/assets'),
  upload: (kind: 'narration' | 'music' | 'logo', file: File, durationSec = 0) =>
    call<{ file: string; name: string; durationSec: number }>(`/api/upload?kind=${kind}&filename=${encodeURIComponent(file.name)}&durationSec=${durationSec}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file }),
  render: (body: { id: string; formats?: string[]; stills?: boolean; frames?: number[] }) => call<{ job: RenderJob }>('/api/render', json('POST', body)).then((r) => r.job),
  renderStatus: () => call<{ job: RenderJob | null }>('/api/render/status').then((r) => r.job),
  outputs: () => call<{ files: OutputFile[] }>('/api/outputs').then((r) => r.files),
};

/** Length of an audio file, measured in the browser (fallback when the server has no ffprobe). */
export const measureAudio = (file: File) =>
  new Promise<number>((resolve) => {
    const a = new Audio();
    const url = URL.createObjectURL(file);
    const done = (n: number) => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(n) && n > 0 ? n : 0);
    };
    a.onloadedmetadata = () => done(a.duration);
    a.onerror = () => done(0);
    setTimeout(() => done(0), 4000);
    a.src = url;
  });
