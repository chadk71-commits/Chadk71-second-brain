import { Player, type PlayerRef } from '@remotion/player';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FORMATS, FPS, estimateLineSeconds, sceneStarts, totalFrames, totalSeconds, videoConfigSchema, type FormatId, type VideoConfig } from '../../src/config/schema';
import { Trailer } from '../../src/Trailer';
import { api, measureAudio, type Assets, type ConfigSummary, type OutputFile, type RenderJob } from './api';
import { Check, ColorField, Field, NumberField, Section, Slider, TextField, UploadButton } from './controls';

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
const mb = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const secs = (n: number) => `${(Math.round(n * 10) / 10).toFixed(1)} s`;
const SCENE_COLORS: Record<string, string> = { problem: '#f4a6a6', oneSource: '#a8d5f3', measure: '#b9e4c9', gamify: '#ffc20e', rewards: '#ffe08a', operations: '#c9c2f5', finale: '#8fd3ff' };

const useDebounced = <T,>(value: T, ms: number) => {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
};

export const App: React.FC = () => {
  const [configs, setConfigs] = useState<ConfigSummary[]>([]);
  const [assets, setAssets] = useState<Assets | null>(null);
  const [config, setConfig] = useState<VideoConfig | null>(null);
  const [saved, setSaved] = useState('');
  const [format, setFormat] = useState<FormatId>('landscape');
  const [sceneId, setSceneId] = useState<string | null>(null);
  const [loopScene, setLoopScene] = useState(true);
  const [toast, setToast] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);
  const [job, setJob] = useState<RenderJob | null>(null);
  const [outputs, setOutputs] = useState<OutputFile[]>([]);
  const [renderFormats, setRenderFormats] = useState<Record<FormatId, boolean>>({ landscape: true, vertical: false, square: false });
  const [frame, setFrame] = useState(0);
  const player = useRef<PlayerRef>(null);

  const say = useCallback((kind: 'ok' | 'bad', text: string) => {
    setToast({ kind, text });
    setTimeout(() => setToast((t) => (t && t.text === text ? null : t)), kind === 'ok' ? 2600 : 7000);
  }, []);
  const guard = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    try {
      return await fn();
    } catch (e) {
      say('bad', String((e as Error).message ?? e));
      return undefined;
    }
  }, [say]);

  const refreshLists = useCallback(async () => {
    const [c, a, o] = await Promise.all([api.configs(), api.assets(), api.outputs()]);
    setConfigs(c);
    setAssets(a);
    setOutputs(o);
    return c;
  }, []);

  const open = useCallback(async (id: string) => {
    const c = await guard(() => api.config(id));
    if (!c) return;
    setConfig(c);
    setSaved(JSON.stringify(c));
    setSceneId(null);
    history.replaceState(null, '', `?video=${id}`);
  }, [guard]);

  useEffect(() => {
    guard(async () => {
      const list = await refreshLists();
      const wanted = new URLSearchParams(location.search).get('video');
      const first = list.find((c) => c.id === wanted) ?? list.find((c) => c.id === 'flagship-60') ?? list[0];
      if (first) await open(first.id);
      setJob(await api.renderStatus());
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = !!config && JSON.stringify(config) !== saved;
  const patch = useCallback((fn: (draft: VideoConfig) => void) => {
    setConfig((c) => {
      if (!c) return c;
      const d = clone(c);
      fn(d);
      return d;
    });
  }, []);

  // --- what the player shows: the last VALID version of the working copy, slightly debounced
  const debounced = useDebounced(config, 220);
  const lastValid = useRef<VideoConfig | null>(null);
  const check = useMemo(() => (debounced ? videoConfigSchema.safeParse(debounced) : null), [debounced]);
  if (check?.success) lastValid.current = check.data;
  const live = lastValid.current;
  const problem = check && !check.success ? check.error.issues.slice(0, 3).map((i) => `${i.path.join('.')}: ${i.message}`).join(' · ') : '';

  const save = useCallback(async () => {
    if (!config) return false;
    const c = await guard(() => api.save(config));
    if (!c) return false;
    setConfig(c);
    setSaved(JSON.stringify(c));
    setConfigs(await api.configs());
    say('ok', 'Saved.');
    return true;
  }, [config, guard, say]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        save();
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('beforeunload', onLeave);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('beforeunload', onLeave);
    };
  }, [save, dirty]);

  const duplicate = useCallback(async (suggest?: { title: string; mutate?: (c: VideoConfig) => void }) => {
    if (!config) return;
    const title = window.prompt('Name for the new video', suggest?.title ?? `${config.title} (copy)`);
    if (!title) return;
    const id = slug(title);
    if (!id) return say('bad', 'Use letters or numbers in the name.');
    const source = clone(config);
    suggest?.mutate?.(source);
    const c = await guard(() => api.duplicate(config.id, id, title, source));
    if (!c) return;
    await refreshLists();
    setConfig(c);
    setSaved(JSON.stringify(c));
    history.replaceState(null, '', `?video=${c.id}`);
    say('ok', `Created “${title}”. The original is unchanged.`);
  }, [config, guard, refreshLists, say]);

  // --- player ↔ scenes
  const starts = useMemo(() => (live ? sceneStarts(live) : []), [live]);
  const active = starts.find((s) => s.scene.id === sceneId) ?? null;
  const frames = live ? totalFrames(live) : 1;
  const inFrame = active ? Math.min(active.from, frames - 1) : null;
  const outFrame = active ? Math.min(active.from + active.durationInFrames - 1, frames - 1) : null;

  useEffect(() => {
    const p = player.current;
    if (!p) return;
    const onFrame = (e: { detail: { frame: number } }) => setFrame(e.detail.frame);
    p.addEventListener('frameupdate', onFrame);
    return () => p.removeEventListener('frameupdate', onFrame);
  }, [live?.id, format, sceneId, !!live]); // eslint-disable-line react-hooks/exhaustive-deps

  const playScene = (id: string | null) => {
    setSceneId(id);
    const s = starts.find((x) => x.scene.id === id);
    setTimeout(() => {
      player.current?.seekTo(s ? s.from : 0);
      player.current?.play();
    }, 60);
  };

  // --- render polling
  useEffect(() => {
    if (!job || job.status !== 'running') return;
    const id = setInterval(async () => {
      const j = await api.renderStatus().catch(() => null);
      if (!j) return;
      setJob(j);
      if (j.status !== 'running') {
        setOutputs(await api.outputs());
        say(j.status === 'finished' ? 'ok' : 'bad', j.status === 'finished' ? 'Render finished.' : `Render failed: ${j.error ?? ''}`);
      }
    }, 900);
    return () => clearInterval(id);
  }, [job?.id, job?.status, say]); // eslint-disable-line react-hooks/exhaustive-deps

  const render = async (stills: boolean) => {
    if (!config) return;
    if (dirty && !(await save())) return;
    const formats = (Object.keys(renderFormats) as FormatId[]).filter((f) => renderFormats[f]);
    if (!stills && !formats.length) return say('bad', 'Tick at least one format.');
    const j = await guard(() => api.render({ id: config.id, formats, stills }));
    if (j) setJob(j);
  };

  if (!config || !assets) return <div className="hs-loading">Loading the Demo Studio…{toast && <div className={`hs-toast ${toast.kind}`}>{toast.text}</div>}</div>;

  const total = totalSeconds(config);
  const isFlagship = /flagship|affiliate/.test(config.id) || Math.abs(total - 60) < 3;
  const F = FORMATS[format];
  const seqIds = Object.keys(assets.captures.sequences ?? {});
  const gameOptions = Array.from(new Set([...seqIds.filter((s) => s.startsWith('game-')), ...(assets.captures.games ?? []).map((g) => (g.id.startsWith('game-') ? g.id : `game-${g.id}`))]));
  const gameTitle = (id: string) => assets.captures.games?.find((g) => g.id === id || `game-${g.id}` === id)?.title ?? assets.captures.sequences?.[id]?.title ?? id.replace(/^game-/, '');
  const celebrationOptions = seqIds.filter((s) => s.includes('celebration'));
  const musicOptions = [...(assets.audio.music ?? []).map((m) => ({ file: m.file, label: `${m.title} (${secs(m.durationSec)})` })), ...assets.uploads.filter((u) => u.kind === 'music').map((u) => ({ file: u.file, label: `Your upload: ${u.name}` }))];
  if (config.audio.music.file && !musicOptions.some((m) => m.file === config.audio.music.file)) musicOptions.push({ file: config.audio.music.file, label: config.audio.music.file });
  const uploadAudio = async (kind: 'narration' | 'music', file: File) => {
    const measured = await measureAudio(file);
    return guard(() => api.upload(kind, file, measured));
  };
  const lines = config.audio.narration.lines;

  return (
    <div className="hs-app">
      <header className="hs-top">
        <div className="hs-brand">
          <span className="hs-badge">🏆</span>
          <span className="hs-name">HIGHSCORE.</span>
          <span className="hs-tag">DEMO STUDIO</span>
        </div>
        <label className="hs-picker">
          <span>Video</span>
          <select
            data-testid="video-picker"
            value={config.id}
            onChange={(e) => {
              if (dirty && !window.confirm('You have unsaved changes. Switch videos and lose them?')) return;
              open(e.target.value);
            }}
          >
            {configs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        <div className="hs-top-actions">
          <span className={`hs-dirty ${dirty ? 'on' : ''}`} data-testid="dirty">{dirty ? '● Unsaved changes' : '✓ All changes saved'}</span>
          <button className="hs-btn" onClick={() => duplicate()}>Duplicate</button>
          <button className="hs-btn" disabled={!dirty} onClick={() => window.confirm('Throw away the changes since the last save?') && open(config.id)}>Revert</button>
          <button className="hs-btn gold" data-testid="save" disabled={!dirty} onClick={save}>Save</button>
        </div>
      </header>

      <main className="hs-main">
        {/* ------------------------------------------------ preview */}
        <section className="hs-stage">
          <div className="hs-stage-bar">
            <div className="hs-seg" role="tablist" aria-label="Format">
              {(Object.keys(FORMATS) as FormatId[]).map((f) => (
                <button key={f} role="tab" aria-selected={format === f} data-testid={`format-${f}`} className={format === f ? 'on' : ''} onClick={() => setFormat(f)}>
                  {f === 'landscape' ? 'Landscape 16:9' : f === 'vertical' ? 'Vertical 9:16' : 'Square 1:1'}
                </button>
              ))}
            </div>
            <span className="hs-muted">{F.width} × {F.height} · {FPS} fps · {secs(total)} · frame {frame}</span>
          </div>
          <div className={`hs-player-wrap ${format}`}>
            <div className="hs-player" style={{ aspectRatio: `${F.width} / ${F.height}` }} data-testid="player">
              {live && (
                <Player
                  key={`${format}-${sceneId ?? 'all'}`}
                  ref={player}
                  component={Trailer}
                  inputProps={{ config: live }}
                  durationInFrames={frames}
                  compositionWidth={F.width}
                  compositionHeight={F.height}
                  fps={FPS}
                  controls
                  loop={active ? loopScene : false}
                  inFrame={inFrame}
                  outFrame={outFrame}
                  initialFrame={inFrame ?? 0}
                  style={{ width: '100%', height: '100%' }}
                  numberOfSharedAudioTags={0}
                  acknowledgeRemotionLicense
                  errorFallback={({ error }) => <div className="hs-player-error">This scene could not be shown: {error.message}</div>}
                />
              )}
            </div>
          </div>
          {problem && <div className="hs-warn" data-testid="problem">Preview paused until this is fixed: {problem}</div>}

          <div className="hs-strip-head">
            <strong>Scenes</strong>
            <button className={`hs-btn small ${!sceneId ? 'on' : ''}`} data-testid="play-all" onClick={() => playScene(null)}>▶ Play all</button>
            <label className="hs-inline"><input type="checkbox" checked={loopScene} onChange={(e) => setLoopScene(e.target.checked)} /> Loop the selected scene</label>
            <span className="hs-muted">Click a scene to play just that part.</span>
            {isFlagship && Math.abs(total - 60) > 0.001 && <span className="hs-pill bad" data-testid="strip-total">Total {secs(total)} — should be 60.0 s</span>}
          </div>
          <div className="hs-strip" data-testid="scene-strip">
            {config.scenes.map((s) => (
              <button key={s.id} data-testid={`scene-${s.id}`} className={`hs-scene ${s.enabled ? '' : 'off'} ${sceneId === s.id ? 'on' : ''}`} style={{ flexGrow: s.enabled ? s.durationSec : 2.5, background: s.enabled ? SCENE_COLORS[s.type] : undefined }} disabled={!s.enabled} onClick={() => playScene(s.id)} title={s.enabled ? `Play “${s.label}”` : 'This scene is switched off'}>
                <span className="t">{s.label}</span>
                <span className="d">{s.enabled ? secs(s.durationSec) : 'off'}</span>
              </button>
            ))}
          </div>

          <Section title="Export" hint="Renders MP4 (H.264 + AAC) files into the project’s out folder. Unsaved changes are saved first." open>
            <div className="hs-row wrap">
              {(Object.keys(FORMATS) as FormatId[]).map((f) => (
                <Check key={f} label={`${f[0].toUpperCase()}${f.slice(1)} ${FORMATS[f].width}×${FORMATS[f].height}`} checked={renderFormats[f]} onChange={(v) => setRenderFormats((r) => ({ ...r, [f]: v }))} />
              ))}
            </div>
            <div className="hs-row wrap">
              <button className="hs-btn gold big" data-testid="render" disabled={job?.status === 'running'} onClick={() => render(false)}>🎬 Render video</button>
              <button className="hs-btn" data-testid="render-stills" disabled={job?.status === 'running'} onClick={() => render(true)}>Poster + thumbnail</button>
            </div>
            {job && (
              <div className={`hs-job ${job.status}`} data-testid="job">
                <div className="hs-job-head">
                  <strong>{job.status === 'running' ? job.stage : job.status === 'finished' ? `Finished: ${job.configId}` : 'Render failed'}</strong>
                  <span className="hs-muted">{Math.round(((job.finishedAt ?? Date.now()) - job.startedAt) / 1000)} s</span>
                </div>
                {Object.entries(job.formats).map(([f, st]) => (
                  <div key={f} className="hs-progress">
                    <span>{f}</span>
                    <div className="bar"><div style={{ width: `${Math.round(st.progress * 100)}%` }} /></div>
                    <span>{st.done ? '✓' : `${Math.round(st.progress * 100)}%`}</span>
                  </div>
                ))}
                {job.kind !== 'video' && job.status === 'running' && <div className="hs-progress"><span>stills</span><div className="bar indeterminate"><div /></div><span /></div>}
                {job.error && <div className="hs-warn">{job.error}</div>}
              </div>
            )}
            <div className="hs-outputs" data-testid="outputs">
              {outputs.filter((o) => !o.file.startsWith('frames/')).slice(0, 14).map((o) => (
                <a key={o.file} href={o.url} download className="hs-output">
                  <span>{/\.mp4$/.test(o.file) ? '🎞' : /\.(png|jpg)$/.test(o.file) ? '🖼' : '📄'} {o.file}</span>
                  <span className="hs-muted">{mb(o.bytes)} · {new Date(o.modified).toLocaleString()}</span>
                </a>
              ))}
              {!outputs.length && <span className="hs-muted">Nothing rendered yet.</span>}
            </div>
          </Section>
        </section>

        {/* ------------------------------------------------ controls */}
        <aside className="hs-panel">
          <Section title="Scenes" hint="Switch scenes on or off, set how long each runs and edit the words on screen." open>
            <div className={`hs-total ${isFlagship && Math.abs(total - 60) > 0.001 ? 'bad' : ''}`} data-testid="total">
              Total length: <strong>{secs(total)}</strong>
              {isFlagship && Math.abs(total - 60) > 0.001 ? ` — the flagship should be exactly 60.0 s (${total > 60 ? 'remove' : 'add'} ${secs(Math.abs(total - 60))}). The music is cut to the standard timings.` : isFlagship ? ' ✓ exactly 60 seconds' : ''}
            </div>
            {config.scenes.map((s, i) => (
              <div key={s.id} className={`hs-card ${s.enabled ? '' : 'off'}`}>
                <div className="hs-row">
                  <span className="hs-dot" style={{ background: SCENE_COLORS[s.type] }} />
                  <Check label={s.label} checked={s.enabled} onChange={(v) => patch((d) => { d.scenes[i].enabled = v; })} strong />
                  <NumberField label="Seconds" testid={`dur-${s.id}`} value={s.durationSec} min={1} max={120} step={0.5} onChange={(v) => patch((d) => { d.scenes[i].durationSec = v; })} compact />
                </div>
                {s.type !== 'finale' && (
                  <TextField label="On-screen text (one line per row)" multiline rows={Math.max(1, s.text.length)} value={s.text.join('\n')} onChange={(v) => patch((d) => { d.scenes[i].text = v.split('\n'); })} />
                )}
                {s.type === 'finale' && <div className="hs-muted">The finale shows the logo, the brand statement and the call to action (edit them under “Brand &amp; call to action”).</div>}
              </div>
            ))}
          </Section>

          <Section title="Narration & captions" hint="Each line has its own recording, so one line can be replaced without redoing the rest. Captions follow the text and timings here.">
            <div className="hs-row wrap">
              <Check label="Narration on" checked={config.audio.narration.enabled} onChange={(v) => patch((d) => { d.audio.narration.enabled = v; })} />
              <Check label="Captions on" checked={config.audio.captions.enabled} onChange={(v) => patch((d) => { d.audio.captions.enabled = v; })} />
            </div>
            <Slider label="Narration volume" value={config.audio.narration.volume} min={0} max={2} onChange={(v) => patch((d) => { d.audio.narration.volume = v; })} />
            {!lines.some((l) => l.file) && <div className="hs-note">No voice recordings are attached yet, so the video plays with music, effects and captions only. Attach an audio file to each line (MP3 or WAV).</div>}
            {lines.map((l, i) => {
              const len = l.durationSec > 0 ? l.durationSec : estimateLineSeconds(l.text);
              const next = lines[i + 1]?.startSec ?? total;
              const over = l.durationSec > 0 && l.startSec + len > next + 0.05;
              return (
                <div key={l.id} className="hs-card">
                  <TextField label={`Line ${i + 1}`} multiline rows={Math.max(2, Math.ceil(l.text.length / 46))} value={l.text} onChange={(v) => patch((d) => { d.audio.narration.lines[i].text = v; })} />
                  <div className="hs-row wrap">
                    <NumberField label="Starts at (s)" value={l.startSec} min={0} max={600} step={0.1} onChange={(v) => patch((d) => { d.audio.narration.lines[i].startSec = v; })} compact />
                    <span className={`hs-pill ${over ? 'bad' : ''}`}>{l.durationSec > 0 ? `${secs(len)} recorded` : `≈ ${secs(len)} (estimate)`}{over ? ' · overlaps the next line' : ''}</span>
                    <UploadButton label={l.file ? 'Replace audio' : 'Attach audio'} accept="audio/*,.mp3,.wav,.m4a" onFile={async (f) => {
                      const up = await uploadAudio('narration', f);
                      if (up) { patch((d) => { d.audio.narration.lines[i].file = up.file; d.audio.narration.lines[i].durationSec = up.durationSec; }); setAssets(await api.assets()); }
                    }} />
                    {l.file && <button className="hs-btn small" onClick={() => patch((d) => { d.audio.narration.lines[i].file = ''; d.audio.narration.lines[i].durationSec = 0; })}>Remove audio</button>}
                    <button className="hs-btn small ghost" title="Delete this line" onClick={() => patch((d) => { d.audio.narration.lines.splice(i, 1); })}>✕</button>
                  </div>
                  {l.file && <div className="hs-muted">🔊 {l.file}</div>}
                </div>
              );
            })}
            <button className="hs-btn small" onClick={() => patch((d) => { const n = d.audio.narration.lines; n.push({ id: `line-${String(n.length + 1).padStart(2, '0')}-${Date.now().toString(36).slice(-3)}`, text: 'New line.', startSec: Math.round(((n[n.length - 1]?.startSec ?? 0) + 3) * 10) / 10, file: '', durationSec: 0 }); })}>+ Add a line</button>
          </Section>

          <Section title="Music" hint="Pick a track. The music automatically drops while a narration recording is speaking.">
            <Check label="Music on" checked={config.audio.music.enabled} onChange={(v) => patch((d) => { d.audio.music.enabled = v; })} />
            <Field label="Track">
              <select data-testid="music" value={config.audio.music.file} onChange={(e) => patch((d) => { d.audio.music.file = e.target.value; })}>
                {musicOptions.map((m) => <option key={m.file} value={m.file}>{m.label}</option>)}
              </select>
            </Field>
            <UploadButton label="Upload your own track" accept="audio/*,.mp3,.wav,.m4a" onFile={async (f) => {
              const up = await uploadAudio('music', f);
              if (up) { setAssets(await api.assets()); patch((d) => { d.audio.music.file = up.file; }); }
            }} />
            <Slider label="Music volume" value={config.audio.music.volume} min={0} max={1} onChange={(v) => patch((d) => { d.audio.music.volume = v; })} />
            <Slider label="Level under narration" value={config.audio.music.duckTo} min={0} max={1} onChange={(v) => patch((d) => { d.audio.music.duckTo = v; })} />
            <div className="hs-muted">Only use music you made or have a commercial licence for.</div>
          </Section>

          <Section title="Sound effects" hint="Whooshes, impacts, coins and celebration sounds that are timed to the pictures.">
            <Check label="Sound effects on" checked={config.audio.sfx.enabled} onChange={(v) => patch((d) => { d.audio.sfx.enabled = v; })} />
            <Slider label="Effects volume" value={config.audio.sfx.volume} min={0} max={1} onChange={(v) => patch((d) => { d.audio.sfx.volume = v; })} />
          </Section>

          <Section title="Arena games & celebration" hint="Which real game clips flash by in the Arena scene (in this order), and which celebration plays after the sale.">
            {!seqIds.some((s) => s.startsWith('game-')) && <div className="hs-note">No game clips have been recorded yet, so the Arena scene plays without them. You can still choose and order the games; run “npm run capture” to record the clips.</div>}
            {config.featured.arenaGames.map((g, i) => (
              <div key={`${g}-${i}`} className="hs-row hs-order">
                <span className="n">{i + 1}</span>
                <span className={`grow ${seqIds.includes(g) ? '' : 'missing'}`}>{gameTitle(g)}{seqIds.includes(g) ? '' : ' (clip not captured)'}</span>
                <button className="hs-btn small ghost" disabled={i === 0} onClick={() => patch((d) => { const a = d.featured.arenaGames; [a[i - 1], a[i]] = [a[i], a[i - 1]]; })}>↑</button>
                <button className="hs-btn small ghost" disabled={i === config.featured.arenaGames.length - 1} onClick={() => patch((d) => { const a = d.featured.arenaGames; [a[i + 1], a[i]] = [a[i], a[i + 1]]; })}>↓</button>
                <button className="hs-btn small ghost" onClick={() => patch((d) => { d.featured.arenaGames.splice(i, 1); })}>✕</button>
              </div>
            ))}
            {gameOptions.filter((g) => !config.featured.arenaGames.includes(g)).length > 0 && (
              <Field label="Add a game">
                <select data-testid="add-game" value="" onChange={(e) => e.target.value && patch((d) => { d.featured.arenaGames.push(e.target.value); })}>
                  <option value="">Choose…</option>
                  {gameOptions.filter((g) => !config.featured.arenaGames.includes(g)).map((g) => <option key={g} value={g}>{gameTitle(g)}{seqIds.includes(g) ? '' : ' (clip not captured)'}</option>)}
                </select>
              </Field>
            )}
            <Field label="Celebration after the sale">
              {celebrationOptions.length ? (
                <select data-testid="celebration" value={config.featured.celebration} onChange={(e) => patch((d) => { d.featured.celebration = e.target.value; })}>
                  {!celebrationOptions.includes(config.featured.celebration) && <option value={config.featured.celebration}>{config.featured.celebration} (not captured)</option>}
                  {celebrationOptions.map((c) => <option key={c} value={c}>{assets.captures.sequences[c]?.title ?? c}</option>)}
                </select>
              ) : (
                <span className="hs-muted">No celebration clips captured yet (using “{config.featured.celebration}”).</span>
              )}
            </Field>
          </Section>

          <Section title="Modules featured" hint="The screens shown in the “Intelligent Operations” scene. The first three ticked get a close-up. Only modules that are live in HighScore can be shown.">
            {assets.modules.map((m) => {
              const on = config.featured.modules.includes(m.id);
              const planned = m.status !== 'live';
              const captured = !!assets.captures.screens?.[m.screen];
              return (
                <div key={m.id} className={`hs-row hs-module ${planned ? 'planned' : ''}`}>
                  <Check label={m.label} checked={on && !planned} disabled={planned} onChange={(v) => patch((d) => { d.featured.modules = v ? [...d.featured.modules, m.id] : d.featured.modules.filter((x) => x !== m.id); })} />
                  <span className="hs-muted grow">{planned ? 'Not released yet — cannot be advertised' : `${m.blurb}${captured ? '' : ' · screen not captured yet'}`}</span>
                </div>
              );
            })}
          </Section>

          <Section title="Brand & call to action" hint="The closing message and the brand wording and colours.">
            <TextField label="Call to action (button)" testid="cta" value={config.cta.headline} onChange={(v) => patch((d) => { d.cta.headline = v; })} />
            <TextField label="Line under the button (optional)" value={config.cta.subline} onChange={(v) => patch((d) => { d.cta.subline = v; })} />
            <TextField label="Link shown (optional)" placeholder="highscore.example/demo" value={config.cta.url} onChange={(v) => patch((d) => { d.cta.url = v; })} />
            <TextField label="Product name" value={config.brand.productName} onChange={(v) => patch((d) => { d.brand.productName = v; })} />
            <TextField label="Tagline" value={config.brand.tagline} onChange={(v) => patch((d) => { d.brand.tagline = v; })} />
            {[0, 1, 2].map((i) => (
              <TextField key={i} label={`Brand statement ${i + 1}`} value={config.brand.statement[i] ?? ''} onChange={(v) => patch((d) => { const s = [...d.brand.statement]; while (s.length < 3) s.push(''); s[i] = v; d.brand.statement = s.filter((x, j) => x || j < i); })} />
            ))}
            <div className="hs-colors">
              {(['electric', 'powder', 'gold', 'navy', 'deep'] as const).map((k) => (
                <ColorField key={k} label={{ electric: 'Electric blue', powder: 'Powder blue', gold: 'Gold', navy: 'Dark navy', deep: 'Deep background' }[k]} value={config.brand.colors[k]} onChange={(v) => patch((d) => { d.brand.colors[k] = v; })} />
              ))}
            </div>
            <div className="hs-row wrap">
              <UploadButton label={config.brand.logoFile ? 'Replace logo image' : 'Use a logo image instead'} accept="image/*" onFile={async (f) => { const up = await guard(() => api.upload('logo', f)); if (up) patch((d) => { d.brand.logoFile = up.file; }); }} />
              {config.brand.logoFile && <button className="hs-btn small" onClick={() => patch((d) => { d.brand.logoFile = ''; })}>Back to the HighScore logo</button>}
            </div>
            <div className="hs-muted">Leave the logo image empty to use the real HighScore logo with its trophy and tagline.</div>
          </Section>

          <Section title="Affiliate partner" hint="Personalise the ending for a partner: their name, referral link and a QR code.">
            <Check label="Show affiliate branding in the finale" checked={config.affiliate.enabled} onChange={(v) => patch((d) => { d.affiliate.enabled = v; })} />
            <TextField label="Partner name" testid="partner" value={config.affiliate.partnerName} onChange={(v) => patch((d) => { d.affiliate.partnerName = v; })} />
            <TextField label="Referral link" placeholder="https://…?ref=partner" value={config.affiliate.referralUrl} onChange={(v) => patch((d) => { d.affiliate.referralUrl = v; })} />
            <Check label="Show a QR code for the referral link" checked={config.affiliate.showQr} onChange={(v) => patch((d) => { d.affiliate.showQr = v; })} />
            <div className="hs-row wrap">
              <UploadButton label={config.affiliate.logoFile ? 'Replace partner logo' : 'Upload partner logo'} accept="image/*" onFile={async (f) => { const up = await guard(() => api.upload('logo', f)); if (up) patch((d) => { d.affiliate.logoFile = up.file; }); }} />
              {config.affiliate.logoFile && <button className="hs-btn small" onClick={() => patch((d) => { d.affiliate.logoFile = ''; })}>Remove logo</button>}
            </div>
            <button className="hs-btn gold" data-testid="save-affiliate" onClick={() => duplicate({ title: `${config.affiliate.partnerName || 'Partner'} affiliate video`, mutate: (c) => { c.affiliate.enabled = true; c.purpose = 'Partner marketing'; } })}>Save as a new affiliate video</button>
            <div className="hs-muted">This makes a separate copy for the partner and leaves this video as it is.</div>
          </Section>

          <Section title="Story data (made-up demo figures)" hint="The invented agency, employee and sale used in the story. Never put real customer or pay information here.">
            <TextField label="Agency name" value={config.story.agencyName} onChange={(v) => patch((d) => { d.story.agencyName = v; })} />
            <TextField label="Employee" value={config.story.employee} onChange={(v) => patch((d) => { d.story.employee = v; })} />
            <TextField label="Sale" value={config.story.saleLabel} onChange={(v) => patch((d) => { d.story.saleLabel = v; })} />
            <div className="hs-grid2">
              <NumberField label="Sale premium ($)" value={config.story.salePremium} min={0} max={1000000} step={10} onChange={(v) => patch((d) => { d.story.salePremium = v; })} />
              <NumberField label="Tokens earned" value={config.story.saleTokens} min={0} max={100000} step={1} onChange={(v) => patch((d) => { d.story.saleTokens = v; })} />
              <NumberField label="Rank before" value={config.story.rankFrom} min={1} max={3} step={1} onChange={(v) => patch((d) => { d.story.rankFrom = v; })} />
              <NumberField label="Rank after" value={config.story.rankTo} min={1} max={3} step={1} onChange={(v) => patch((d) => { d.story.rankTo = v; })} />
              <NumberField label="Wallet before" value={config.story.walletFrom} min={0} max={1000000} step={1} onChange={(v) => patch((d) => { d.story.walletFrom = v; })} />
              <NumberField label="Wallet after" value={config.story.walletTo} min={0} max={1000000} step={1} onChange={(v) => patch((d) => { d.story.walletTo = v; })} />
            </div>
            <TextField label="Reward redeemed" value={config.story.redeemReward} onChange={(v) => patch((d) => { d.story.redeemReward = v; })} />
            <NumberField label="Reward price (tokens)" value={config.story.redeemPrice} min={0} max={1000000} step={10} onChange={(v) => patch((d) => { d.story.redeemPrice = v; })} />
          </Section>

          <Section title="About this video">
            <TextField label="Title" value={config.title} onChange={(v) => patch((d) => { d.title = v; })} />
            <TextField label="Purpose" value={config.purpose} onChange={(v) => patch((d) => { d.purpose = v; })} />
            <div className="hs-muted">File: configs/{config.id}.json</div>
          </Section>
        </aside>
      </main>
      {toast && <div className={`hs-toast ${toast.kind}`} data-testid="toast">{toast.text}</div>}
    </div>
  );
};
