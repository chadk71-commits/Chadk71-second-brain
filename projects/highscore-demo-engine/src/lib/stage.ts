import type { Box } from '../components/screen';
import type { Layout } from './layout';

/**
 * Where things go in each format. Scenes ask for named regions instead of hard-coding pixels,
 * which is what keeps one scene definition readable in 16:9, 9:16 and 1:1.
 */
export const stage = (L: Layout) => {
  const { width: W, height: H, u } = L;
  /** Main product screen. Landscape: large and centred. Vertical / square: a tall crop under the headline. */
  const screenBox: Box = L.pick(
    { x: 150 * u, y: 96 * u, w: W - 300 * u, h: H - 232 * u },
    { x: 54 * u, y: 600 * u, w: W - 108 * u, h: 880 * u },
    { x: 54 * u, y: 300 * u, w: W - 108 * u, h: 610 * u },
  );
  /** Screen box when a headline sits above it in landscape. */
  const screenBoxLow: Box = L.pick({ x: 210 * u, y: 200 * u, w: W - 420 * u, h: H - 322 * u }, screenBox, screenBox);
  /** Headline anchor (centre point of the headline block). */
  const headline = L.pick({ x: W / 2, y: 104 * u }, { x: W / 2, y: 390 * u }, { x: W / 2, y: 150 * u });
  /** Lower-left plate position (landscape) or the same headline slot elsewhere. */
  const plate = L.pick({ x: 96 * u, y: H - 330 * u }, { x: 54 * u, y: 270 * u }, { x: 54 * u, y: 70 * u });
  /** Caption baseline centre. */
  const caption = L.pick({ x: W / 2, y: H - 46 * u }, { x: W / 2, y: H - 360 * u }, { x: W / 2, y: H - 96 * u });
  return { screenBox, screenBoxLow, headline, plate, caption };
};
