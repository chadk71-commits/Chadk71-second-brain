import { Easing, interpolate, random, spring, useCurrentFrame, useVideoConfig } from 'remotion';

/** Frame-based, deterministic animation helpers. Everything is a pure function of the frame. */

export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);
export const easeIn = Easing.bezier(0.7, 0, 0.84, 0);
export const overshoot = Easing.bezier(0.34, 1.56, 0.64, 1);

/** 0→1 between two times (seconds), eased. */
export const ramp = (t: number, from: number, to: number, easing: (n: number) => number = easeOut) =>
  interpolate(t, [from, Math.max(to, from + 1e-4)], [0, 1], { ...clamp, easing });

/** 0→1→0 window: in over `fade`, out over `fadeOut`. */
export const windowed = (t: number, from: number, to: number, fade = 0.25, fadeOut = fade) =>
  Math.min(ramp(t, from, from + fade), 1 - ramp(t, to - fadeOut, to, easeIn));

export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/** Seconds elapsed in the current <Sequence>, plus scene length and a scale helper. */
export const useT = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames, width, height } = useVideoConfig();
  return { frame, fps, t: frame / fps, dur: durationInFrames / fps, width, height };
};

export const pop = (frame: number, fps: number, atSec: number, damping = 13, stiffness = 170) =>
  spring({ frame: frame - Math.round(atSec * fps), fps, config: { damping, stiffness, mass: 0.7 } });

export const rnd = (seed: string | number) => random(`hs-${seed}`);
export const rndRange = (seed: string | number, a: number, b: number) => a + (b - a) * rnd(seed);

/** Deterministic camera shake that decays after an impact at `atSec`. */
export const shake = (t: number, atSec: number, strength = 14, decay = 0.45) => {
  const dt = t - atSec;
  if (dt < 0 || dt > decay) return { x: 0, y: 0 };
  const k = Math.pow(1 - dt / decay, 2) * strength;
  return { x: Math.sin(dt * 95) * k, y: Math.cos(dt * 123) * k * 0.8 };
};

export const fmtInt = (n: number) => Math.round(n).toLocaleString('en-US');
export const fmtMoney = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
