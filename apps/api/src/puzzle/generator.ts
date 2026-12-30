import type { Direction, LevelId, Locale, ThemeId } from '@tintas/contracts';
import { LEVELS, type LevelConfig } from './levels.js';
import { createRng, shuffle, type Rng } from './rng.js';
import { normalizedWords, WORD_BANK } from './word-bank.js';

export interface PuzzleWord {
  number: number;
  direction: Direction;
  row: number;
  col: number;
  answer: string;
  clue: string;
  theme: ThemeId;
}

export interface Puzzle {
  rows: number;
  cols: number;
  words: PuzzleWord[];
  /** Indexes (`row * cols + col`) of the cells that come already filled in. */
  prefilled: number[];
}

export interface GenerateOptions {
  locale: Locale;
  themes: readonly ThemeId[];
  level: LevelId;
  seed: string;
  /** Recently seen answers, used only as a last resort. */
  avoid?: ReadonlySet<string>;
}

interface Candidate {
  answer: string;
  clue: string;
  clueWords: ReadonlySet<string>;
  theme: ThemeId;
}

interface Placement {
  row: number;
  col: number;
  direction: Direction;
}

type PlacedWord = Candidate & Placement;

interface Layout {
  words: PlacedWord[];
  crossings: number;
}

const MAX_ATTEMPTS = 40;
/** Many themes on a small grid may need more luck to fit at all. */
const LAST_ATTEMPT = 2000;
/** The most interlocked of this many complete layouts wins. */
const GOOD_LAYOUTS = 3;
const SAMPLE_SIZE = 10;

export function generatePuzzle(options: GenerateOptions): Puzzle {
  const { locale, themes, level, seed, avoid } = options;
  const config = LEVELS[level];
  const rng = createRng(seed);
  const target = Math.max(config.words, themes.length);
  const candidates = candidatesFor(locale, themes, config);

  let best: Layout | undefined;
  let complete = 0;
  for (let i = 0; i < (best ? MAX_ATTEMPTS : LAST_ATTEMPT) && complete < GOOD_LAYOUTS; i++) {
    const layout = new LayoutBuilder(config, rng, candidates, avoid).build(themes, target);
    if (new Set(layout.words.map((word) => word.theme)).size < themes.length) continue;
    if (layout.words.length === target) complete++;
    if (!best || isBetter(layout, best)) best = layout;
  }
  if (!best) throw new Error(`Could not lay out a ${level} crossword with ${themes.join(', ')}`);

  return toPuzzle(best.words, config, rng);
}

function isBetter(a: Layout, b: Layout): boolean {
  return a.words.length === b.words.length
    ? a.crossings > b.crossings
    : a.words.length > b.words.length;
}

function candidatesFor(
  locale: Locale,
  themes: readonly ThemeId[],
  { rows, cols, tiers, clue }: LevelConfig,
): Candidate[] {
  const maxLength = Math.max(rows, cols);
  return WORD_BANK[locale]
    .filter(
      (word) =>
        themes.includes(word.theme) && tiers.includes(word.tier) && word.answer.length <= maxLength,
    )
    .map((word) => ({
      answer: word.answer,
      clue: word[clue],
      clueWords: new Set(normalizedWords(word[clue])),
      theme: word.theme,
    }));
}

/** Builds a grid word by word, always crossing one that is already placed. */
class LayoutBuilder {
  private readonly rows: number;
  private readonly cols: number;
  private readonly letters: (string | undefined)[];
  private readonly directions: (Direction | 'both' | undefined)[];
  private readonly placed: PlacedWord[] = [];
  private readonly pools = new Map<ThemeId, Candidate[]>();
  private readonly cellsByLetter = new Map<string, number[]>();
  private crossings = 0;

  constructor(
    config: LevelConfig,
    private readonly rng: Rng,
    candidates: readonly Candidate[],
    avoid: ReadonlySet<string> = new Set(),
  ) {
    this.rows = config.rows;
    this.cols = config.cols;
    this.letters = new Array<string | undefined>(this.rows * this.cols);
    this.directions = new Array<Direction | 'both' | undefined>(this.rows * this.cols);

    const shuffled = shuffle(candidates, rng);
    const ordered = [
      ...shuffled.filter((word) => !avoid.has(word.answer)),
      ...shuffled.filter((word) => avoid.has(word.answer)),
    ];
    for (const word of ordered) {
      const pool = this.pools.get(word.theme);
      if (pool) pool.push(word);
      else this.pools.set(word.theme, [word]);
    }
  }

  build(themes: readonly ThemeId[], target: number): Layout {
    const order = shuffle(themes, this.rng);
    this.placeFirst(order[0]!);

    const counts = new Map(order.map((theme) => [theme, 0]));
    counts.set(order[0]!, 1);
    while (this.placed.length < target) {
      // The theme with the fewest words goes first, so all of them show up evenly.
      const byNeed = [...order].sort((a, b) => counts.get(a)! - counts.get(b)!);
      const theme = byNeed.find((candidate) => this.placeFrom(candidate));
      if (!theme) break;
      counts.set(theme, counts.get(theme)! + 1);
    }
    return { words: this.placed, crossings: this.crossings };
  }

  private placeFirst(theme: ThemeId): void {
    const pool = this.pools.get(theme)!;
    const sample = pool.filter((word) => word.answer.length <= this.cols).slice(0, SAMPLE_SIZE);
    const word = sample.reduce((a, b) => (b.answer.length > a.answer.length ? b : a));
    this.place(word, {
      row: Math.floor(this.rows / 2),
      col: Math.floor((this.cols - word.answer.length) / 2),
      direction: 'across',
    });
  }

  /** Places the best fit from the first batch of candidates that has one, if any. */
  private placeFrom(theme: ThemeId): boolean {
    const pool = this.pools.get(theme)!;
    for (let start = 0; start < pool.length; start += SAMPLE_SIZE) {
      let best: { word: Candidate; placement: Placement; score: number } | undefined;
      for (const word of pool.slice(start, start + SAMPLE_SIZE)) {
        if (this.clashes(word)) continue;
        for (const placement of this.placementsFor(word.answer)) {
          const crossings = this.crossingsAt(word.answer, placement);
          if (crossings === 0) continue;
          const score = crossings * 10 + word.answer.length + this.rng() * 4;
          if (!best || score > best.score) best = { word, placement, score };
        }
      }
      if (best) {
        this.place(best.word, best.placement);
        return true;
      }
    }
    return false;
  }

  /** Whether the word is already there, maybe from another theme, or a clue would name an answer. */
  private clashes(word: Candidate): boolean {
    return this.placed.some(
      (other) =>
        other.answer === word.answer ||
        other.clueWords.has(word.answer) ||
        word.clueWords.has(other.answer),
    );
  }

  private *placementsFor(answer: string): Generator<Placement> {
    for (let i = 0; i < answer.length; i++) {
      for (const cell of this.cellsByLetter.get(answer[i]!) ?? []) {
        const existing = this.directions[cell];
        if (existing === 'both') continue;
        const row = Math.floor(cell / this.cols);
        const col = cell % this.cols;
        yield existing === 'across'
          ? { row: row - i, col, direction: 'down' }
          : { row, col: col - i, direction: 'across' };
      }
    }
  }

  /** Number of crossings of a placement, or 0 when it is not valid. */
  private crossingsAt(answer: string, { row, col, direction }: Placement): number {
    const [dr, dc] = step(direction);
    const endRow = row + dr * (answer.length - 1);
    const endCol = col + dc * (answer.length - 1);
    if (row < 0 || col < 0 || endRow >= this.rows || endCol >= this.cols) return 0;
    if (this.letterAt(row - dr, col - dc) || this.letterAt(endRow + dr, endCol + dc)) return 0;

    let crossings = 0;
    for (let i = 0; i < answer.length; i++) {
      const r = row + dr * i;
      const c = col + dc * i;
      const letter = this.letterAt(r, c);
      if (letter) {
        const existing = this.directions[r * this.cols + c];
        if (letter !== answer[i] || existing === direction || existing === 'both') return 0;
        crossings++;
      } else if (this.letterAt(r + dc, c + dr) || this.letterAt(r - dc, c - dr)) {
        return 0;
      }
    }
    return crossings;
  }

  private letterAt(row: number, col: number): string | undefined {
    if (row < 0 || col < 0 || row >= this.rows || col >= this.cols) return undefined;
    return this.letters[row * this.cols + col];
  }

  private place(word: Candidate, placement: Placement): void {
    for (const [i, cell] of wordCells({ ...placement, answer: word.answer }, this.cols).entries()) {
      const letter = word.answer[i]!;
      if (this.letters[cell]) this.crossings++;
      else this.cellsByLetter.set(letter, [...(this.cellsByLetter.get(letter) ?? []), cell]);
      this.letters[cell] = letter;
      this.directions[cell] = this.directions[cell] ? 'both' : placement.direction;
    }
    this.placed.push({ ...word, ...placement });
    const pool = this.pools.get(word.theme)!;
    pool.splice(pool.indexOf(word), 1);
  }
}

function step(direction: Direction): [number, number] {
  return direction === 'across' ? [0, 1] : [1, 0];
}

/** Indexes of the cells a word takes up, in order. */
export function wordCells(word: Placement & { answer: string }, cols: number): number[] {
  const [dr, dc] = step(word.direction);
  return Array.from(word.answer, (_, i) => (word.row + dr * i) * cols + (word.col + dc * i));
}

/** Trims empty edges, numbers the words and picks the cells that come already filled in. */
function toPuzzle(placed: readonly PlacedWord[], config: LevelConfig, rng: Rng): Puzzle {
  const top = Math.min(...placed.map((word) => word.row));
  const left = Math.min(...placed.map((word) => word.col));
  const ends = placed.map((word) => {
    const [dr, dc] = step(word.direction);
    return [
      word.row + dr * (word.answer.length - 1),
      word.col + dc * (word.answer.length - 1),
    ] as const;
  });
  const rows = Math.max(...ends.map(([row]) => row)) - top + 1;
  const cols = Math.max(...ends.map(([, col]) => col)) - left + 1;

  const starts = placed.map((word) => (word.row - top) * cols + (word.col - left));
  const numbers = new Map(
    [...new Set(starts)].sort((a, b) => a - b).map((cell, i) => [cell, i + 1]),
  );
  const words = placed
    .map(({ answer, clue, theme, direction, row, col }, i): PuzzleWord => ({
      number: numbers.get(starts[i]!)!,
      direction,
      row: row - top,
      col: col - left,
      answer,
      clue,
      theme,
    }))
    .sort((a, b) => a.direction.localeCompare(b.direction) || a.number - b.number);

  const cells = [...new Set(words.flatMap((word) => wordCells(word, cols)))];
  const prefilled = shuffle(cells, rng)
    .slice(0, Math.round(cells.length * config.prefilled))
    .sort((a, b) => a - b);
  return { rows, cols, words, prefilled };
}
