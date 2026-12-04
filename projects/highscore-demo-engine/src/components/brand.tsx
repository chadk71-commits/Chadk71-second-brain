import React from 'react';

/**
 * Brand tokens.
 * APP = the colours the real HighScore interface uses today (platform/src/ui/highscore.js + theme.js).
 * Cinematic colours (electric / powder / gold / navy / deep) come from each video's config.
 */
export const APP = {
  navy: '#092a58',
  jersey: '#0076b8',
  frame: '#0080c6',
  gold: '#ffc20e',
  light: '#a8d5f3',
  soft: '#eaf6fc',
  outline: '#0a1a33',
  white: '#ffffff',
  good: '#0b7a60',
  bad: '#c62828',
} as const;

export const FONT = 'Inter, system-ui, -apple-system, "Segoe UI", sans-serif';

/** The pixel-style gold trophy from the real logo (24 x 24), path for path. */
export const Trophy: React.FC<{ size: number | string }> = ({ size }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} shapeRendering="crispEdges" style={{ display: 'block' }}>
    <path d="M6 6H3v4h1v2h2v1h2" fill="none" stroke={APP.outline} strokeWidth={3.2} />
    <path d="M18 6h3v4h-1v2h-2v1h-2" fill="none" stroke={APP.outline} strokeWidth={3.2} />
    <path d="M6 6H3v4h1v2h2v1h2" fill="none" stroke={APP.gold} strokeWidth={1.4} />
    <path d="M18 6h3v4h-1v2h-2v1h-2" fill="none" stroke={APP.gold} strokeWidth={1.4} />
    <path d="M5 3h14v8h-1v2h-2v1h-2v1h-4v-1H8v-1H6v-2H5z" fill={APP.gold} stroke={APP.outline} strokeWidth={1.4} strokeLinejoin="miter" />
    <path d="M8 5h2v6H8z" fill={APP.white} opacity={0.55} />
    <path d="M10 15h4v3h-4z" fill={APP.gold} stroke={APP.outline} strokeWidth={1.4} strokeLinejoin="miter" />
    <path d="M6 18h12v4H6z" fill={APP.gold} stroke={APP.outline} strokeWidth={1.4} strokeLinejoin="miter" />
  </svg>
);

export type LogoPart = { opacity?: number; x?: number; y?: number; scale?: number; rotate?: number };
const partStyle = (p: LogoPart | undefined, base: string): React.CSSProperties => ({
  opacity: p?.opacity ?? 1,
  transform: `translate(${p?.x ?? 0}em, ${p?.y ?? 0}em) scale(${p?.scale ?? 1}) rotate(${p?.rotate ?? 0}deg) ${base}`,
});

/**
 * The actual HighScore logo: gold trophy on a jersey-blue tile, the name on a white plate and the
 * tagline on a light-blue tag, thick outlines, hard shadows, tilted. Same geometry as the platform
 * (all sizes in em, so `size` scales everything without distortion). Each part can be animated.
 */
export const HighScoreLogo: React.FC<{
  size: number;
  name?: string;
  tagline?: string;
  badge?: LogoPart;
  plate?: LogoPart;
  tag?: LogoPart;
  stacked?: boolean;
  glow?: string;
}> = ({ size, name = 'HIGHSCORE', tagline = 'THE BUSINESS OF WINNING.', badge, plate, tag, stacked, glow }) => (
  <div
    style={{
      display: 'inline-flex',
      flexDirection: stacked ? 'column' : 'row',
      alignItems: 'center',
      gap: stacked ? '0.9em' : '0.6em',
      fontFamily: FONT,
      fontSize: size,
      lineHeight: 1,
      whiteSpace: 'nowrap',
      color: APP.navy,
      filter: glow ? `drop-shadow(0 0 ${size * 1.6}px ${glow})` : undefined,
    }}
  >
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '3.5em',
        height: '3.5em',
        flex: '0 0 3.5em',
        background: APP.jersey,
        border: `0.22em solid ${APP.outline}`,
        borderRadius: '0.5em',
        boxShadow: `0.32em 0.32em 0 ${APP.outline}`,
        ...partStyle(badge, 'rotate(-5deg)'),
      }}
    >
      <Trophy size="2.5em" />
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: stacked ? 'center' : 'flex-start', gap: '0.35em' }}>
      <span
        style={{
          display: 'inline-block',
          padding: '0.1em 0.32em 0.06em 0.26em',
          background: APP.white,
          color: APP.navy,
          border: `0.1em solid ${APP.outline}`,
          borderRadius: '0.14em',
          boxShadow: `0.16em 0.16em 0 ${APP.outline}`,
          fontSize: '2.1em',
          fontWeight: 900,
          fontStyle: 'italic',
          letterSpacing: '-0.02em',
          ...partStyle(plate, 'rotate(-2deg) skewX(-6deg)'),
        }}
      >
        {name.replace(/\.$/, '')}.
      </span>
      <span
        style={{
          display: 'inline-block',
          marginLeft: stacked ? 0 : '0.9em',
          padding: '0.32em 0.7em 0.28em',
          background: APP.light,
          color: APP.outline,
          border: `0.18em solid ${APP.outline}`,
          borderRadius: '0.2em',
          boxShadow: `0.24em 0.24em 0 ${APP.outline}`,
          fontSize: '0.8em',
          fontWeight: 900,
          fontStyle: 'italic',
          letterSpacing: '0.14em',
          ...partStyle(tag, 'rotate(-2deg) skewX(-10deg)'),
        }}
      >
        {tagline}
      </span>
    </div>
  </div>
);
