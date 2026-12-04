import React from 'react';
import { AbsoluteFill, interpolate } from 'remotion';
import { clamp, easeIn, easeOut, pop, ramp, rnd, rndRange, useT, windowed } from '../lib/anim';
import { useColors } from '../lib/context';
import { useLayout } from '../lib/layout';
import { APP, FONT, Trophy } from './brand';

/* ---------------------------------------------------------------- backgrounds */

/** Dark cinematic stage: deep navy, drifting grid, blue + gold glows, vignette. */
export const CinematicBg: React.FC<{ intensity?: number; gold?: number; grid?: boolean }> = ({ intensity = 1, gold = 0.5, grid = true }) => {
  const { t, width, height } = useT();
  const c = useColors();
  const drift = (t * 18) % 80;
  return (
    <AbsoluteFill style={{ background: c.deep, overflow: 'hidden' }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(${width * 0.75}px ${height * 0.7}px at ${50 + Math.sin(t * 0.5) * 6}% ${38 + Math.cos(t * 0.4) * 4}%, ${c.electric}${hex(0.22 * intensity)}, transparent 70%), radial-gradient(${width * 0.6}px ${height * 0.5}px at ${82 - Math.sin(t * 0.35) * 5}% 88%, ${c.gold}${hex(0.16 * gold * intensity)}, transparent 70%), linear-gradient(180deg, ${c.navy}, ${c.deep})`,
        }}
      />
      {grid && (
        <AbsoluteFill
          style={{
            backgroundImage: `linear-gradient(${c.electric}14 1.5px, transparent 1.5px), linear-gradient(90deg, ${c.electric}14 1.5px, transparent 1.5px)`,
            backgroundSize: '80px 80px',
            backgroundPosition: `${drift}px ${drift}px`,
            transform: 'perspective(900px) rotateX(58deg) scale(2.2) translateY(18%)',
            transformOrigin: '50% 100%',
            maskImage: 'linear-gradient(180deg, transparent 20%, #000 75%)',
            WebkitMaskImage: 'linear-gradient(180deg, transparent 20%, #000 75%)',
            opacity: 0.9 * intensity,
          }}
        />
      )}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.55) 100%)' }} />
    </AbsoluteFill>
  );
};

/** Bright product stage in the app's own light blue, with a soft dot pattern. */
export const BrandBg: React.FC<{ tone?: 'powder' | 'jersey' }> = ({ tone = 'powder' }) => {
  const { t } = useT();
  const c = useColors();
  const base = tone === 'powder' ? `linear-gradient(160deg, #dff3ff 0%, ${c.powder} 45%, #7fcdf5 100%)` : `linear-gradient(160deg, ${APP.frame}, ${APP.jersey} 60%, ${APP.navy})`;
  return (
    <AbsoluteFill style={{ background: base, overflow: 'hidden' }}>
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(${tone === 'powder' ? 'rgba(9,42,88,0.13)' : 'rgba(255,255,255,0.14)'} 2.5px, transparent 3px)`,
          backgroundSize: '44px 44px',
          backgroundPosition: `${t * 10}px ${t * 6}px`,
        }}
      />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 30% 20%, rgba(255,255,255,0.55), transparent 55%)` }} />
    </AbsoluteFill>
  );
};

const hex = (a: number) =>
  Math.round(Math.max(0, Math.min(1, a)) * 255)
    .toString(16)
    .padStart(2, '0');

/** Sweeping blue + gold light beams for the finale and celebration moments. */
export const LightBeams: React.FC<{ strength?: number; count?: number }> = ({ strength = 1, count = 7 }) => {
  const { t, width, height } = useT();
  const c = useColors();
  return (
    <AbsoluteFill style={{ overflow: 'hidden', mixBlendMode: 'screen' }}>
      {Array.from({ length: count }).map((_, i) => {
        const col = i % 3 === 1 ? c.gold : c.electric;
        const angle = -38 + i * (76 / (count - 1)) + Math.sin(t * 0.7 + i * 1.7) * 7;
        const o = (0.1 + 0.12 * (0.5 + 0.5 * Math.sin(t * 1.3 + i * 2.1))) * strength;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: width / 2 - width * 0.06,
              top: -height * 0.25,
              width: width * 0.12,
              height: height * 1.7,
              background: `linear-gradient(180deg, ${col}, transparent 85%)`,
              opacity: o,
              transform: `rotate(${angle}deg)`,
              transformOrigin: '50% 0%',
              filter: `blur(${width * 0.012}px)`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- particles */

type Burst = {
  /** Seconds (scene time) when the burst fires. */
  at: number;
  /** Origin as a fraction of the frame. */
  x: number;
  y: number;
  count?: number;
  kind?: 'confetti' | 'coins' | 'sparks';
  power?: number;
  life?: number;
  seed?: string;
};

/** Deterministic particle burst: confetti rectangles, gold token coins or sparks, with gravity. */
export const ParticleBurst: React.FC<Burst> = ({ at, x, y, count = 60, kind = 'confetti', power = 1, life = 2.2, seed = 'b' }) => {
  const { t, width, height } = useT();
  const c = useColors();
  const dt = t - at;
  if (dt < 0 || dt > life) return null;
  const u = Math.min(width, height) / 1080;
  const palette = [c.gold, c.electric, c.powder, '#ffffff', APP.gold, APP.jersey];
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {Array.from({ length: count }).map((_, i) => {
        const k = `${seed}-${i}`;
        const ang = rndRange(`${k}a`, -Math.PI, 0) * 1 + rndRange(`${k}s`, -0.5, 0.5);
        const speed = rndRange(`${k}v`, 500, 1500) * power * u;
        const vx = Math.cos(ang) * speed;
        const vy = Math.sin(ang) * speed;
        const g = 1700 * u;
        const drag = Math.exp(-dt * 1.1);
        const px = x * width + (vx * (1 - drag)) / 1.1;
        const py = y * height + (vy * (1 - drag)) / 1.1 + 0.5 * g * dt * dt * 0.55;
        const size = rndRange(`${k}z`, 10, 26) * u * (kind === 'coins' ? 1.5 : 1);
        const rot = rndRange(`${k}r`, 0, 360) + dt * rndRange(`${k}w`, -500, 500);
        const o = 1 - ramp(dt, life * 0.6, life, easeIn);
        if (kind === 'coins') {
          return (
            <div key={i} style={{ position: 'absolute', left: px, top: py, opacity: o, transform: `translate(-50%,-50%) rotate(${rot * 0.2}deg) scaleX(${Math.cos(dt * 9 + i)})` }}>
              <Coin size={size * 1.6} />
            </div>
          );
        }
        const col = palette[Math.floor(rnd(`${k}c`) * palette.length)];
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: px,
              top: py,
              width: kind === 'sparks' ? size * 0.35 : size,
              height: kind === 'sparks' ? size * 0.35 : size * 0.45,
              borderRadius: kind === 'sparks' ? '50%' : 2,
              background: col,
              boxShadow: kind === 'sparks' ? `0 0 ${size}px ${col}` : undefined,
              opacity: o,
              transform: `translate(-50%,-50%) rotate(${rot}deg) scaleY(${kind === 'sparks' ? 1 : Math.cos(dt * 10 + i)})`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/** Slow ambient gold/blue dust for dark scenes. */
export const Dust: React.FC<{ count?: number; seed?: string }> = ({ count = 40, seed = 'd' }) => {
  const { t, width, height } = useT();
  const c = useColors();
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {Array.from({ length: count }).map((_, i) => {
        const k = `${seed}${i}`;
        const x = (rnd(`${k}x`) * width + t * rndRange(`${k}vx`, -18, 18) + width) % width;
        const y = (rnd(`${k}y`) * height - t * rndRange(`${k}vy`, 10, 50) + height * 10) % height;
        const s = rndRange(`${k}s`, 2, 7);
        const col = rnd(`${k}c`) > 0.55 ? c.gold : c.electric;
        return <div key={i} style={{ position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: '50%', background: col, opacity: 0.25 + 0.5 * Math.abs(Math.sin(t * 1.5 + i)), boxShadow: `0 0 ${s * 3}px ${col}` }} />;
      })}
    </AbsoluteFill>
  );
};

/** A HighScore Token: gold coin with the trophy. */
export const Coin: React.FC<{ size: number }> = ({ size }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: '50%',
      background: `radial-gradient(circle at 35% 30%, #fff3a8, ${APP.gold} 45%, #c98f00 100%)`,
      border: `${Math.max(2, size * 0.07)}px solid ${APP.outline}`,
      boxShadow: `${size * 0.07}px ${size * 0.07}px 0 ${APP.outline}`,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    <Trophy size={size * 0.58} />
  </div>
);

/* ---------------------------------------------------------------- typography */

/**
 * Kinetic headline: each line slams in (scale + skew + hard shadow), holds, then exits.
 * Neo-brutalist: heavy italic Inter, thick outline plate optional.
 */
export const Headline: React.FC<{
  lines: string[];
  /** Scene seconds each line lands. */
  at: number[];
  out?: number;
  size?: number;
  align?: 'left' | 'center' | 'right';
  color?: string;
  accent?: string;
  /** Index of lines drawn in the accent colour. */
  accentLines?: number[];
  plate?: boolean;
  style?: React.CSSProperties;
}> = ({ lines, at, out, size, align = 'center', color = '#fff', accent, accentLines = [], plate = false, style }) => {
  const { frame, fps, t } = useT();
  const L = useLayout();
  const c = useColors();
  const fs = (size ?? L.pick(104, 92, 84)) * L.u;
  const exit = out === undefined ? 0 : ramp(t, out - 0.3, out, easeIn);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: align === 'center' ? 'center' : align === 'left' ? 'flex-start' : 'flex-end', gap: fs * 0.16, fontFamily: FONT, ...style }}>
      {lines.map((line, i) => {
        const p = pop(frame, fps, at[i] ?? at[at.length - 1] ?? 0, 12, 190);
        const isAccent = accentLines.includes(i);
        const col = isAccent ? (accent ?? c.gold) : color;
        if (p <= 0.001) return <div key={i} style={{ height: fs * 1.06 }} />;
        return (
          <div
            key={i}
            style={{
              fontSize: fs,
              fontWeight: 900,
              fontStyle: 'italic',
              letterSpacing: '-0.025em',
              lineHeight: 1.06,
              color: plate ? APP.navy : col,
              background: plate ? (isAccent ? APP.gold : '#fff') : undefined,
              border: plate ? `${fs * 0.07}px solid ${APP.outline}` : undefined,
              boxShadow: plate ? `${fs * 0.11}px ${fs * 0.11}px 0 ${APP.outline}` : undefined,
              padding: plate ? `${fs * 0.1}px ${fs * 0.3}px` : 0,
              borderRadius: plate ? fs * 0.1 : 0,
              textShadow: plate ? undefined : `${fs * 0.045}px ${fs * 0.045}px 0 ${APP.outline}, 0 0 ${fs * 0.5}px ${col}55`,
              WebkitTextStroke: plate ? undefined : `${fs * 0.012}px ${APP.outline}`,
              whiteSpace: 'nowrap',
              opacity: Math.min(1, p * 1.6) * (1 - exit),
              transform: `translateY(${(1 - p) * fs * 0.5 + exit * -fs * 0.3}px) scale(${interpolate(p, [0, 1], [1.5, 1])}) skewX(-4deg) rotate(${plate ? -1.5 : 0}deg)`,
              transformOrigin: align === 'left' ? '0% 50%' : align === 'right' ? '100% 50%' : '50% 50%',
            }}
          >
            {line}
          </div>
        );
      })}
    </div>
  );
};

/** Neo-brutalist label chip (thick outline + hard shadow), pops in at `at`. */
export const Chip: React.FC<{
  at: number;
  out?: number;
  children: React.ReactNode;
  bg?: string;
  color?: string;
  size?: number;
  rotate?: number;
  style?: React.CSSProperties;
}> = ({ at, out, children, bg = '#fff', color = APP.navy, size = 30, rotate = -2, style }) => {
  const { frame, fps, t } = useT();
  const L = useLayout();
  const p = pop(frame, fps, at);
  const exit = out === undefined ? 0 : ramp(t, out - 0.25, out, easeIn);
  const fs = size * L.u;
  if (p <= 0.001) return null;
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: fs * 0.4,
        fontFamily: FONT,
        fontSize: fs,
        fontWeight: 800,
        color,
        background: bg,
        border: `${Math.max(3, fs * 0.13)}px solid ${APP.outline}`,
        borderRadius: fs * 0.35,
        boxShadow: `${fs * 0.2}px ${fs * 0.2}px 0 ${APP.outline}`,
        padding: `${fs * 0.34}px ${fs * 0.6}px`,
        whiteSpace: 'nowrap',
        opacity: Math.min(1, p * 2) * (1 - exit),
        transform: `scale(${p * (1 - exit * 0.2)}) rotate(${rotate}deg)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** Rubber-stamp style confirmation ("SALE RECORDED", "APPROVED"). */
export const Stamp: React.FC<{ at: number; text: string; color?: string; size?: number; style?: React.CSSProperties }> = ({ at, text, color = APP.good, size = 64, style }) => {
  const { t } = useT();
  const L = useLayout();
  const p = ramp(t, at, at + 0.16, easeOut);
  if (t < at) return null;
  const fs = size * L.u;
  return (
    <div
      style={{
        fontFamily: FONT,
        fontSize: fs,
        fontWeight: 900,
        letterSpacing: '0.06em',
        color,
        border: `${fs * 0.11}px solid ${color}`,
        borderRadius: fs * 0.18,
        padding: `${fs * 0.12}px ${fs * 0.4}px`,
        background: 'rgba(255,255,255,0.92)',
        boxShadow: `${fs * 0.1}px ${fs * 0.1}px 0 ${APP.outline}`,
        whiteSpace: 'nowrap',
        transform: `rotate(-8deg) scale(${interpolate(p, [0, 1], [2.6, 1])})`,
        opacity: p,
        ...style,
      }}
    >
      {text}
    </div>
  );
};

/* ---------------------------------------------------------------- transitions */

/**
 * Brutalist slash wipe that covers a cut: three diagonal bars (navy / blue / gold) sweep across.
 * Place it centred on a scene boundary; `at` is the cut time in the current sequence.
 */
export const SlashWipe: React.FC<{ at: number; dur?: number; reverse?: boolean }> = ({ at, dur = 0.5, reverse }) => {
  const { t, width, height } = useT();
  const c = useColors();
  const p = interpolate(t, [at - dur / 2, at + dur / 2], [0, 1], clamp);
  if (p <= 0 || p >= 1) return null;
  const bars = [c.navy, APP.jersey, c.gold];
  const span = width + height * 1.2;
  return (
    <AbsoluteFill style={{ overflow: 'hidden', pointerEvents: 'none' }}>
      {bars.map((col, i) => {
        const pp = Math.max(0, Math.min(1, p * 1.25 - i * 0.09));
        const x = interpolate(pp, [0, 1], [-span, span]) * (reverse ? -1 : 1);
        return <div key={i} style={{ position: 'absolute', top: -height * 0.3, left: width / 2 - span * 0.5, width: span, height: height * 1.6, background: col, transform: `translateX(${x}px) skewX(-18deg)`, boxShadow: `0 0 0 6px ${APP.outline}` }} />;
      })}
    </AbsoluteFill>
  );
};

/** White flash for impacts. */
export const Flash: React.FC<{ at: number; dur?: number; color?: string; strength?: number }> = ({ at, dur = 0.35, color = '#fff', strength = 0.9 }) => {
  const { t } = useT();
  const o = t < at ? 0 : (1 - ramp(t, at, at + dur, easeOut)) * strength;
  if (o <= 0.002) return null;
  return <AbsoluteFill style={{ background: color, opacity: o, pointerEvents: 'none' }} />;
};

/** Expanding shockwave ring. */
export const Shockwave: React.FC<{ at: number; x: number; y: number; color?: string; dur?: number }> = ({ at, x, y, color, dur = 0.8 }) => {
  const { t, width, height } = useT();
  const c = useColors();
  const p = ramp(t, at, at + dur, easeOut);
  if (t < at || p >= 1) return null;
  const r = p * Math.max(width, height) * 0.7;
  return <div style={{ position: 'absolute', left: x * width - r, top: y * height - r, width: r * 2, height: r * 2, borderRadius: '50%', border: `${(1 - p) * 26 + 2}px solid ${color ?? c.gold}`, opacity: 1 - p, pointerEvents: 'none' }} />;
};

/** Count-up number text. */
export const CountUp: React.FC<{ from: number; to: number; start: number; end: number; format?: (n: number) => string }> = ({ from, to, start, end, format = (n) => Math.round(n).toLocaleString('en-US') }) => {
  const { t } = useT();
  return <>{format(from + (to - from) * ramp(t, start, end, easeOut))}</>;
};

export { windowed };
