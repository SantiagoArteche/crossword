import type { ThemeId } from '@tintas/contracts';

export const THEME_IDS = [
  'music',
  'history',
  'geography',
  'sports',
  'science',
  'art',
  'film',
  'literature',
  'food',
  'technology',
] as const satisfies readonly ThemeId[];
