import React, { createContext, useContext } from 'react';
import { Img, OffthreadVideo, staticFile } from 'remotion';
import { easeInOut, ramp, useT } from '../lib/anim';
import { rectOf, screen as getScreen, sequence as getSequence, VIEW, type Rect } from '../lib/captures';
import { useColors } from '../lib/context';
import { APP, FONT } from './brand';

export type Box = { x: number; y: number; w: number; h: number };
export type CamKey = {
  /** Scene seconds. */
  t: number;
  /** Named rect from the capture manifest, 'full', or an explicit rect in screen px. */
  focus?: string | Rect;
  /** Padding around the focus rect, in screen px. */
  pad?: number;
  /** Extra zoom multiplier after fitting. */
  zoom?: number;
};

type Cam = { s: number; tx: number; ty: number };
const CamCtx = createContext<Cam>({ s: 1, tx: 0, ty: 0 });
export const useCam = () => useContext(CamCtx);

const solve = (screenId: string, key: CamKey, box: Box) => {
  const r = rectOf(screenId, key.focus);
  const pad = key.pad ?? 0;
  const w = r.w + pad * 2;
  const h = r.h + pad * 2;
  // Fit the focus rect inside the box, but never show less than the box needs to be covered.
  const fit = Math.min(box.w / w, box.h / h) * (key.zoom ?? 1);
  const cover = Math.max(box.w / VIEW.w, box.h / VIEW.h);
  return { cx: r.x + r.w / 2, cy: r.y + r.h / 2, s: Math.max(fit, cover) };
};

const camAt = (screenId: string, keys: CamKey[], t: number, box: Box): Cam => {
  const ks = keys.length ? keys : [{ t: 0, focus: 'full' }];
  let i = 0;
  while (i < ks.length - 1 && t >= ks[i + 1].t) i += 1;
  const a = solve(screenId, ks[i], box);
  const next = ks[Math.min(i + 1, ks.length - 1)];
  const b = solve(screenId, next, box);
  // Moves take up to 1.5 s (slow, smooth pans) and finish exactly on the next key.
  const moveDur = Math.min(2.0, Math.max(0.01, next.t - ks[i].t));
  const p = i === ks.length - 1 ? 0 : ramp(t, next.t - moveDur, next.t, easeInOut);
  const s = Math.exp(Math.log(a.s) + (Math.log(b.s) - Math.log(a.s)) * p);
  const cx = a.cx + (b.cx - a.cx) * p;
  const cy = a.cy + (b.cy - a.cy) * p;
  const clampAxis = (c: number, size: number, view: number) => {
    const img = view * s;
    if (img <= size) return (size - img) / 2;
    return Math.min(0, Math.max(size - img, size / 2 - c * s));
  };
  return { s, tx: clampAxis(cx, box.w, VIEW.w), ty: clampAxis(cy, box.h, VIEW.h) };
};

/**
 * A real HighScore screen capture in a neo-brutalist frame, with an animated camera.
 * Children are positioned in SCREEN pixels (1920 x 1080 capture space) and move with the camera,
 * so highlights line up with the real interface.
 */
export const ScreenCamera: React.FC<{
  screen: string;
  box: Box;
  keys?: CamKey[];
  radius?: number;
  outline?: number;
  shadow?: number;
  /** Slow push-in on top of the keyframes (fraction per second). */
  drift?: number;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({ screen, box, keys = [], radius = 18, outline = 6, shadow = 14, drift = 0, style, children }) => {
  const { t } = useT();
  const cap = getScreen(screen);
  const cam = camAt(screen, keys, t, box);
  const d = 1 + drift * t;
  return (
    <div
      style={{
        position: 'absolute',
        left: box.x,
        top: box.y,
        width: box.w,
        height: box.h,
        borderRadius: radius,
        border: `${outline}px solid ${APP.outline}`,
        boxShadow: `${shadow}px ${shadow}px 0 ${APP.outline}`,
        overflow: 'hidden',
        background: APP.soft,
        boxSizing: 'content-box',
        ...style,
      }}
    >
      <div style={{ position: 'absolute', inset: 0, transform: `scale(${d})`, transformOrigin: '50% 45%' }}>
        {cap ? (
          <Img src={staticFile(cap.file)} style={{ position: 'absolute', left: cam.tx, top: cam.ty, width: VIEW.w * cam.s, height: VIEW.h * cam.s, maxWidth: 'none' }} />
        ) : (
          <MissingCapture id={screen} />
        )}
        <div style={{ position: 'absolute', left: cam.tx, top: cam.ty, width: VIEW.w, height: VIEW.h, transform: `scale(${cam.s})`, transformOrigin: '0 0' }}>
          <CamCtx.Provider value={cam}>{children}</CamCtx.Provider>
        </div>
      </div>
    </div>
  );
};

const MissingCapture: React.FC<{ id: string }> = ({ id }) => (
  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: `repeating-linear-gradient(45deg, ${APP.soft}, ${APP.soft} 30px, #d5ecf9 30px, #d5ecf9 60px)`, color: APP.navy, fontFamily: FONT, fontWeight: 800, fontSize: 28 }}>
    capture missing: {id} — run “npm run capture”
  </div>
);

/** Pulsing gold highlight around a named rect of the current screen. Use inside <ScreenCamera>. */
export const Highlight: React.FC<{ screen: string; rect: string | Rect; from: number; to?: number; color?: string; pad?: number; label?: string; labelSide?: 'top' | 'bottom' }> = ({ screen, rect, from, to, color, pad = 8, label, labelSide = 'top' }) => {
  const { t } = useT();
  const cam = useCam();
  const c = useColors();
  const r = rectOf(screen, rect);
  const col = color ?? c.gold;
  const inP = ramp(t, from, from + 0.3);
  const outP = to === undefined ? 0 : ramp(t, to - 0.2, to);
  if (t < from || outP >= 1) return null;
  const lw = 6 / cam.s;
  const grow = (1 - inP) * 30;
  return (
    <div
      style={{
        position: 'absolute',
        left: r.x - pad - grow,
        top: r.y - pad - grow,
        width: r.w + (pad + grow) * 2,
        height: r.h + (pad + grow) * 2,
        border: `${lw}px solid ${col}`,
        borderRadius: 14 / Math.sqrt(cam.s),
        boxShadow: `0 0 ${(24 + 14 * Math.sin(t * 7)) / cam.s}px ${col}, inset 0 0 ${18 / cam.s}px ${col}66, 0 0 0 ${2 / cam.s}px ${APP.outline}`,
        opacity: inP * (1 - outP),
      }}
    >
      {label && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            [labelSide === 'top' ? 'bottom' : 'top']: '100%',
            margin: `${10 / cam.s}px 0`,
            fontFamily: FONT,
            fontWeight: 900,
            fontSize: 26 / cam.s,
            color: APP.navy,
            background: col,
            border: `${4 / cam.s}px solid ${APP.outline}`,
            borderRadius: 8 / cam.s,
            padding: `${6 / cam.s}px ${14 / cam.s}px`,
            boxShadow: `${5 / cam.s}px ${5 / cam.s}px 0 ${APP.outline}`,
            whiteSpace: 'nowrap',
            letterSpacing: '0.04em',
          }}
        >
          {label}
        </div>
      )}
    </div>
  );
};

/** A captured motion clip (real game / celebration footage), frame-accurate, cover-fitted into a box. */
export const Clip: React.FC<{ id: string; box: Box; startSec?: number; rate?: number; radius?: number; outline?: number; shadow?: number; style?: React.CSSProperties; fit?: 'cover' | 'contain' }> = ({ id, box, startSec = 0, rate = 1, radius = 0, outline = 0, shadow = 0, style, fit = 'cover' }) => {
  const seq = getSequence(id);
  return (
    <div style={{ position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h, overflow: 'hidden', borderRadius: radius, border: outline ? `${outline}px solid ${APP.outline}` : undefined, boxShadow: shadow ? `${shadow}px ${shadow}px 0 ${APP.outline}` : undefined, background: '#000', boxSizing: 'content-box', ...style }}>
      {seq ? (
        <OffthreadVideo src={staticFile(seq.file)} startFrom={Math.round(startSec * seq.fps)} playbackRate={rate} muted style={{ width: '100%', height: '100%', objectFit: fit }} />
      ) : (
        <MissingCapture id={id} />
      )}
    </div>
  );
};

/** Animated pointer that travels between screen-space points and "clicks". Use inside <ScreenCamera>. */
export const Cursor: React.FC<{ path: { t: number; x: number; y: number }[]; clickAt?: number[] }> = ({ path, clickAt = [] }) => {
  const { t } = useT();
  const cam = useCam();
  if (!path.length || t < path[0].t) return null;
  let i = 0;
  while (i < path.length - 1 && t >= path[i + 1].t) i += 1;
  const a = path[i];
  const b = path[Math.min(i + 1, path.length - 1)];
  const p = i === path.length - 1 ? 1 : ramp(t, a.t, b.t, easeInOut);
  const x = a.x + (b.x - a.x) * p;
  const y = a.y + (b.y - a.y) * p;
  const click = clickAt.find((ct) => t >= ct && t < ct + 0.35);
  const cp = click === undefined ? 0 : ramp(t, click, click + 0.35);
  const k = 1 / cam.s;
  return (
    <div style={{ position: 'absolute', left: x, top: y, transform: `scale(${k * (click !== undefined && cp < 0.4 ? 0.85 : 1)})`, transformOrigin: '0 0' }}>
      {click !== undefined && <div style={{ position: 'absolute', left: -40, top: -40, width: 80, height: 80, borderRadius: '50%', border: `5px solid ${APP.gold}`, transform: `scale(${0.3 + cp * 1.4})`, opacity: 1 - cp }} />}
      <svg width={46} height={56} viewBox="0 0 23 28" style={{ filter: `drop-shadow(3px 3px 0 ${APP.outline})` }}>
        <path d="M2 2 L2 22 L7.5 17 L11.5 26 L15 24.5 L11 15.5 L18.5 15.5 Z" fill="#fff" stroke={APP.outline} strokeWidth={2.2} strokeLinejoin="round" />
      </svg>
    </div>
  );
};
