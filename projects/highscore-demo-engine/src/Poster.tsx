import './fonts';
import React from 'react';
import { AbsoluteFill, Img, staticFile, useVideoConfig } from 'remotion';
import { APP, FONT, HighScoreLogo } from './components/brand';
import { parseConfig, type VideoConfig } from './config/schema';
import { firstScreen, screen as getScreen } from './lib/captures';
import { makeLayout } from './lib/layout';

/** Poster frame / social thumbnail: logo, promise, call to action and the real Command Center. */
export const Poster: React.FC<{ config: VideoConfig; thumbnail?: boolean }> = ({ config: raw, thumbnail }) => {
  const config = parseConfig(raw);
  const { width, height } = useVideoConfig();
  const L = makeLayout(width, height);
  const u = L.u;
  const c = config.brand.colors;
  const cap = getScreen(firstScreen('command-center'));
  const land = L.isLandscape;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(${width * 0.8}px ${height * 0.8}px at 30% 30%, ${c.electric}40, transparent 70%), radial-gradient(${width * 0.6}px ${height * 0.6}px at 85% 90%, ${c.gold}33, transparent 70%), linear-gradient(180deg, ${c.navy}, ${c.deep})`, fontFamily: FONT, overflow: 'hidden' }}>
      <AbsoluteFill style={{ backgroundImage: `linear-gradient(${c.electric}12 1.5px, transparent 1.5px), linear-gradient(90deg, ${c.electric}12 1.5px, transparent 1.5px)`, backgroundSize: `${80 * u}px ${80 * u}px` }} />
      {cap && (
        <div style={{ position: 'absolute', left: land ? width * 0.5 : width * 0.08, top: land ? height * 0.2 : height * 0.5, width: land ? width * 0.62 : width * 1.1, aspectRatio: '16 / 9', border: `${7 * u}px solid ${APP.outline}`, borderRadius: 22 * u, overflow: 'hidden', boxShadow: `${18 * u}px ${18 * u}px 0 ${APP.outline}, 0 0 ${120 * u}px ${c.electric}66`, transform: `perspective(${2400 * u}px) rotateY(${land ? -14 : -6}deg) rotateX(${land ? 5 : 8}deg) rotate(${land ? 2 : -2}deg)`, transformOrigin: '0% 50%' }}>
          <Img src={staticFile(cap.file)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div>
      )}
      <AbsoluteFill style={{ background: land ? `linear-gradient(90deg, ${c.deep} 22%, ${c.deep}cc 42%, transparent 66%)` : `linear-gradient(180deg, ${c.deep} 30%, ${c.deep}aa 46%, transparent 62%)` }} />
      <div style={{ position: 'absolute', left: land ? 96 * u : 0, right: land ? undefined : 0, top: land ? 0 : L.safe.top, bottom: land ? 0 : undefined, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: land ? 'flex-start' : 'center', gap: (thumbnail ? 44 : 50) * u }}>
        <HighScoreLogo size={(land ? (thumbnail ? 40 : 34) : 28) * u} name={config.brand.productName} tagline={config.brand.tagline} stacked={!land} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 * u, alignItems: land ? 'flex-start' : 'center', marginTop: 10 * u }}>
          {config.brand.statement.map((s, i) => (
            <div key={i} style={{ fontSize: (thumbnail ? 62 : land ? 56 : 58) * u, fontWeight: 900, fontStyle: 'italic', letterSpacing: '-0.02em', color: i === config.brand.statement.length - 1 ? c.gold : '#fff', textShadow: `${4 * u}px ${4 * u}px 0 ${APP.outline}`, whiteSpace: 'nowrap' }}>
              {s}
            </div>
          ))}
        </div>
        {!thumbnail && (
          <div style={{ fontSize: (land ? 44 : 46) * u, fontWeight: 900, fontStyle: 'italic', color: APP.navy, background: `linear-gradient(180deg, #ffe96b, ${c.gold})`, border: `${6 * u}px solid ${APP.outline}`, borderRadius: 16 * u, boxShadow: `${10 * u}px ${10 * u}px 0 ${APP.outline}`, padding: `${18 * u}px ${40 * u}px`, transform: 'rotate(-1.5deg)', whiteSpace: 'nowrap' }}>{config.cta.headline}</div>
        )}
      </div>
    </AbsoluteFill>
  );
};
