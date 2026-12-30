/** HTTP contract between `@tintas/api` and `@tintas/web`. */

export interface HealthResponse {
  status: 'ok';
}

export type Locale = 'es' | 'en';

/** The themes of the main mix and of the crossword of the day. */
export type MainThemeId =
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

/** Themes for fans: they only show up when the player picks them. */
export type SpecialThemeId = 'martin-cirio' | 'vampire-diaries' | 'harry-potter' | 'football';

export type ThemeId = MainThemeId | SpecialThemeId;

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
  | 'NO_HINTS_LEFT'
  | 'NO_CHECKS_LEFT'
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

export interface GameWord {
  /** Classic crossword number, shared by the across and down words that start on a cell. */
  number: number;
  direction: Direction;
  row: number;
  col: number;
  length: number;
  clue: string;
  /** `null` for everyday words, and while the level keeps it hidden. */
  theme: ThemeId | null;
  /** Confirmed as right, as far as the level lets the player know. */
  solved: boolean;
}

export interface Game {
  id: string;
  locale: Locale;
  level: LevelRules;
  themes: ThemeId[];
  /** Local date (`YYYY-MM-DD`) when this is a crossword of the day. */
  dailyDate: string | null;
  rows: number;
  cols: number;
  words: GameWord[];
  /** One character per cell, row by row. Empty cells and cells outside any word are `.`. */
  letters: string;
  /** Indexes in `letters` that cannot change: given, revealed or part of a solved word. */
  locked: number[];
  /** `null` means unlimited. */
  hintsLeft: number | null;
  /** `null` means unlimited. */
  checksLeft: number | null;
  elapsedSeconds: number;
  completedAt: string | null;
}

export interface GameSummary {
  id: string;
  locale: Locale;
  level: LevelId;
  themes: ThemeId[];
  dailyDate: string | null;
  /** Share of cells with a letter, from 0 to 1. */
  progress: number;
  elapsedSeconds: number;
  completedAt: string | null;
}

export interface DailyGameRequest {
  locale: Locale;
  level: LevelId;
}

export interface CreateGameRequest extends DailyGameRequest {
  /** One or more themes, without repeats. */
  themes: ThemeId[];
}

/** What the player has on the grid. Every action sends it, so nothing typed is ever lost. */
export interface SaveGameRequest {
  letters: string;
  elapsedSeconds: number;
}

export interface HintRequest extends SaveGameRequest {
  /** Index in `letters` of the cell to reveal. */
  cell: number;
}

export interface CheckResponse {
  game: Game;
  /** Cells whose letter is wrong. */
  wrong: number[];
}

export interface Stats {
  /** Today in the player's timezone (`YYYY-MM-DD`). */
  today: string;
  /** Days in a row, counting today or up to yesterday if today has no moves yet. */
  currentStreak: number;
  bestStreak: number;
  /** Every day of the last 12 weeks with at least one move, oldest first. */
  recentDays: string[];
  solved: number;
  solvedWithoutHelp: number;
  dailiesSolved: number;
  totalSeconds: number;
  levels: { level: LevelId; solved: number; bestSeconds: number | null }[];
  /** Words solved per theme. */
  themes: { theme: ThemeId; words: number }[];
}
