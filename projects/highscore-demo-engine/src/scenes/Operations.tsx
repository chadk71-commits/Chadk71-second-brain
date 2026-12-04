import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile } from 'remotion';
import { APP, FONT } from '../components/brand';
import { Chip, CinematicBg, Dust, Headline } from '../components/fx';
import { ScreenCamera } from '../components/screen';
import { easeIn, easeInOut, easeOut, pop, ramp, useT } from '../lib/anim';
import { screen as getScreen } from '../lib/captures';
import { liveModules } from '../config/modules';
import { useColors, useVideo, type SceneProps } from '../lib/context';
import { useLayout } from '../lib/layout';
import { stage } from '../lib/stage';
import type { SfxCue } from './types';

/**
 * Scene 6 — Intelligent Operations. A wall of real module screens (only modules that are live in
 * HighScore today) assembles in perspective, then three of them come forward one after another.
 */
export const operationsModules = (ids: string[]) => liveModules(ids).filter((m) => !!getScreen(m.screen));

export const Operations: React.FC<SceneProps> = ({ scene }) => {
  const { frame, fps, t, dur, width, height } = useT();
  const L = useLayout();
  const S = stage(L);
  const c = useColors();
  const v = useVideo();
  const u = L.u;
  const k = dur / 10;
  const mods = operationsModules(v.featured.modules);
  const cols = L.pick(4, 2, 3);
  const wallEnd = 2.7 * k;
  const featured = mods.slice(0, 3);
  const each = (dur - wallEnd - 0.1) / Math.max(1, featured.length);
  const tileW = L.pick(520, 470, 320) * u;
  const tileH = tileW * (9 / 16);
  const gap = L.pick(46, 40, 30) * u;
  const rows = Math.ceil(mods.length / cols);
  const wallW = cols * tileW + (cols - 1) * gap;
  const wallH = rows * tileH + (rows - 1) * gap;
  const wallOut = ramp(t, wallEnd - 0.35, wallEnd + 0.2, easeIn);
  const pan = interpolate(t, [0, wallEnd], [40, -40]) * u;

  return (
    <AbsoluteFill style={{ background: c.deep }}>
      <CinematicBg intensity={0.9} gold={0.5} />
      <Dust count={26} seed="o" />

      {/* the wall */}
      {t < wallEnd + 0.3 && (
        <AbsoluteFill style={{ perspective: 2200 * u, opacity: 1 - wallOut }}>
          <div style={{ position: 'absolute', left: (width - wallW) / 2 + pan, top: L.pick((height - wallH) / 2 + 70 * u, 520 * u, 300 * u), width: wallW, height: wallH, transform: `rotateX(${L.pick(14, 8, 10)}deg) rotateY(${L.pick(-10, -5, -6)}deg) scale(${1 + 0.05 * (t / wallEnd) + wallOut * 0.5})`, transformStyle: 'preserve-3d' }}>
            {mods.map((m, i) => {
              const col = i % cols;
              const row = Math.floor(i / cols);
              const p = pop(frame, fps, 0.1 + i * 0.11 * k, 13, 150);
              const cap = getScreen(m.screen)!;
              return (
                <div key={m.id} style={{ position: 'absolute', left: col * (tileW + gap), top: row * (tileH + gap), width: tileW, height: tileH, transform: `translateZ(${(1 - p) * -600}px) scale(${0.6 + 0.4 * p})`, opacity: Math.min(1, p * 1.5) }}>
                  <div style={{ width: '100%', height: '100%', border: `${5 * u}px solid ${APP.outline}`, borderRadius: 14 * u, overflow: 'hidden', boxShadow: `${10 * u}px ${10 * u}px 0 ${APP.outline}, 0 0 ${50 * u}px ${c.electric}55`, background: APP.soft }}>
                    <Img src={staticFile(cap.file)} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 0%' }} />
                  </div>
                  <div style={{ position: 'absolute', left: -10 * u, bottom: -16 * u, fontFamily: FONT, fontWeight: 900, fontSize: L.pick(25, 26, 20) * u, color: APP.navy, background: i % 3 === 0 ? APP.gold : '#fff', border: `${4 * u}px solid ${APP.outline}`, borderRadius: 8 * u, padding: `${6 * u}px ${12 * u}px`, boxShadow: `${5 * u}px ${5 * u}px 0 ${APP.outline}`, whiteSpace: 'nowrap', transform: 'rotate(-2deg)' }}>{m.label.toUpperCase()}</div>
                </div>
              );
            })}
          </div>
        </AbsoluteFill>
      )}

      {/* featured modules come forward */}
      {featured.map((m, i) => {
        const start = wallEnd + i * each;
        const end = start + each;
        if (t < start - 0.05 || t > end + 0.35) return null;
        const inP = ramp(t, start, start + 0.45, easeOut);
        const outP = i === featured.length - 1 ? 0 : ramp(t, end, end + 0.3, easeIn);
        const box = S.screenBoxLow;
        return (
          <AbsoluteFill key={m.id} style={{ transform: `scale(${interpolate(inP, [0, 1], [0.55, 1]) + outP * 0.25}) translateY(${(1 - inP) * 120 * u}px)`, opacity: inP * (1 - outP), zIndex: 3 + i }}>
            <ScreenCamera screen={m.screen} box={box} keys={[{ t: start + 0.3, focus: 'full' }, { t: start + each * 0.85, focus: getScreen(m.screen)?.rects?.focus ? 'focus' : { x: 250, y: 170, w: 840, h: 430 }, pad: 0 }]} />
            <div style={{ position: 'absolute', left: box.x + 26 * u, top: box.y + box.h - 34 * u, display: 'flex', gap: 18 * u, alignItems: 'center', flexWrap: 'wrap' }}>
              <Chip at={start + 0.2} bg={APP.gold} size={L.pick(36, 36, 32)}>
                {m.label.toUpperCase()}
              </Chip>
              <Chip at={start + 0.4} bg="#fff" size={L.pick(26, 26, 22)} rotate={1.5}>
                {m.blurb}
              </Chip>
            </div>
          </AbsoluteFill>
        );
      })}

      {/* headline: centred over the wall, then docks to the top for the close-ups */}
      {(() => {
        const dock = ramp(t, wallEnd - 0.3, wallEnd + 0.3, easeInOut);
        const y0 = L.pick(height / 2 - 150 * u, S.headline.y - 150 * u, S.headline.y - 100 * u);
        const y1 = L.pick(34 * u, y0, y0);
        return (
          <div style={{ position: 'absolute', left: 0, width, top: y0 + (y1 - y0) * dock, display: 'flex', justifyContent: 'center', zIndex: 20, transform: `scale(${L.isLandscape ? 1 - dock * 0.42 : 1})`, transformOrigin: '50% 0%' }}>
            <Headline lines={scene.text} at={[0.6 * k, 1.4 * k]} plate accentLines={[1]} size={L.pick(110, 76, 68)} />
          </div>
        );
      })()}
    </AbsoluteFill>
  );
};

export const operationsSfx = (dur: number, moduleCount = 8): SfxCue[] => {
  const k = dur / 10;
  const wallEnd = 2.7 * k;
  const each = (dur - wallEnd - 0.1) / 3;
  const cues: SfxCue[] = [{ at: 0.0, id: 'whoosh-long', volume: 0.6 }];
  for (let i = 0; i < moduleCount; i += 1) cues.push({ at: 0.1 + i * 0.11 * k, id: 'tick', volume: 0.45 });
  cues.push({ at: 0.9 * k, id: 'stamp', volume: 0.75 }, { at: 2.0 * k, id: 'stamp', volume: 0.8 });
  for (let i = 0; i < 3; i += 1) cues.push({ at: wallEnd + i * each, id: 'whoosh-short', volume: 0.6 }, { at: wallEnd + i * each + 0.2, id: 'pop', volume: 0.5 });
  cues.push({ at: dur - 2.0, id: 'riser-2s', volume: 0.7 });
  return cues;
};
