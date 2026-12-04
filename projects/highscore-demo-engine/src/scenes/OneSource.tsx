import React from 'react';
import { AbsoluteFill, interpolate } from 'remotion';
import { HighScoreLogo } from '../components/brand';
import { BrandBg, Flash, Headline, ParticleBurst, Shockwave } from '../components/fx';
import { Highlight, ScreenCamera } from '../components/screen';
import { easeInOut, overshoot, pop, ramp, shake, useT } from '../lib/anim';
import { firstScreen } from '../lib/captures';
import { useVideo, type SceneProps } from '../lib/context';
import { useLayout } from '../lib/layout';
import { stage } from '../lib/stage';
import type { SfxCue } from './types';

/**
 * Scene 2 — One Source of Truth. The real logo assembles piece by piece on the app's own light
 * blue, then gives way to the actual Command Center with camera moves and highlights.
 */
export const OneSource: React.FC<SceneProps> = ({ scene }) => {
  const { frame, fps, t, dur, width, height } = useT();
  const L = useLayout();
  const S = stage(L);
  const v = useVideo();
  const k = dur / 8;
  const scr = firstScreen('command-center');

  // --- logo assembly (0 → 2.7k), then it lifts away as the product rises
  const badgeP = pop(frame, fps, 0.12 * k, 9, 160);
  const plateP = ramp(t, 0.42 * k, 0.9 * k, overshoot);
  const tagP = ramp(t, 0.8 * k, 1.25 * k, overshoot);
  const leave = ramp(t, 2.55 * k, 3.25 * k, easeInOut);
  const logoSize = L.pick(46, 30, 30) * L.u;
  const sh = shake(t, 0.2 * k, 16, 0.4);

  // --- product
  const rise = ramp(t, 2.7 * k, 3.5 * k);
  const box = L.pick(S.screenBox, S.screenBox, S.screenBox);

  return (
    <AbsoluteFill>
      <BrandBg tone="powder" />
      {/* product screen */}
      <AbsoluteFill style={{ transform: `translateY(${(1 - rise) * height * 0.9}px) rotate(${(1 - rise) * 3}deg)`, opacity: rise > 0 ? 1 : 0 }}>
        <ScreenCamera
          screen={scr}
          box={box}
          drift={0.006}
          keys={[
            { t: 3.4 * k, focus: 'full' },
            { t: 4.7 * k, focus: 'sidebar', pad: 60, zoom: L.pick(0.62, 1, 1) },
            { t: 5.9 * k, focus: 'tiles', pad: 70 },
            { t: 7.2 * k, focus: 'chart', pad: 50 },
          ]}
        >
          <Highlight screen={scr} rect="sidebar" from={4.5 * k} to={5.6 * k} label="CENTRAL NAVIGATION" labelSide="bottom" />
          <Highlight screen={scr} rect="tiles" from={5.8 * k} to={7.0 * k} label="AGENCY PERFORMANCE" />
          <Highlight screen={scr} rect="chart" from={7.15 * k} label="BUSINESS REPORTING" />
        </ScreenCamera>
      </AbsoluteFill>

      {/* logo */}
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', transform: `translate(${sh.x}px, ${sh.y - leave * height * 0.75}px) scale(${interpolate(leave, [0, 1], [1, 0.55])})`, opacity: 1 - ramp(t, 3.0 * k, 3.25 * k) }}>
        <Shockwave at={0.2 * k} x={0.5} y={0.5} color="#ffffff" />
        <HighScoreLogo
          size={logoSize}
          name={v.brand.productName}
          tagline={v.brand.tagline}
          stacked={!L.isLandscape}
          badge={{ scale: badgeP, rotate: (1 - badgeP) * -180, y: (1 - Math.min(1, badgeP)) * -6 }}
          plate={{ opacity: Math.min(1, plateP * 1.5), x: (1 - plateP) * 6 }}
          tag={{ opacity: Math.min(1, tagP * 1.5), y: (1 - tagP) * 2.5 }}
        />
      </AbsoluteFill>
      <ParticleBurst at={0.2 * k} x={0.5} y={0.5} kind="sparks" count={36} power={0.9} life={1.3} seed="logo" />

      {/* headline plates */}
      <div style={{ position: 'absolute', left: L.pick(S.plate.x, 0, 0), top: L.pick(S.plate.y, S.headline.y - 150 * L.u, S.headline.y - 100 * L.u), width: L.isLandscape ? undefined : width, display: 'flex', justifyContent: L.isLandscape ? 'flex-start' : 'center' }}>
        <Headline lines={scene.text} at={[3.7 * k, 4.9 * k]} plate accentLines={[1]} align={L.isLandscape ? 'left' : 'center'} size={L.pick(76, 78, 70)} />
      </div>
      <Flash at={0} dur={0.5} strength={1} />
    </AbsoluteFill>
  );
};

export const oneSourceSfx = (dur: number): SfxCue[] => {
  const k = dur / 8;
  return [
    { at: 0.0, id: 'impact-bright', volume: 0.9 },
    { at: 0.15 * k, id: 'stamp', volume: 0.7 },
    { at: 0.45 * k, id: 'whoosh-short', volume: 0.6 },
    { at: 0.85 * k, id: 'pop', volume: 0.6 },
    { at: 1.1 * k, id: 'sparkle', volume: 0.5 },
    { at: 2.6 * k, id: 'whoosh-long', volume: 0.65 },
    { at: 3.7 * k, id: 'stamp', volume: 0.6 },
    { at: 4.5 * k, id: 'tick', volume: 0.6 },
    { at: 4.9 * k, id: 'stamp', volume: 0.6 },
    { at: 5.8 * k, id: 'tick', volume: 0.6 },
    { at: 7.15 * k, id: 'tick', volume: 0.6 },
  ];
};
