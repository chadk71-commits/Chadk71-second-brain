import React from 'react';
import { AbsoluteFill, interpolate } from 'remotion';
import { APP, FONT } from '../components/brand';
import { BrandBg, Chip, Headline } from '../components/fx';
import { Highlight, ScreenCamera, type CamKey } from '../components/screen';
import { easeIn, easeOut, ramp, useT } from '../lib/anim';
import { screen as getScreen } from '../lib/captures';
import type { SceneProps } from '../lib/context';
import { useLayout } from '../lib/layout';
import { stage } from '../lib/stage';
import type { SfxCue } from './types';

/**
 * Scene 3 — Measure What Matters. A fast tour of the real measurement screens. Each shot slides
 * in, the camera pushes to the figure that matters, a label names it, and the next shot takes over.
 */
type Shot = { screen: string; label: string; focus?: string; highlight?: string; hint?: string; zoom?: number };

const SHOTS: Shot[] = [
  { screen: 'command-center', label: 'SALES PRODUCTION', focus: 'kpiPremium', highlight: 'kpiPremium', zoom: 0.42 },
  { screen: 'dashboard-leaderboard', label: 'LEADERBOARDS', focus: 'chart', highlight: 'chart' },
  { screen: 'goals', label: 'INDIVIDUAL & TEAM GOALS', focus: 'minimum', highlight: 'minimum' },
  { screen: 'accountability', label: 'DAILY ACCOUNTABILITY', focus: 'table', highlight: 'table' },
  { screen: 'quoted-leads', label: 'CLOSE RATES & LEAD INTELLIGENCE', focus: 'closeRates', highlight: 'closeRates' },
  { screen: 'cs-leaderboard', label: 'CUSTOMER SERVICE PERFORMANCE', focus: 'table', highlight: 'table' },
];

/** Shots that exist in the capture set; each shot gets about 2 s so the viewer can read it. */
export const measureShots = (dur = 99) => SHOTS.filter((s) => !!getScreen(s.screen)).slice(0, Math.min(4, Math.max(1, Math.floor((dur - 0.4) / 2.0))));

export const Measure: React.FC<SceneProps> = ({ scene }) => {
  const { t, dur, width } = useT();
  const L = useLayout();
  const S = stage(L);
  const shots = measureShots(dur);
  const lead = 0.25; // seconds before the first shot
  const tail = 0.15;
  const each = (dur - lead - tail) / Math.max(1, shots.length);
  const box = S.screenBoxLow;

  return (
    <AbsoluteFill>
      <BrandBg tone="jersey" />
      {shots.map((shot, i) => {
        const start = lead + i * each;
        const end = start + each;
        if (t < start - 0.05 || t > end + 0.35) return null;
        const inP = ramp(t, start, start + 0.5, easeOut);
        const outP = i === shots.length - 1 ? 0 : ramp(t, end, end + 0.32, easeIn);
        const rects = getScreen(shot.screen)?.rects ?? {};
        const hasFocus = !!shot.focus && !!rects[shot.focus];
        const keys: CamKey[] = [
          { t: start, focus: 'full', zoom: 1.12 },
          { t: start + each * 0.72, focus: hasFocus ? shot.focus : 'full', pad: 10, zoom: hasFocus ? (shot.zoom ?? 1.45) : 1.5 },
        ];
        return (
          <AbsoluteFill key={shot.screen} style={{ transform: `translateX(${(1 - inP) * width * 0.9 - outP * width * 0.95}px) rotate(${(1 - inP) * 4 - outP * 4}deg)`, opacity: inP > 0 ? 1 : 0, zIndex: i }}>
            <ScreenCamera screen={shot.screen} box={box} keys={keys}>
              {hasFocus && shot.highlight && <Highlight screen={shot.screen} rect={shot.highlight} from={start + each * 0.55} />}
            </ScreenCamera>
            <div style={{ position: 'absolute', left: box.x + 26 * L.u, top: box.y + box.h - 30 * L.u, zIndex: 5 }}>
              <Chip at={start + 0.22} bg={APP.gold} size={L.pick(34, 36, 32)} rotate={-2}>
                {shot.label}
              </Chip>
            </div>
          </AbsoluteFill>
        );
      })}

      {/* persistent headline */}
      <div style={{ position: 'absolute', left: 0, top: L.pick(52 * L.u, S.headline.y - 110 * L.u, S.headline.y - 70 * L.u), width, display: 'flex', justifyContent: 'center', zIndex: 20 }}>
        <Headline lines={scene.text} at={[0.2]} plate size={L.pick(84, 82, 76)} />
      </div>

      {/* shot progress pips */}
      <div style={{ position: 'absolute', left: 0, width, top: L.pick(box.y + box.h + 62 * L.u, box.y + box.h + 120 * L.u, box.y + box.h + 86 * L.u), display: 'flex', gap: 12 * L.u, justifyContent: 'center', zIndex: 20 }}>
        {shots.map((s, i) => {
          const p = interpolate(t, [lead + i * each, lead + (i + 1) * each], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
          return (
            <div key={s.screen} style={{ width: 90 * L.u, height: 14 * L.u, background: 'rgba(255,255,255,0.35)', border: `${3 * L.u}px solid ${APP.outline}`, borderRadius: 8 * L.u, overflow: 'hidden' }}>
              <div style={{ width: `${p * 100}%`, height: '100%', background: APP.gold }} />
            </div>
          );
        })}
      </div>
      <div style={{ fontFamily: FONT }} />
    </AbsoluteFill>
  );
};

export const measureSfx = (dur: number): SfxCue[] => {
  const shots = measureShots(dur);
  const each = (dur - 0.4) / Math.max(1, shots.length);
  const cues: SfxCue[] = [{ at: 0.2, id: 'stamp', volume: 0.7 }];
  shots.forEach((_, i) => {
    cues.push({ at: 0.25 + i * each, id: 'whoosh-short', volume: 0.55 });
    cues.push({ at: 0.25 + i * each + 0.24, id: 'pop', volume: 0.5 });
    cues.push({ at: 0.25 + i * each + Math.min(0.75, each * 0.5), id: 'tick', volume: 0.55 });
  });
  cues.push({ at: dur - 2.0, id: 'riser-2s', volume: 0.6 });
  return cues;
};
