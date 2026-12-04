import React from 'react';
import { useCurrentFrame } from 'remotion';
import { FPS, type VideoConfig } from '../config/schema';
import { captionCues } from '../lib/audio';
import { useLayout } from '../lib/layout';
import { stage } from '../lib/stage';
import { FONT } from './brand';

/** Burned-in captions, synchronised to the narration lines in the config. */
export const Captions: React.FC<{ config: VideoConfig }> = ({ config }) => {
  const frame = useCurrentFrame();
  const L = useLayout();
  const S = stage(L);
  if (!config.audio.captions.enabled) return null;
  const t = frame / FPS;
  const cue = captionCues(config).find((c) => t >= c.from && t < c.to);
  if (!cue) return null;
  const fs = L.pick(34, 42, 34) * L.u;
  const appear = Math.min(1, (t - cue.from) / 0.1);
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: S.caption.y - fs, display: 'flex', justifyContent: 'center', pointerEvents: 'none', zIndex: 100 }}>
      <div style={{ maxWidth: L.width - L.safe.side * 2, fontFamily: FONT, fontSize: fs, fontWeight: 700, lineHeight: 1.25, color: '#fff', background: 'rgba(6,13,24,0.86)', border: `${2 * L.u}px solid rgba(255,255,255,0.18)`, borderRadius: fs * 0.35, padding: `${fs * 0.28}px ${fs * 0.7}px`, textAlign: 'center', opacity: appear, transform: `translateY(${(1 - appear) * 8}px)` }}>{cue.text}</div>
    </div>
  );
};
