import { useVideoConfig } from 'remotion';

export type Layout = {
  width: number;
  height: number;
  isLandscape: boolean;
  isVertical: boolean;
  isSquare: boolean;
  /** Base unit: 1u = 1px on a 1080-tall landscape frame; scales type and spacing across formats. */
  u: number;
  /** Pick a value per format. */
  pick: <T>(landscape: T, vertical: T, square?: T) => T;
  /** Safe margins (social platforms overlay UI on vertical video). */
  safe: { top: number; bottom: number; side: number };
};

export const makeLayout = (width: number, height: number): Layout => {
  const ratio = width / height;
  const isVertical = ratio < 0.8;
  const isSquare = !isVertical && ratio < 1.2;
  const isLandscape = !isVertical && !isSquare;
  const u = isLandscape ? height / 1080 : width / 1080;
  return {
    width,
    height,
    isLandscape,
    isVertical,
    isSquare,
    u,
    pick: (l, v, s) => (isVertical ? v : isSquare ? (s ?? v) : l),
    safe: isVertical ? { top: 200 * u, bottom: 300 * u, side: 60 * u } : { top: 60 * u, bottom: 60 * u, side: 80 * u },
  };
};

export const useLayout = (): Layout => {
  const { width, height } = useVideoConfig();
  return makeLayout(width, height);
};
