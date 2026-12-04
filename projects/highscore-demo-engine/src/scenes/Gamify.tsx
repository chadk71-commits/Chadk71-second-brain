import React from 'react';
import { AbsoluteFill, interpolate } from 'remotion';
import { APP, FONT, Trophy } from '../components/brand';
import { Chip, CinematicBg, Coin, CountUp, Dust, Flash, Headline, LightBeams, ParticleBurst, Shockwave, SlashWipe, Stamp } from '../components/fx';
import { Clip, Cursor, Highlight, ScreenCamera } from '../components/screen';
import { easeInOut, easeOut, fmtInt, fmtMoney, pop, ramp, rndRange, shake, useT } from '../lib/anim';
import { firstScreen, game, rectOf, sequence } from '../lib/captures';
import { useColors, useVideo, type SceneProps } from '../lib/context';
import { useLayout } from '../lib/layout';
import { stage } from '../lib/stage';
import type { SfxCue } from './types';

/**
 * Scene 4 — Gamify the Grind. One sale, followed through the whole connected chain:
 * recorded → production updates → tokens earned → leaderboard moves → monthly competition
 * advances → real Arena game footage → the real celebration → teammates react on HighScore Live.
 */
const beats = (dur: number) => {
  const k = dur / 12;
  return { k, sale: 0, prod: 1.5 * k, rank: 3.0 * k, games: 4.4 * k, cele: 7.0 * k, live: 9.6 * k, end: dur };
};

const Section: React.FC<{ from: number; to: number; children: React.ReactNode }> = ({ from, to, children }) => {
  const { t } = useT();
  if (t < from - 0.3 || t >= to + 0.3) return null;
  const visible = t >= from && t < to;
  return <AbsoluteFill style={{ opacity: visible ? 1 : 0 }}>{children}</AbsoluteFill>;
};

const Panel: React.FC<{ children: React.ReactNode; style?: React.CSSProperties; u: number; bg?: string }> = ({ children, style, u, bg = '#fff' }) => (
  <div style={{ background: bg, border: `${6 * u}px solid ${APP.outline}`, borderRadius: 22 * u, boxShadow: `${12 * u}px ${12 * u}px 0 ${APP.outline}`, fontFamily: FONT, color: APP.navy, ...style }}>{children}</div>
);

export const Gamify: React.FC<SceneProps> = ({ scene }) => {
  const { frame, fps, t, dur, width, height } = useT();
  const L = useLayout();
  const S = stage(L);
  const c = useColors();
  const v = useVideo();
  const b = beats(dur);
  const k = b.k;
  const u = L.u;
  const story = v.story;
  const full = { x: 0, y: 0, w: width, h: height };

  const saleScreen = firstScreen('sale-form');
  const prodScreen = firstScreen('command-center');
  const arenaScreen = firstScreen('arena-overview');
  const liveScreen = firstScreen('arena-live');
  const saveRect = rectOf(saleScreen, 'save');
  const clips = v.featured.arenaGames.filter((id) => !!sequence(id)).slice(0, Math.min(2, Math.max(1, Math.floor((b.cele - b.games) / 1.2))));
  const cutLen = (b.cele - b.games) / Math.max(1, clips.length);
  const celeId = sequence(v.featured.celebration) ? v.featured.celebration : sequence('sale-celebration') ? 'sale-celebration' : '';
  const sh = shake(t, b.cele, 26, 0.6);
  const box = S.screenBox;

  // --- rank card
  const swap = ramp(t, b.rank + 0.45 * k, b.rank + 0.95 * k, easeInOut);
  const rowH = 96 * u;
  // Three rows around the move: the row above (when there is one), the teammate being passed, and the hero.
  const hasAbove = story.rankTo > 1;
  const rankBase = hasAbove ? story.rankTo - 2 : 0;
  const heroFrom = story.premiumBefore;
  const rows = [
    { name: story.aboveName, hero: false, from: hasAbove ? 0 : 2, to: hasAbove ? 0 : 2, prem: hasAbove ? story.abovePremium : Math.min(story.abovePremium, story.rivalPremium - 1800) },
    { name: story.rivalName, hero: false, from: hasAbove ? 1 : 0, to: hasAbove ? 2 : 1, prem: story.rivalPremium },
    { name: story.employee, hero: true, from: hasAbove ? 2 : 1, to: hasAbove ? 1 : 0 },
  ];


  return (
    <AbsoluteFill style={{ background: c.deep }}>
      <CinematicBg intensity={1.1} gold={0.8} />
      <Dust count={30} seed="g" />

      {/* A — the sale is recorded */}
      <Section from={b.sale} to={b.prod}>
        <ScreenCamera
          screen={saleScreen}
          box={box}
          keys={[
            { t: 0, focus: 'form', pad: 40 },
            { t: 1.2 * k, focus: 'save', pad: 170 },
          ]}
        >
          <Cursor
            path={[
              { t: 0.1 * k, x: saveRect.x - 420, y: saveRect.y - 260 },
              { t: 0.85 * k, x: saveRect.x + saveRect.w / 2, y: saveRect.y + saveRect.h / 2 },
            ]}
            clickAt={[0.9 * k]}
          />
        </ScreenCamera>
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
          <Stamp at={1.0 * k} text="SALE RECORDED" size={L.pick(96, 80, 74)} />
        </AbsoluteFill>
      </Section>

      {/* B — production updates, tokens earned */}
      <Section from={b.prod} to={b.rank}>
        <ScreenCamera screen={prodScreen} box={box} keys={[{ t: b.prod, focus: 'tiles', pad: 90 }, { t: b.prod + 1.2 * k, focus: 'kpiPremium', pad: 70 }]}>
          <Highlight screen={prodScreen} rect="kpiPremium" from={b.prod + 0.2 * k} />
        </ScreenCamera>
        <div style={{ position: 'absolute', left: 0, width, top: L.pick(height * 0.6, height * 0.66, height * 0.62), display: 'flex', justifyContent: 'center', gap: 36 * u, flexWrap: 'wrap' }}>
          <Chip at={b.prod + 0.25 * k} bg="#d9f7e8" size={L.pick(46, 44, 40)} rotate={-2}>
            PRODUCTION&nbsp;
            <span style={{ color: APP.good }}>
              +<CountUp from={0} to={story.salePremium} start={b.prod + 0.25 * k} end={b.prod + 1.0 * k} format={fmtMoney} />
            </span>
          </Chip>
          <Chip at={b.prod + 0.7 * k} bg={APP.gold} size={L.pick(46, 44, 40)} rotate={2}>
            <Coin size={L.pick(58, 54, 50) * u} />
            +<CountUp from={0} to={story.saleTokens} start={b.prod + 0.7 * k} end={b.prod + 1.3 * k} format={fmtInt} /> HIGHSCORE TOKENS
          </Chip>
        </div>
        <ParticleBurst at={b.prod + 0.7 * k} x={0.5} y={0.62} kind="coins" count={22} power={0.8} life={1.4} seed="tok" />
      </Section>

      {/* C — leaderboard moves, monthly competition advances */}
      <Section from={b.rank} to={b.games}>
        <ScreenCamera screen={arenaScreen} box={L.pick({ x: 90 * u, y: 110 * u, w: 1040 * u, h: 860 * u }, { ...box, h: box.h * 0.56 }, { ...box, h: box.h * 0.5 })} keys={[{ t: b.rank, focus: 'boss', pad: 20, zoom: 1.3 }]} drift={0.02}>
          <Highlight screen={arenaScreen} rect="boss" from={b.rank + 0.75 * k} label="MONTHLY COMPETITION ADVANCES" labelSide="bottom" />
        </ScreenCamera>
        <div style={{ position: 'absolute', left: L.pick(1190 * u, 70 * u, 70 * u), top: L.pick(190 * u, box.y + box.h * 0.6, box.y + box.h * 0.56), width: L.pick(640 * u, width - 140 * u, width - 140 * u), transform: `scale(${pop(frame, fps, b.rank + 0.05, 13, 180)})`, transformOrigin: '50% 0' }}>
          <Panel u={u} style={{ padding: 26 * u }}>
            <div style={{ fontSize: 30 * u, fontWeight: 900, letterSpacing: '0.06em', background: APP.navy, color: '#fff', display: 'inline-block', padding: `${8 * u}px ${18 * u}px`, borderRadius: 8 * u, marginBottom: 18 * u }}>LEADERBOARD · THIS MONTH</div>
            <div style={{ position: 'relative', height: rowH * rows.length }}>
              {rows.map((r) => {
                const slot = r.from + (r.to - r.from) * swap;
                const prem = r.hero ? heroFrom + story.salePremium * ramp(t, b.rank + 0.2 * k, b.rank + 0.9 * k, easeOut) : (r as { prem: number }).prem;
                return (
                  <div key={r.name} style={{ position: 'absolute', left: 0, right: 0, top: slot * rowH, height: rowH - 14 * u, display: 'flex', alignItems: 'center', gap: 18 * u, padding: `0 ${20 * u}px`, background: r.hero ? APP.gold : '#fff', border: `${5 * u}px solid ${APP.outline}`, borderRadius: 14 * u, boxShadow: r.hero ? `${8 * u}px ${8 * u}px 0 ${APP.outline}` : `${4 * u}px ${4 * u}px 0 ${APP.outline}`, zIndex: r.hero ? 2 : 1, transform: r.hero ? `scale(${1 + 0.06 * Math.sin(swap * Math.PI)})` : undefined, fontSize: 34 * u, fontWeight: 800 }}>
                    <span style={{ width: 54 * u, fontWeight: 900 }}>#{Math.round(slot) + 1 + rankBase}</span>
                    <span style={{ flex: 1, whiteSpace: 'nowrap' }}>{r.name}</span>
                    <span>{fmtMoney(prem)}</span>
                  </div>
                );
              })}
            </div>
          </Panel>
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 26 * u }}>
            <Chip at={b.rank + 1.0 * k} bg={c.gold} size={L.pick(38, 38, 34)}>
              ▲ UP TO #{story.rankTo}
            </Chip>
          </div>
        </div>
      </Section>

      {/* D — rapid cuts: real monthly Arena games */}
      <Section from={b.games} to={b.cele}>
        {clips.map((id, i) => {
          const from = b.games + i * cutLen;
          if (t < from || t >= from + cutLen) return null;
          const g = game(id);
          const zoom = 1.04 + 0.08 * ramp(t, from, from + cutLen, (n) => n);
          return (
            <AbsoluteFill key={id}>
              <AbsoluteFill style={{ transform: `scale(${zoom}) rotate(${i % 2 ? 0.6 : -0.6}deg)` }}>
                <Clip id={id} box={full} startSec={0.6} />
              </AbsoluteFill>
              <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(6,13,24,0.55), transparent 28%, transparent 62%, rgba(6,13,24,0.85))' }} />
              <div style={{ position: 'absolute', left: L.pick(90 * u, 60 * u, 60 * u), bottom: L.pick(96 * u, L.safe.bottom + 140 * u, 130 * u), display: 'flex', flexDirection: 'column', gap: 14 * u, alignItems: 'flex-start' }}>
                <Chip at={from} bg={c.gold} size={L.pick(26, 30, 26)} rotate={-2}>
                  MONTHLY GAME{g?.month ? ` · ${String(g.month).toUpperCase()}` : ''}
                </Chip>
                <Chip at={from + 0.04} bg="#fff" size={L.pick(52, 48, 44)} rotate={-2}>
                  {(g?.title ?? id.replace(/^game-/, '')).toUpperCase()}
                </Chip>
              </div>
              <Flash at={from} dur={0.18} strength={0.7} />
            </AbsoluteFill>
          );
        })}
      </Section>

      {/* E — the celebration launches */}
      <Section from={b.cele} to={b.live}>
        <AbsoluteFill style={{ transform: `translate(${sh.x}px, ${sh.y}px) scale(${1.02 + 0.05 * ramp(t, b.cele, b.live, (n) => n)})` }}>
          {celeId ? (
            <Clip id={celeId} box={full} startSec={0} />
          ) : (
            <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
              <LightBeams strength={1.4} />
              <div style={{ transform: `scale(${pop(frame, fps, b.cele, 8, 140)})` }}>
                <Trophy size={520 * u} />
              </div>
            </AbsoluteFill>
          )}
        </AbsoluteFill>
        <LightBeams strength={0.5} count={5} />
        <Shockwave at={b.cele} x={0.5} y={0.5} />
        <ParticleBurst at={b.cele + 0.02} x={0.5} y={0.55} count={110} power={1.25} life={2.4} seed="c1" />
        <ParticleBurst at={b.cele + 0.5 * k} x={0.18} y={0.7} count={60} power={1.0} life={2.0} seed="c2" />
        <ParticleBurst at={b.cele + 0.8 * k} x={0.82} y={0.7} count={60} power={1.0} life={2.0} seed="c3" />
        <div style={{ position: 'absolute', left: 0, width, bottom: L.pick(90 * u, L.safe.bottom + 110 * u, 120 * u), display: 'flex', justifyContent: 'center' }}>
          <Chip at={b.cele + 0.5 * k} bg="#fff" size={L.pick(40, 38, 34)} rotate={-1.5}>
            <Trophy size={L.pick(46, 44, 40) * u} /> {story.employee.toUpperCase()} · EVERY WIN CELEBRATED
          </Chip>
        </div>
        <Flash at={b.cele} dur={0.5} strength={1} color={c.gold} />
      </Section>

      {/* F — teammates react on HighScore Live */}
      <Section from={b.live} to={b.end}>
        <ScreenCamera screen={liveScreen} box={L.pick({ x: 90 * u, y: 110 * u, w: 1020 * u, h: 860 * u }, box, box)} keys={[{ t: b.live, focus: { x: 236, y: 290, w: 860, h: 620 } }, { t: b.live + 1.7 * k, focus: { x: 236, y: 300, w: 600, h: 330 } }]}>
          <Highlight screen={liveScreen} rect="item1" from={b.live + 0.3 * k} label="HIGHSCORE LIVE" />
        </ScreenCamera>
        {['👏', '🔥', '🎉', '💪', '🏆', '👏', '🔥', '🎉', '🏆', '💪', '🎉', '👏'].map((e, i) => {
          const at = b.live + 0.3 * k + i * 0.14 * k;
          const p = ramp(t, at, at + 1.5 * k, easeOut);
          if (t < at || p >= 1) return null;
          const x = L.pick(120 * u + rndRange(`ex${i}`, 0, 960) * u, 80 * u + rndRange(`ex${i}`, 0, 900) * u);
          const y0 = L.pick(height * 0.86, box.y + box.h * 0.9, box.y + box.h * 0.9);
          return (
            <div key={i} style={{ position: 'absolute', left: x, top: y0 - p * height * 0.55, fontSize: rndRange(`es${i}`, 60, 110) * u, opacity: 1 - p * p, transform: `rotate(${Math.sin(t * 4 + i) * 14}deg) scale(${interpolate(p, [0, 0.15, 1], [0.3, 1.15, 1])})` }}>
              {e}
            </div>
          );
        })}
      </Section>

      {/* headline lines ride the three big hits, then stack for the payoff */}
      <div style={{ position: 'absolute', left: L.pick(S.plate.x, 0, 0), width: L.isLandscape ? undefined : width, top: L.pick(S.plate.y + 40 * u, S.headline.y - 100 * u, S.headline.y - 62 * u), display: 'flex', justifyContent: L.isLandscape ? 'flex-start' : 'center' }}>
        <Headline lines={scene.text.slice(0, 1)} at={[0.3 * k]} out={b.rank - 0.05} plate align={L.isLandscape ? 'left' : 'center'} size={L.pick(84, 84, 76)} />
      </div>
      <div style={{ position: 'absolute', left: 0, width, top: L.pick(70 * u, S.headline.y - 100 * u, S.headline.y - 62 * u), display: 'flex', justifyContent: 'center' }}>
        <Headline lines={scene.text.slice(1, 2)} at={[b.games + 0.05]} out={b.cele - 0.05} plate accentLines={[0]} size={L.pick(92, 78, 70)} />
      </div>
      <div style={{ position: 'absolute', left: 0, width, top: L.pick(70 * u, S.headline.y - 100 * u, S.headline.y - 62 * u), display: 'flex', justifyContent: 'center' }}>
        <Headline lines={scene.text.slice(2, 3)} at={[b.cele + 0.22 * k]} out={b.live - 0.05} plate accentLines={[0]} size={L.pick(100, 84, 74)} />
      </div>
      {t >= b.live && (
        <div style={{ position: 'absolute', left: L.pick(1180 * u, 0, 0), width: L.pick(660 * u, width, width), top: L.pick(300 * u, S.headline.y - 190 * u, S.headline.y - 130 * u), display: 'flex', justifyContent: 'center' }}>
          <Headline lines={scene.text} at={[b.live + 0.25 * k, b.live + 0.5 * k, b.live + 0.75 * k]} plate accentLines={[2]} size={L.pick(62, 62, 52)} align={L.isLandscape ? 'left' : 'center'} />
        </div>
      )}

      <SlashWipe at={b.prod} dur={0.34} />
      <SlashWipe at={b.rank} dur={0.34} reverse />
      <SlashWipe at={b.live} dur={0.4} />
    </AbsoluteFill>
  );
};

export const gamifySfx = (dur: number, clipCount = 5): SfxCue[] => {
  const b = beats(dur);
  const k = b.k;
  const cues: SfxCue[] = [
    { at: 0.0, id: 'sub-drop', volume: 0.8 },
    { at: 0.9 * k, id: 'pop', volume: 0.7 },
    { at: 1.0 * k, id: 'stamp', volume: 0.9 },
    { at: b.prod - 0.1, id: 'whoosh-short', volume: 0.6 },
    { at: b.prod + 0.25 * k, id: 'tick', volume: 0.6 },
    { at: b.prod + 0.7 * k, id: 'coins-burst', volume: 0.85 },
    { at: b.rank - 0.1, id: 'whoosh-short', volume: 0.6 },
    { at: b.rank + 0.45 * k, id: 'whoosh-long', volume: 0.5 },
    { at: b.rank + 0.95 * k, id: 'level-up', volume: 0.8 },
    { at: b.cele - 1.0, id: 'swell-reverse', volume: 0.7 },
    { at: b.cele, id: 'impact-deep', volume: 1 },
    { at: b.cele + 0.02, id: 'fanfare-win', volume: 0.85 },
    { at: b.cele + 0.1, id: 'crowd-cheer', volume: 0.7 },
    { at: b.cele + 0.5 * k, id: 'sparkle', volume: 0.6 },
    { at: b.live - 0.1, id: 'whoosh-short', volume: 0.6 },
    { at: b.live + 0.3 * k, id: 'pop', volume: 0.55 },
    { at: b.live + 0.6 * k, id: 'pop', volume: 0.5 },
    { at: b.live + 0.9 * k, id: 'pop', volume: 0.5 },
    { at: b.live + 1.2 * k, id: 'sparkle', volume: 0.5 },
  ];
  clipCount = Math.min(2, clipCount, Math.max(1, Math.floor((b.cele - b.games) / 1.2)));
  const cutLen = (b.cele - b.games) / Math.max(1, clipCount);
  for (let i = 0; i < clipCount; i += 1) cues.push({ at: b.games + i * cutLen, id: i % 2 ? 'impact-bright' : 'whoosh-short', volume: 0.6 });
  return cues;
};
