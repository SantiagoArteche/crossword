/** HTTP contract between `@tintas/api` and `@tintas/web`. */

export interface HealthResponse {
  status: 'ok';
}

export type Locale = 'es' | 'en';

export type ThemeId =
  | 'music'
  | 'history'
  | 'geography'
  | 'sports'
  | 'science'
  | 'art'
  | 'film'
  | 'literature'
  | 'food'
  | 'technology';

export type LevelId = 'easy' | 'normal' | 'hard' | 'hardcore';

export type Direction = 'across' | 'down';

/**
 * When the player finds out that a word is right:
 * - `live`: as soon as it is complete.
 * - `on-check`: only by spending a check.
 * - `never`: not until the whole crossword is solved.
 */
export type Feedback = 'live' | 'on-check' | 'never';

export interface LevelRules {
  id: LevelId;
  feedback: Feedback;
  /** `null` means unlimited. */
  hints: number | null;
  /** `null` means unlimited. */
  checks: number | null;
  /** Whether each clue shows the theme it belongs to. */
  showsThemes: boolean;
}
