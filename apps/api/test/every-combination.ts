import type { LevelId, Locale, ThemeId } from '@tintas/contracts';
import { describe, expect, it } from 'vitest';
import { generatePuzzle, wordCells, type Puzzle } from '../src/puzzle/generator.js';
import { LEVEL_IDS, LEVELS } from '../src/puzzle/levels.js';
import { THEME_IDS } from '../src/puzzle/themes.js';
import { normalizedWords } from '../src/puzzle/word-bank.js';

/** Every non-empty subset of the themes. */
const COMBINATIONS: ThemeId[][] = Array.from({ length: 2 ** THEME_IDS.length - 1 }, (_, i) =>
  THEME_IDS.filter((_, bit) => (i + 1) & (1 << bit)),
);

function problemsOf(puzzle: Puzzle, themes: readonly ThemeId[], level: LevelId): string[] {
  const problems: string[] = [];
  const letters = new Map<number, string>();
  const uses = new Map<number, number>();

  for (const word of puzzle.words) {
    wordCells(word, puzzle.cols).forEach((cell, i) => {
      const letter = word.answer[i]!;
      if ((letters.get(cell) ?? letter) !== letter) problems.push(`${word.answer} clashes`);
      letters.set(cell, letter);
      uses.set(cell, (uses.get(cell) ?? 0) + 1);
    });
  }

  // Any run of two or more letters has to be a word of the crossword.
  const at = (row: number, col: number) => letters.get(row * puzzle.cols + col) ?? ' ';
  const range = (length: number) => Array.from({ length }, (_, i) => i);
  const lines = [
    ...range(puzzle.rows).map((row) => range(puzzle.cols).map((col) => at(row, col))),
    ...range(puzzle.cols).map((col) => range(puzzle.rows).map((row) => at(row, col))),
  ].map((line) => line.join(''));
  const runs = lines.flatMap((line) => line.split(' ').filter((run) => run.length > 1)).sort();
  const answers = puzzle.words.map((word) => word.answer).sort();
  if (runs.join() !== answers.join()) problems.push('touching letters do not form a word');

  if (new Set(answers).size !== answers.length) problems.push('repeated answer');
  if (!puzzle.words.every((word) => wordCells(word, puzzle.cols).some((c) => uses.get(c) === 2))) {
    problems.push('a word crosses nothing');
  }
  if (new Set(puzzle.words.map((word) => word.theme)).size !== themes.length) {
    problems.push('a theme is missing');
  }
  if (puzzle.words.some((word) => normalizedWords(word.clue).some((w) => answers.includes(w)))) {
    problems.push('a clue gives away another answer');
  }
  if (puzzle.words.length < Math.max(LEVELS[level].words, themes.length) * 0.8) {
    problems.push(`only ${puzzle.words.length} words`);
  }
  if (puzzle.rows > LEVELS[level].rows || puzzle.cols > LEVELS[level].cols) {
    problems.push('the grid is too big');
  }
  return problems;
}

/** One spec file per locale calls this, so that vitest runs them in parallel. */
export function describeEveryCombination(locale: Locale): void {
  describe(`every theme combination (${locale})`, () => {
    it.each(LEVEL_IDS)(
      'lays out a valid %s crossword for each of the 1023 combinations',
      (level) => {
        expect(COMBINATIONS).toHaveLength(1023);
        const failures = COMBINATIONS.flatMap((themes) => {
          const puzzle = generatePuzzle({ locale, themes, level, seed: themes.join() });
          return problemsOf(puzzle, themes, level).map((p) => `${themes.join('+')}: ${p}`);
        });
        expect(failures).toEqual([]);
      },
      120_000,
    );
  });
}
