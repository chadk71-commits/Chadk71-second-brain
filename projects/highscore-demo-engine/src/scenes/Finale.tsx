import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile } from 'remotion';
import { APP, FONT, HighScoreLogo } from '../components/brand';
import { CinematicBg, Dust, Flash, LightBeams, ParticleBurst, Shockwave } from '../components/fx';
import { easeOut, overshoot, pop, ramp, shake, useT } from '../lib/anim';
import { useColors, useVideo, type SceneProps } from '../lib/context';
import { useLayout } from '../lib/layout';
import { QrCode } from '../components/qr';
import type { SfxCue } from './types';

/**
 * Scene 7 — Brand Finale. Blue and gold light, the real logo, the brand statement and the call
 * to action. Everything has landed by 2.6 s and then HOLDS (the CTA stays readable ≥ 3 s on the
 * default 7 s scene). Affiliate cuts add the partner's name, referral link and QR code.
 */
export const Finale: React.FC<SceneProps> = () => {
  const { frame, fps, t, dur, width, height } = useT();
  const L = useLayout();
  const c = useColors();
  const v = useVideo();
  const u = L.u;
  // Entrances are in absolute seconds (not scaled) so short cuts still land quickly; capped for tiny scenes.
  const q = Math.min(1, dur / 5.5);
  const badgeP = pop(frame, fps, 0.15 * q, 9, 150);
  const plateP = ramp(t, 0.4 * q, 0.85 * q, overshoot);
  const tagP = ramp(t, 0.75 * q, 1.2 * q, overshoot);
  const sh = shake(t, 0.2 * q, 18, 0.45);
  const aff = v.affiliate.enabled && (v.affiliate.referralUrl || v.affiliate.partnerName);
  const logoSize = L.pick(aff ? 40 : 46, 31, 30) * u;
  const ctaP = pop(frame, fps, 2.2 * q, 11, 150);
  const pulse = 1 + 0.025 * Math.sin(Math.max(0, t - 2.6) * 4.2);
  const fadeOut = ramp(t, dur - 0.35, dur - 0.02);
  const url = v.affiliate.enabled && v.affiliate.referralUrl ? v.affiliate.referralUrl : v.cta.url;

  return (
    <AbsoluteFill style={{ background: c.deep }}>
      <CinematicBg intensity={1.25} gold={1} />
      <LightBeams strength={0.9 + 0.4 * ramp(t, 0, 1)} />
      <Dust count={55} seed="f" />
      <Shockwave at={0.2 * q} x={0.5} y={L.pick(0.3, 0.3, 0.27)} color={c.gold} dur={1.1} />
      <ParticleBurst at={0.2 * q} x={0.5} y={L.pick(0.32, 0.3, 0.28)} kind="sparks" count={70} power={1.2} life={2} seed="fin" />

      <AbsoluteFill style={{ flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: L.pick(aff ? 34 : 46, 64, 36) * u, padding: `${L.safe.top}px ${L.safe.side}px ${L.pick(40 * u, L.safe.bottom, 40 * u)}px`, transform: `translate(${sh.x}px, ${sh.y}px)` }}>
        {v.brand.logoFile ? (
          <Img src={staticFile(v.brand.logoFile)} style={{ height: L.pick(260, 240, 200) * u, opacity: badgeP, transform: `scale(${badgeP})` }} />
        ) : (
          <HighScoreLogo
            size={logoSize}
            name={v.brand.productName}
            tagline={v.brand.tagline}
            stacked={!L.isLandscape}
            glow={`${c.electric}66`}
            badge={{ scale: badgeP, rotate: (1 - badgeP) * -160 }}
            plate={{ opacity: Math.min(1, plateP * 1.5), x: (1 - plateP) * 5 }}
            tag={{ opacity: Math.min(1, tagP * 1.5), y: (1 - tagP) * 2 }}
          />
        )}

        <div style={{ display: 'flex', flexDirection: L.isLandscape ? 'row' : 'column', gap: L.pick(44, 14, 10) * u, alignItems: 'center', marginTop: L.pick(18, 10, 4) * u }}>
          {v.brand.statement.map((line, i) => {
            const p = ramp(t, (1.3 + i * 0.28) * q, (1.75 + i * 0.28) * q, easeOut);
            const last = i === v.brand.statement.length - 1;
            return (
              <div key={i} style={{ fontFamily: FONT, fontWeight: 800, fontSize: L.pick(aff ? 40 : 46, 54, 44) * u, color: last ? c.gold : '#fff', letterSpacing: '-0.01em', opacity: p, transform: `translateY(${(1 - p) * 30 * u}px)`, textShadow: `0 ${3 * u}px 0 ${APP.outline}, 0 0 ${30 * u}px ${last ? c.gold : c.electric}66`, whiteSpace: 'nowrap' }}>
                {line}
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', flexDirection: L.isLandscape ? 'row' : 'column', alignItems: 'center', gap: L.pick(44, 36, 24) * u, marginTop: L.pick(10, 20, 6) * u }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 * u }}>
            <div
              style={{
                fontFamily: FONT,
                fontWeight: 900,
                fontStyle: 'italic',
                fontSize: L.pick(aff ? 54 : 62, 58, 50) * u,
                letterSpacing: '0.02em',
                color: APP.navy,
                background: `linear-gradient(180deg, #ffe96b, ${c.gold})`,
                border: `${7 * u}px solid ${APP.outline}`,
                borderRadius: 20 * u,
                boxShadow: `${12 * u}px ${12 * u}px 0 ${APP.outline}, 0 0 ${(60 + 30 * Math.sin(t * 4.2)) * u}px ${c.gold}88`,
                padding: `${24 * u}px ${54 * u}px`,
                whiteSpace: 'nowrap',
                transform: `scale(${ctaP * pulse}) rotate(-1.5deg)`,
                opacity: Math.min(1, ctaP * 2),
              }}
            >
              {v.cta.headline}
            </div>
            {(v.cta.subline || url) && (
              <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: L.pick(32, 36, 30) * u, color: c.powder, opacity: ramp(t, 2.6 * q, 3.0 * q), textAlign: 'center', whiteSpace: 'nowrap' }}>
                {v.cta.subline}
                {v.cta.subline && url ? ' · ' : ''}
                {url ? url.replace(/^https?:\/\//, '') : ''}
              </div>
            )}
          </div>
          {aff && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 24 * u, opacity: ramp(t, 2.5 * q, 2.9 * q), transform: `scale(${interpolate(ramp(t, 2.5 * q, 2.9 * q), [0, 1], [0.8, 1])})` }}>
              {v.affiliate.showQr && v.affiliate.referralUrl && (
                <div style={{ background: '#fff', border: `${6 * u}px solid ${APP.outline}`, borderRadius: 16 * u, boxShadow: `${8 * u}px ${8 * u}px 0 ${APP.outline}`, padding: 12 * u }}>
                  <QrCode text={v.affiliate.referralUrl} size={L.pick(170, 220, 170) * u} />
                </div>
              )}
              {(v.affiliate.partnerName || v.affiliate.logoFile) && (
                <div style={{ fontFamily: FONT, color: '#fff', display: 'flex', flexDirection: 'column', gap: 8 * u }}>
                  <div style={{ fontSize: 24 * u, fontWeight: 700, letterSpacing: '0.14em', color: c.powder }}>PRESENTED BY</div>
                  {v.affiliate.logoFile ? <Img src={staticFile(v.affiliate.logoFile)} style={{ height: 90 * u, objectFit: 'contain' }} /> : <div style={{ fontSize: 42 * u, fontWeight: 900, whiteSpace: 'nowrap' }}>{v.affiliate.partnerName}</div>}
                </div>
              )}
            </div>
          )}
        </div>
      </AbsoluteFill>
      <Flash at={0} dur={0.6} strength={1} />
      <AbsoluteFill style={{ background: '#000', opacity: fadeOut }} />
      <div style={{ width, height: 0 }} />
    </AbsoluteFill>
  );
};

export const finaleSfx = (dur: number): SfxCue[] => {
  const q = Math.min(1, dur / 5.5);
  return [
    { at: 0.0, id: 'impact-deep', volume: 1 },
    { at: 0.02, id: 'impact-bright', volume: 0.8 },
    { at: 0.45 * q, id: 'whoosh-short', volume: 0.5 },
    { at: 0.8 * q, id: 'sparkle', volume: 0.6 },
    { at: 2.2 * q, id: 'stamp', volume: 0.8 },
    { at: 2.25 * q, id: 'level-up', volume: 0.55 },
  ];
};
