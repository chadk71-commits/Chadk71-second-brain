import React from 'react';
import { AbsoluteFill } from 'remotion';
import { FONT } from '../components/brand';
import { CinematicBg, Flash, Headline } from '../components/fx';
import { easeIn, pop, ramp, rndRange, shake, useT } from '../lib/anim';
import type { SceneProps } from '../lib/context';
import { useLayout } from '../lib/layout';
import type { SfxCue } from './types';

/**
 * Scene 1 — The Problem. Disconnected "legacy" tools pile up (deliberately NOT HighScore's look:
 * grey, cramped, mismatched), alerts multiply, then everything is pulled into one point.
 */

const GREY = { win: '#e9ecef', bar: '#c9ced6', ink: '#3b4252', line: '#b8bec9', red: '#e5484d', green: '#2f9e5b', head: '#d7dbe2' };

const Win: React.FC<{ title: string; w: number; h: number; children: React.ReactNode; badge?: number }> = ({ title, w, h, children, badge }) => (
  <div style={{ width: w, height: h, background: GREY.win, border: `2px solid ${GREY.ink}`, boxShadow: '0 18px 50px rgba(0,0,0,0.55)', fontFamily: FONT, color: GREY.ink, overflow: 'hidden', position: 'relative' }}>
    <div style={{ height: 34, background: GREY.bar, borderBottom: `2px solid ${GREY.ink}`, display: 'flex', alignItems: 'center', padding: '0 10px', gap: 6, fontSize: 15, fontWeight: 700 }}>
      <span style={{ width: 11, height: 11, borderRadius: 6, background: GREY.red }} />
      <span style={{ width: 11, height: 11, borderRadius: 6, background: '#e2a93b' }} />
      <span style={{ width: 11, height: 11, borderRadius: 6, background: GREY.green }} />
      <span style={{ marginLeft: 8, whiteSpace: 'nowrap' }}>{title}</span>
    </div>
    {children}
    {badge ? (
      <div style={{ position: 'absolute', right: 8, top: 4, minWidth: 26, height: 26, borderRadius: 13, background: GREY.red, color: '#fff', fontSize: 15, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 7px' }}>{badge}</div>
    ) : null}
  </div>
);

const Sheet: React.FC<{ seed: string; cols: number; rows: number }> = ({ seed, cols, rows }) => (
  <div style={{ display: 'grid', gridTemplateColumns: `34px repeat(${cols}, 1fr)`, fontSize: 12 }}>
    {Array.from({ length: (cols + 1) * (rows + 1) }).map((_, i) => {
      const r = Math.floor(i / (cols + 1));
      const c = i % (cols + 1);
      const head = r === 0 || c === 0;
      const v = rndRange(`${seed}${i}`, 0, 1);
      return (
        <div key={i} style={{ height: 24, borderRight: `1px solid ${GREY.line}`, borderBottom: `1px solid ${GREY.line}`, background: head ? GREY.head : v > 0.9 ? '#ffd6d6' : v > 0.82 ? '#fff3bf' : '#fff', padding: '4px 5px', fontWeight: head ? 700 : 400, color: v > 0.9 && !head ? GREY.red : GREY.ink, overflow: 'hidden', whiteSpace: 'nowrap' }}>
          {r === 0 ? (c === 0 ? '' : 'ABCDEFGH'[c - 1]) : c === 0 ? r : v > 0.93 ? '#REF!' : v > 0.25 ? Math.round(v * 9000) / (c % 2 ? 1 : 10) : ''}
        </div>
      );
    })}
  </div>
);

const Bars: React.FC<{ seed: string }> = ({ seed }) => (
  <div style={{ padding: 14, display: 'flex', alignItems: 'flex-end', gap: 10, height: '70%' }}>
    {Array.from({ length: 9 }).map((_, i) => (
      <div key={i} style={{ flex: 1, height: `${rndRange(`${seed}${i}`, 18, 100)}%`, background: i % 3 === 0 ? '#8d99ae' : '#adb5bd' }} />
    ))}
  </div>
);

const Mail: React.FC<{ seed: string; n: number }> = ({ seed, n }) => {
  const subj = ['RE: RE: FW: production numbers??', 'Which sheet is current?', 'Missed follow-up (again)', 'Need Q4 report by EOD', 'FW: who has this customer?', 'Bonus spreadsheet v7 FINAL(2)', 'Login reset - quoting tool', 'RE: leaderboard not updated'];
  return (
    <div style={{ fontSize: 14 }}>
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '7px 10px', borderBottom: `1px solid ${GREY.line}`, background: i < 3 ? '#fff' : '#f4f5f7', fontWeight: i < 3 ? 700 : 400, whiteSpace: 'nowrap' }}>
          <span style={{ width: 9, height: 9, borderRadius: 5, background: i < 3 ? '#3b82f6' : 'transparent', flex: '0 0 9px' }} />
          {subj[Math.floor(rndRange(`${seed}${i}`, 0, subj.length))]}
        </div>
      ))}
    </div>
  );
};

type Item = { kind: 'sheet' | 'bars' | 'mail' | 'report'; title: string; x: number; y: number; w: number; h: number; rot: number; at: number; badge?: number };

const ITEMS: Item[] = [
  { kind: 'sheet', title: 'Production_Tracker_v7_FINAL.xlsx', x: 0.2, y: 0.3, w: 560, h: 330, rot: -5, at: 0.1 },
  { kind: 'mail', title: 'Inbox (47 unread)', x: 0.77, y: 0.27, w: 470, h: 300, rot: 4, at: 0.35, badge: 47 },
  { kind: 'bars', title: 'Carrier Portal — Sales', x: 0.5, y: 0.66, w: 480, h: 290, rot: 2, at: 0.6 },
  { kind: 'sheet', title: 'Bonus calc (Sarah copy).xlsx', x: 0.8, y: 0.72, w: 500, h: 300, rot: -3, at: 0.85 },
  { kind: 'report', title: 'Weekly Report.pdf', x: 0.17, y: 0.75, w: 360, h: 290, rot: 6, at: 1.1 },
  { kind: 'bars', title: 'CRM Dashboard', x: 0.5, y: 0.24, w: 430, h: 260, rot: -2, at: 1.35, badge: 12 },
  { kind: 'mail', title: 'Team chat', x: 0.33, y: 0.52, w: 400, h: 250, rot: 3, at: 1.6, badge: 23 },
  { kind: 'sheet', title: 'Leads_export(3).csv', x: 0.66, y: 0.5, w: 470, h: 280, rot: -6, at: 1.85 },
  { kind: 'report', title: 'Goals whiteboard photo.jpg', x: 0.88, y: 0.48, w: 330, h: 250, rot: 8, at: 2.1 },
  { kind: 'bars', title: 'Phone system stats', x: 0.1, y: 0.5, w: 380, h: 240, rot: -7, at: 2.35, badge: 5 },
];

const TOASTS = ['⚠ 3 follow-ups overdue', '✉ 12 new emails', '⚠ Report out of date', '✉ “Which number is right?”', '⚠ Sheet locked by another user', '⏰ Renewal missed'];

export const Problem: React.FC<SceneProps> = ({ scene }) => {
  const { frame, fps, t, dur, width, height } = useT();
  const L = useLayout();
  const k = dur / 6; // all beats scale with the scene length
  const collapseAt = 4.55 * k;
  const collapse = ramp(t, collapseAt, collapseAt + 0.75 * k, easeIn);
  const sh = shake(t, 1.0 * k, 10);
  const sh2 = shake(t, 2.7 * k, 12);
  const sc = L.pick(1, 0.78, 0.74) * L.u;
  return (
    <AbsoluteFill>
      <CinematicBg intensity={0.45} gold={0} grid={false} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 50%, rgba(229,72,77,${0.1 + 0.08 * Math.sin(t * 9)}), transparent 65%)` }} />
      <AbsoluteFill style={{ transform: `translate(${sh.x + sh2.x}px, ${sh.y + sh2.y}px)` }}>
        {ITEMS.map((it, i) => {
          const p = pop(frame, fps, it.at * k, 11, 200);
          if (p <= 0.001) return null;
          const jitter = Math.min(1, t / (4 * k)) * 7;
          const jx = Math.sin(t * (9 + i) + i * 3) * jitter;
          const jy = Math.cos(t * (11 + i) + i) * jitter;
          const px = (L.isLandscape ? it.x : 0.5 + (it.x - 0.5) * 0.82) * width;
          const py = (L.isVertical ? 0.2 + it.y * 0.62 : it.y) * height;
          const cx = px + (width / 2 - px) * collapse + jx;
          const cy = py + (height / 2 - py) * collapse + jy;
          const badge = it.badge ? Math.round(it.badge * Math.min(1, 0.3 + t / (4 * k))) : undefined;
          return (
            <div key={i} style={{ position: 'absolute', left: cx, top: cy, transform: `translate(-50%,-50%) rotate(${it.rot + collapse * (i % 2 ? 220 : -220)}deg) scale(${p * sc * (1 - collapse)})`, opacity: Math.min(1, p * 2) }}>
              <Win title={it.title} w={it.w} h={it.h} badge={badge}>
                {it.kind === 'sheet' && <Sheet seed={`s${i}`} cols={6} rows={10} />}
                {it.kind === 'bars' && <Bars seed={`b${i}`} />}
                {it.kind === 'mail' && <Mail seed={`m${i}`} n={7} />}
                {it.kind === 'report' && (
                  <div style={{ padding: 14 }}>
                    {Array.from({ length: 9 }).map((_, j) => (
                      <div key={j} style={{ height: 10, margin: '9px 0', width: `${rndRange(`r${i}${j}`, 40, 100)}%`, background: j === 0 ? GREY.ink : GREY.line }} />
                    ))}
                  </div>
                )}
              </Win>
            </div>
          );
        })}
        {TOASTS.map((txt, i) => {
          const at = (1.3 + i * 0.42) * k;
          const p = pop(frame, fps, at, 14, 220);
          if (p <= 0.001 || collapse >= 1) return null;
          const x = L.pick([0.84, 0.14, 0.85, 0.15, 0.6, 0.38][i], [0.7, 0.3, 0.7, 0.3, 0.6, 0.4][i]);
          const y = L.pick([0.12, 0.14, 0.9, 0.92, 0.9, 0.1][i], [0.16, 0.2, 0.84, 0.8, 0.88, 0.12][i]);
          return (
            <div key={i} style={{ position: 'absolute', left: x * width, top: y * height, transform: `translate(-50%,-50%) scale(${p * (1 - collapse) * L.u})`, background: '#1f2430', color: '#fff', border: `2px solid ${GREY.red}`, borderRadius: 10, padding: '12px 18px', fontFamily: FONT, fontSize: 24, fontWeight: 700, whiteSpace: 'nowrap', boxShadow: `0 0 26px rgba(229,72,77,0.55)` }}>
              {txt}
            </div>
          );
        })}
      </AbsoluteFill>
      <AbsoluteFill style={{ background: `rgba(6,13,24,${0.38 * ramp(t, 0.8 * k, 1.2 * k) * (1 - collapse)})` }} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <Headline lines={scene.text} at={[1.0 * k, 2.7 * k]} out={collapseAt + 0.1} plate accentLines={[1]} size={L.pick(112, 76, 70)} />
      </AbsoluteFill>
      {/* everything rushes into one point of light */}
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#fff', boxShadow: '0 0 120px 60px #7fd4ff', transform: `scale(${collapse * collapse * 60})`, opacity: collapse }} />
      </AbsoluteFill>
      <Flash at={dur - 0.18} dur={0.4} strength={1} />
    </AbsoluteFill>
  );
};

export const problemSfx = (dur: number): SfxCue[] => {
  const k = dur / 6;
  return [
    { at: 0.1 * k, id: 'glitch', volume: 0.5 },
    { at: 0.6 * k, id: 'notification', volume: 0.45 },
    { at: 1.0 * k, id: 'impact-deep', volume: 0.8 },
    { at: 1.6 * k, id: 'error-buzz', volume: 0.4 },
    { at: 2.1 * k, id: 'notification', volume: 0.4 },
    { at: 2.7 * k, id: 'impact-deep', volume: 0.85 },
    { at: 3.3 * k, id: 'glitch', volume: 0.45 },
    { at: 3.8 * k, id: 'error-buzz', volume: 0.4 },
    { at: 4.5 * k, id: 'swell-reverse', volume: 0.8 },
    { at: 4.6 * k, id: 'whoosh-long', volume: 0.7 },
  ];
};
