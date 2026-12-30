import { expect, it } from 'vitest';
import { MAIN_THEME_IDS, SPECIAL_THEME_IDS } from '../../inks/inks';
import { cellsOf } from './geometry';
import { SPECIAL_CROSSWORD, THEME_CROSSWORD } from './theme-crossword';

it.each([
  ['main', 'es', THEME_CROSSWORD.es, MAIN_THEME_IDS],
  ['main', 'en', THEME_CROSSWORD.en, MAIN_THEME_IDS],
  ['special', 'es', SPECIAL_CROSSWORD.es, SPECIAL_THEME_IDS],
  ['special', 'en', SPECIAL_CROSSWORD.en, SPECIAL_THEME_IDS],
])('the crossword of %s themes in "%s" fits together', (_, __, { rows, cols, words }, themes) => {
  expect(words.map((word) => word.theme).sort()).toEqual([...themes].sort());

  const letters = new Map<number, string>();
  for (const word of words) {
    for (const [i, cell] of cellsOf(word, cols).entries()) {
      expect(cell).toBeLessThan(rows * cols);
      expect(letters.get(cell) ?? word.answer[i]).toBe(word.answer[i]);
      letters.set(cell, word.answer[i]!);
    }
  }
});
