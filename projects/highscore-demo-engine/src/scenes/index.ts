import type React from 'react';
import type { SceneType, VideoConfig } from '../config/schema';
import type { SceneProps } from '../lib/context';
import { sequence } from '../lib/captures';
import { Finale, finaleSfx } from './Finale';
import { Gamify, gamifySfx } from './Gamify';
import { Measure, measureSfx } from './Measure';
import { OneSource, oneSourceSfx } from './OneSource';
import { Operations, operationsModules, operationsSfx } from './Operations';
import { Problem, problemSfx } from './Problem';
import { Rewards, rewardsSfx } from './Rewards';
import type { SfxCue } from './types';

/**
 * Scene library. To add a scene type: build the component, export its sfx cue function,
 * register both here and add the type name to SCENE_TYPES in config/schema.ts.
 */
export const SCENES: Record<SceneType, { component: React.FC<SceneProps>; sfx: (durationSec: number, config: VideoConfig) => SfxCue[] }> = {
  problem: { component: Problem, sfx: (d) => problemSfx(d) },
  oneSource: { component: OneSource, sfx: (d) => oneSourceSfx(d) },
  measure: { component: Measure, sfx: (d) => measureSfx(d) },
  gamify: { component: Gamify, sfx: (d, c) => gamifySfx(d, Math.max(1, c.featured.arenaGames.filter((id) => !!sequence(id)).length)) },
  rewards: { component: Rewards, sfx: (d) => rewardsSfx(d) },
  operations: { component: Operations, sfx: (d, c) => operationsSfx(d, operationsModules(c.featured.modules).length) },
  finale: { component: Finale, sfx: (d) => finaleSfx(d) },
};
