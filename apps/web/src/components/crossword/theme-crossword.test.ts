import { expect, it } from 'vitest';
import { THEME_IDS } from '../../inks/inks';
import { cellsOf } from './geometry';
import { THEME_CROSSWORD } from './theme-crossword';

it.each(['es', 'en'] as const)('the crossword of themes in "%s" fits together', (locale) => {
  const { rows, cols, words } = THEME_CROSSWORD[locale];
  expect(words.map((word) => word.theme).sort()).toEqual([...THEME_IDS].sort());

  const letters = new Map<number, string>();
  for (const word of words) {
    for (const [i, cell] of cellsOf(word, cols).entries()) {
      expect(cell).toBeLessThan(rows * cols);
      expect(letters.get(cell) ?? word.answer[i]).toBe(word.answer[i]);
      letters.set(cell, word.answer[i]!);
    }
  }
});
