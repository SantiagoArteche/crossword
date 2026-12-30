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

export type ErrorCode =
  | 'INVALID_INPUT'
  | 'UNAUTHENTICATED'
  | 'INVALID_CREDENTIALS'
  | 'EMAIL_TAKEN'
  | 'NOT_FOUND'
  | 'TOO_MANY_REQUESTS'
  | 'INTERNAL';

/** Body of every non-2xx response. The client turns the code into a message. */
export interface ApiError {
  code: ErrorCode;
}

export interface User {
  id: string;
  email: string;
  username: string;
  timezone: string;
}

export interface LoginRequest {
  email: string;
  password: string;
  /** IANA name. It decides when a new day starts for the player's streak. */
  timezone: string;
}

export interface RegisterRequest extends LoginRequest {
  username: string;
}

export interface UpdateUserRequest {
  timezone: string;
}
