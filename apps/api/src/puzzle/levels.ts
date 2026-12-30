import type { LevelId, LevelRules } from '@tintas/contracts';
import type { Tier } from './word-bank.js';

export interface LevelConfig extends LevelRules {
  /** Rows and columns of the grid, which is square. */
  size: number;
  /** Word difficulties that may show up. */
  tiers: readonly Tier[];
  clue: 'easy' | 'hard';
  /** Share of the cells that come already filled in. */
  prefilled: number;
}

export const LEVEL_IDS = [
  'easy',
  'normal',
  'hard',
  'hardcore',
] as const satisfies readonly LevelId[];

export const LEVELS: Record<LevelId, LevelConfig> = {
  easy: {
    id: 'easy',
    size: 10,
    tiers: [1, 2],
    clue: 'easy',
    prefilled: 0.15,
    feedback: 'live',
    hints: null,
    checks: null,
    showsThemes: true,
  },
  normal: {
    id: 'normal',
    size: 12,
    tiers: [1, 2, 3],
    clue: 'easy',
    prefilled: 0,
    feedback: 'live',
    hints: 5,
    checks: null,
    showsThemes: true,
  },
  hard: {
    id: 'hard',
    size: 13,
    tiers: [1, 2, 3],
    clue: 'hard',
    prefilled: 0,
    feedback: 'on-check',
    hints: 2,
    checks: 3,
    showsThemes: true,
  },
  hardcore: {
    id: 'hardcore',
    size: 15,
    tiers: [2, 3],
    clue: 'hard',
    prefilled: 0,
    feedback: 'never',
    hints: 0,
    checks: 0,
    showsThemes: false,
  },
};
