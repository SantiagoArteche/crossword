import type { LevelId, Locale, ThemeId } from '@tintas/contracts';
import { describe, expect, it } from 'vitest';
import { generatePuzzle, wordCells, type Puzzle } from '../src/puzzle/generator.js';
import { LEVEL_IDS, LEVELS } from '../src/puzzle/levels.js';
import { MAIN_THEME_IDS, SPECIAL_THEME_IDS } from '../src/puzzle/themes.js';
import { normalizedWords } from '../src/puzzle/word-bank.js';

/** Fewest words that make a decent crossword. */
const MIN_WORDS: Record<LevelId, number> = { easy: 22, normal: 30, hard: 44, hardcore: 60 };

/** Every non-empty subset of the themes. */
const combinationsOf = (themes: readonly ThemeId[]): ThemeId[][] =>
  Array.from({ length: 2 ** themes.length - 1 }, (_, i) =>
    themes.filter((_, bit) => (i + 1) & (1 << bit)),
  );

const MAIN_COMBINATIONS = combinationsOf(MAIN_THEME_IDS);

/** Every mix of special themes, alone, with each main theme and with all of them. */
const SPECIAL_COMBINATIONS = combinationsOf(SPECIAL_THEME_IDS).flatMap((special) => [
  special,
  ...MAIN_THEME_IDS.map((theme) => [theme, ...special]),
  [...MAIN_THEME_IDS, ...special],
]);

function failuresIn(combinations: ThemeId[][], locale: Locale, level: LevelId): string[] {
  return combinations.flatMap((themes) => {
    const puzzle = generatePuzzle({
      locale,
      themes,
      level,
      seed: themes.join(),
      attempts: 1, // Fewer than in a real game, to be strict and quick.
    });
    return problemsOf(puzzle, themes, level).map((p) => `${themes.join('+')}: ${p}`);
  });
}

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
  if (new Set(puzzle.words.flatMap((word) => word.theme ?? [])).size !== themes.length) {
    problems.push('a theme is missing');
  }
  if (puzzle.words.some((word) => normalizedWords(word.clue).some((w) => answers.includes(w)))) {
    problems.push('a clue gives away another answer');
  }
  if (puzzle.words.length < MIN_WORDS[level]) {
    problems.push(`only ${puzzle.words.length} words`);
  }
  if (puzzle.rows !== puzzle.cols) problems.push('the grid is not square');
  if (puzzle.rows > LEVELS[level].size) problems.push('the grid is too big');
  return problems;
}

/**
 * The smallest grid is the hardest to fit the themes in, so it gets every combination. The bigger
 * ones take longer and get one in seven, unless `npm run test:full` asks for them all.
 */
const SHARE = process.env.TEST_FULL ? 1 : 7;
const sampleFor = (level: LevelId, combinations: ThemeId[][]) =>
  level === 'easy'
    ? combinations
    : combinations.filter((_, i) => i % SHARE === LEVEL_IDS.indexOf(level) % SHARE);

/** One spec file per locale calls this, so that vitest runs them in parallel. */
export function describeEveryCombination(locale: Locale): void {
  describe(`every theme combination (${locale})`, () => {
    it.each(LEVEL_IDS)(
      'lays out valid %s crosswords with the main themes',
      (level) => {
        expect(MAIN_COMBINATIONS).toHaveLength(1023);
        expect(failuresIn(sampleFor(level, MAIN_COMBINATIONS), locale, level)).toEqual([]);
      },
      1_800_000,
    );

    it.each(LEVEL_IDS)(
      'lays out valid %s crosswords with the special themes',
      (level) => {
        expect(failuresIn(sampleFor(level, SPECIAL_COMBINATIONS), locale, level)).toEqual([]);
      },
      1_800_000,
    );
  });
}
