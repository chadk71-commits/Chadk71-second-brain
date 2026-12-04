import flagship from '../../configs/flagship-60.json';
import { parseConfig, type VideoConfig } from './schema';

/**
 * Videos listed in Remotion Studio. In the Remotion (webpack) bundle every JSON file in /configs is
 * picked up automatically; elsewhere (tests, the Demo Studio) only the flagship is guaranteed, and
 * other configs are read from disk and passed in as props.
 */
declare const require: { context?: (dir: string, deep: boolean, match: RegExp) => { keys: () => string[]; (key: string): unknown } };

const loadAll = (): unknown[] => {
  try {
    if (typeof require !== 'undefined' && typeof require.context === 'function') {
      const ctx = require.context('../../configs', false, /\.json$/);
      return ctx.keys().map((k) => ctx(k));
    }
  } catch {
    /* not webpack */
  }
  return [flagship];
};

export const CONFIGS: Record<string, VideoConfig> = Object.fromEntries(
  loadAll()
    .map((c) => parseConfig((c as { default?: unknown }).default ?? c))
    .map((c) => [c.id, c]),
);
if (!CONFIGS['flagship-60']) CONFIGS['flagship-60'] = parseConfig(flagship);
