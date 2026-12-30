import type { Game, GameSummary, LevelRules } from '@tintas/contracts';
import type { games } from '../database/schema.js';
import { wordCells, type Puzzle } from '../puzzle/generator.js';
import { LEVELS } from '../puzzle/levels.js';

export type GameRow = typeof games.$inferSelect;

export const EMPTY = '.';

export function solutionOf(puzzle: Puzzle): string {
  const letters = new Array<string>(puzzle.rows * puzzle.cols).fill(EMPTY);
  for (const word of puzzle.words) {
    wordCells(word, puzzle.cols).forEach((cell, i) => (letters[cell] = word.answer[i]!));
  }
  return letters.join('');
}

export function initialLetters(puzzle: Puzzle): string {
  return withAnswers(EMPTY.repeat(puzzle.rows * puzzle.cols), puzzle, puzzle.prefilled);
}

/** The same letters with the right answer on the given cells. */
function withAnswers(letters: string, puzzle: Puzzle, cells: Iterable<number>): string {
  const solution = solutionOf(puzzle);
  const result = [...letters];
  for (const cell of cells) result[cell] = solution[cell]!;
  return result.join('');
}

/** Positions in `puzzle.words` that the player knows are right. */
function knownWords(row: GameRow): number[] {
  const { puzzle } = row;
  if (row.completedAt) return [...puzzle.words.keys()];
  if (LEVELS[row.level].feedback === 'live') return correctWords(puzzle, row.letters);
  return row.confirmed;
}

export function correctWords(puzzle: Puzzle, letters: string): number[] {
  return [...puzzle.words.keys()].filter((i) => {
    const word = puzzle.words[i]!;
    return wordCells(word, puzzle.cols).every((cell, j) => letters[cell] === word.answer[j]);
  });
}

export function wrongCells(puzzle: Puzzle, letters: string): number[] {
  const solution = solutionOf(puzzle);
  return [...letters].flatMap((letter, cell) =>
    letter !== EMPTY && letter !== solution[cell] ? [cell] : [],
  );
}

export function lockedCells(row: GameRow): number[] {
  const { puzzle } = row;
  const solved = knownWords(row).flatMap((i) => wordCells(puzzle.words[i]!, puzzle.cols));
  return [...new Set([...puzzle.prefilled, ...row.revealed, ...solved])].sort((a, b) => a - b);
}

/** Merges what the player sent: locked cells and cells outside any word never change. */
export function mergeLetters(row: GameRow, sent: string): string {
  const solution = solutionOf(row.puzzle);
  const inside = [...solution].map((letter, cell) => (letter === EMPTY ? EMPTY : sent[cell]!));
  return withAnswers(inside.join(''), row.puzzle, lockedCells(row));
}

const left = (limit: number | null, used: number) =>
  limit === null ? null : Math.max(0, limit - used);

export const hintsLeft = (row: GameRow) => left(LEVELS[row.level].hints, row.revealed.length);
export const checksLeft = (row: GameRow) => left(LEVELS[row.level].checks, row.checksUsed);

export function toGame(row: GameRow): Game {
  const { puzzle } = row;
  const { id, feedback, hints, checks, showsThemes } = LEVELS[row.level];
  const level: LevelRules = { id, feedback, hints, checks, showsThemes };
  const known = new Set(knownWords(row));
  return {
    id: row.id,
    locale: row.locale,
    level,
    themes: row.themes,
    dailyDate: row.dailyDate,
    rows: puzzle.rows,
    cols: puzzle.cols,
    words: puzzle.words.map((word, i) => ({
      number: word.number,
      direction: word.direction,
      row: word.row,
      col: word.col,
      length: word.answer.length,
      clue: word.clue,
      theme: showsThemes || row.completedAt ? word.theme : null,
      solved: known.has(i),
    })),
    letters: row.letters,
    locked: lockedCells(row),
    hintsLeft: hintsLeft(row),
    checksLeft: checksLeft(row),
    elapsedSeconds: row.elapsedSeconds,
    completedAt: row.completedAt?.toISOString() ?? null,
  };
}

export function toSummary(row: GameRow): GameSummary {
  const filled = row.letters.replaceAll(EMPTY, '').length;
  const total = solutionOf(row.puzzle).replaceAll(EMPTY, '').length;
  return {
    id: row.id,
    locale: row.locale,
    level: row.level,
    themes: row.themes,
    dailyDate: row.dailyDate,
    progress: filled / total,
    elapsedSeconds: row.elapsedSeconds,
    completedAt: row.completedAt?.toISOString() ?? null,
  };
}
