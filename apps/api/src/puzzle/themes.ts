import type { MainThemeId, SpecialThemeId, ThemeId } from '@tintas/contracts';

export const MAIN_THEME_IDS = [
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
] as const satisfies readonly MainThemeId[];

export const SPECIAL_THEME_IDS = [
  'martin-cirio',
  'vampire-diaries',
  'harry-potter',
  'football',
] as const satisfies readonly SpecialThemeId[];

export const THEME_IDS: readonly ThemeId[] = [...MAIN_THEME_IDS, ...SPECIAL_THEME_IDS];
