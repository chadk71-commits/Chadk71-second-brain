import React from 'react';
import { AbsoluteFill } from 'remotion';
import { APP } from '../components/brand';
import { BrandBg, Chip, Coin, CountUp, Headline, ParticleBurst, Stamp } from '../components/fx';
import { Cursor, Highlight, ScreenCamera } from '../components/screen';
import { fmtInt, useT } from '../lib/anim';
import { firstScreen, rectOf } from '../lib/captures';
import { useVideo, type SceneProps } from '../lib/context';
import { useLayout } from '../lib/layout';
import { stage } from '../lib/stage';
import type { SfxCue } from './types';

/**
 * Scene 5 — Reward Real Results. The real Reward Vault: the token balance climbs from the sale
 * we just watched, the camera browses the reward departments, and a reward is requested.
 */
const CATEGORIES = ['GIFT CARDS', 'CASH BONUSES', 'TIME OFF', 'TEAM EXPERIENCES', 'ARCADE COSMETICS'];

export const Rewards: React.FC<SceneProps> = ({ scene }) => {
  const { t, dur, width, height } = useT();
  const L = useLayout();
  const S = stage(L);
  const v = useVideo();
  const k = dur / 8;
  const u = L.u;
  const scr = firstScreen('arena-vault');
  const r1 = rectOf(scr, 'reward1');
  const ask = { x: r1.x + r1.w - 150, y: r1.y, w: 130, h: r1.h };
  const box = S.screenBoxLow;
  const story = v.story;

  return (
    <AbsoluteFill>
      <BrandBg tone="powder" />
      <ScreenCamera
        screen={scr}
        box={box}
        keys={[
          { t: 0, focus: 'full' },
          { t: 1.5 * k, focus: 'tileSpendable', pad: 110 },
          { t: 3.4 * k, focus: { x: r1.x - 30, y: r1.y - 120, w: 800, h: 380 } },
          { t: 5.3 * k, focus: { x: ask.x - 700, y: ask.y - 130, w: 860, h: ask.h + 260 } },
        ]}
      >
        <Highlight screen={scr} rect="wallet" from={1.2 * k} to={2.6 * k} />
        <Highlight screen={scr} rect="reward1" from={5.0 * k} />
        <Cursor
          path={[
            { t: 4.3 * k, x: ask.x - 500, y: ask.y + 320 },
            { t: 5.25 * k, x: ask.x + ask.w / 2, y: ask.y + ask.h / 2 },
          ]}
          clickAt={[5.3 * k]}
        />
      </ScreenCamera>

      {/* balance climbing */}
      <div style={{ position: 'absolute', left: 0, width, top: L.pick(box.y + box.h - 150 * u, box.y + box.h - 130 * u, box.y + box.h - 120 * u), display: 'flex', justifyContent: 'center' }}>
        <Chip at={1.3 * k} out={3.2 * k} bg={APP.gold} size={L.pick(52, 48, 42)} rotate={-2}>
          <Coin size={L.pick(64, 60, 52) * u} />
          <CountUp from={story.walletFrom} to={story.walletTo} start={1.5 * k} end={2.5 * k} format={fmtInt} /> HIGHSCORE TOKENS
        </Chip>
      </div>
      <ParticleBurst at={1.5 * k} x={0.5} y={L.pick(0.78, 0.72, 0.8)} kind="coins" count={16} power={0.6} life={1.3} seed="rv" />

      {/* reward departments */}
      <div style={{ position: 'absolute', left: L.pick(box.x - 60 * u, 30 * u, 30 * u), right: L.pick(box.x - 60 * u, 30 * u, 30 * u), top: L.pick(box.y + box.h - 34 * u, box.y + box.h + 30 * u, box.y + box.h + 20 * u), display: 'flex', flexWrap: 'wrap', gap: L.pick(22, 18, 14) * u, justifyContent: 'center' }}>
        {CATEGORIES.map((cat, i) => (
          <Chip key={cat} at={3.0 * k + i * 0.22 * k} out={dur - 0.2} bg={i % 2 ? '#fff' : APP.light} size={L.pick(30, 30, 24)} rotate={i % 2 ? 2 : -2}>
            {cat}
          </Chip>
        ))}
      </div>

      {/* redemption */}
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', top: L.pick(-40 * u, 60 * u, 40 * u) }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26 * u }}>
          <Stamp at={5.55 * k} text={`REQUESTED · ${story.redeemReward.toUpperCase()}`} color={APP.jersey} size={L.pick(60, 48, 42)} />
          <Stamp at={6.5 * k} text="APPROVED ✓" color={APP.good} size={L.pick(84, 70, 62)} />
        </div>
      </AbsoluteFill>
      <ParticleBurst at={6.5 * k} x={0.5} y={0.55} count={70} power={0.9} life={1.5} seed="rv2" />

      <div style={{ position: 'absolute', left: 0, top: L.pick(36 * u, S.headline.y - 150 * u, S.headline.y - 100 * u), width, display: 'flex', justifyContent: 'center', height: height * 0 }}>
        <Headline lines={[scene.text.join('  ')].filter(() => L.isLandscape).concat(L.isLandscape ? [] : scene.text)} at={L.isLandscape ? [0.35 * k] : [0.35 * k, 1.0 * k]} plate accentLines={L.isLandscape ? [] : [1]} size={L.pick(72, 76, 66)} />
      </div>
    </AbsoluteFill>
  );
};

export const rewardsSfx = (dur: number): SfxCue[] => {
  const k = dur / 8;
  return [
    { at: 0.0, id: 'whoosh-long', volume: 0.6 },
    { at: 0.35 * k, id: 'stamp', volume: 0.7 },
    { at: 1.5 * k, id: 'coins-burst', volume: 0.8 },
    { at: 3.0 * k, id: 'pop', volume: 0.5 },
    { at: 3.22 * k, id: 'pop', volume: 0.5 },
    { at: 3.44 * k, id: 'pop', volume: 0.5 },
    { at: 3.66 * k, id: 'pop', volume: 0.5 },
    { at: 3.88 * k, id: 'pop', volume: 0.5 },
    { at: 5.3 * k, id: 'tick', volume: 0.7 },
    { at: 5.55 * k, id: 'stamp', volume: 0.8 },
    { at: 6.5 * k, id: 'stamp', volume: 0.9 },
    { at: 6.52 * k, id: 'level-up', volume: 0.75 },
  ];
};
