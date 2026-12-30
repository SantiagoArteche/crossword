import type { Direction, Locale, ThemeId } from '@tintas/contracts';
import type { WordShape } from './geometry';

export interface ThemeWord extends WordShape {
  theme: ThemeId;
  answer: string;
}

const word = (
  theme: ThemeId,
  answer: string,
  row: number,
  col: number,
  direction: Direction,
): ThemeWord => ({ theme, answer, row, col, direction, length: answer.length });

export interface ThemeCrossword {
  rows: number;
  cols: number;
  words: ThemeWord[];
}

/** The names of the main themes laid out as a crossword of their own. */
export const THEME_CROSSWORD: Record<Locale, ThemeCrossword> = {
  es: {
    rows: 10,
    cols: 12,
    words: [
      word('history', 'HISTORIA', 0, 5, 'down'),
      word('technology', 'TECNOLOGIA', 0, 11, 'down'),
      word('sports', 'DEPORTES', 1, 1, 'down'),
      word('science', 'CIENCIA', 1, 8, 'down'),
      word('film', 'CINE', 1, 8, 'across'),
      word('literature', 'LETRAS', 2, 0, 'across'),
      word('food', 'COCINA', 4, 4, 'across'),
      word('art', 'ARTE', 5, 0, 'across'),
      word('geography', 'GEOGRAFIA', 7, 0, 'across'),
      word('music', 'MUSICA', 9, 6, 'across'),
    ],
  },
  en: {
    rows: 10,
    cols: 12,
    words: [
      word('literature', 'BOOKS', 0, 2, 'down'),
      word('film', 'FILM', 1, 0, 'down'),
      word('food', 'FOOD', 1, 0, 'across'),
      word('history', 'HISTORY', 1, 9, 'down'),
      word('art', 'ART', 2, 7, 'down'),
      word('science', 'SCIENCE', 3, 4, 'down'),
      word('sports', 'SPORTS', 3, 4, 'across'),
      word('music', 'MUSIC', 4, 0, 'across'),
      word('technology', 'TECHNOLOGY', 7, 0, 'across'),
      word('geography', 'GEOGRAPHY', 9, 3, 'across'),
    ],
  },
};

/** The special themes have a crossword apart, since they stay out of the main mix. */
export const SPECIAL_CROSSWORD: Record<Locale, ThemeCrossword> = {
  es: {
    rows: 6,
    cols: 8,
    words: [
      word('vampire-diaries', 'VAMPIROS', 0, 0, 'across'),
      word('harry-potter', 'POTTER', 0, 3, 'down'),
      word('football', 'FUTBOL', 2, 1, 'across'),
      word('martin-cirio', 'CIRIO', 5, 1, 'across'),
    ],
  },
  en: {
    rows: 6,
    cols: 8,
    words: [
      word('vampire-diaries', 'VAMPIRES', 0, 0, 'across'),
      word('harry-potter', 'POTTER', 0, 3, 'down'),
      word('football', 'FOOTBALL', 2, 0, 'across'),
      word('martin-cirio', 'CIRIO', 5, 1, 'across'),
    ],
  },
};
