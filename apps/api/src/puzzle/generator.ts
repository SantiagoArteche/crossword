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
  /** Layouts to choose from. */
  attempts?: number;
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
  /** Cells with a letter. */
  filled: number;
}

/** The fullest of this many layouts wins. */
const ATTEMPTS = 12;
/** Many themes on a small grid may need more luck to fit at all. */
const LAST_ATTEMPT = 2000;
const SAMPLE_SIZE = 10;

/** Rows and columns of the grid. More than a dozen themes need extra room on the easy level. */
export function gridSize(level: LevelId, themes: number): number {
  return Math.max(LEVELS[level].size, themes - 2);
}

export function generatePuzzle(options: GenerateOptions): Puzzle {
  const { locale, themes, level, seed, avoid, attempts = ATTEMPTS } = options;
  const config = { ...LEVELS[level], size: gridSize(level, themes.length) };
  const rng = createRng(seed);
  const candidates = candidatesFor(locale, themes, config);

  let best: Layout | undefined;
  for (let i = 0; i < (best ? attempts : LAST_ATTEMPT); i++) {
    const layout = new LayoutBuilder(config, rng, candidates, avoid).build(themes);
    if (new Set(layout.words.map((word) => word.theme)).size < themes.length) continue;
    if (!best || layout.filled > best.filled) best = layout;
  }
  if (!best) throw new Error(`Could not lay out a ${level} crossword with ${themes.join(', ')}`);

  return toPuzzle(best.words, config, rng);
}

function candidatesFor(
  locale: Locale,
  themes: readonly ThemeId[],
  { size, tiers, clue }: LevelConfig,
): Candidate[] {
  return WORD_BANK[locale]
    .filter(
      (word) =>
        themes.includes(word.theme) && tiers.includes(word.tier) && word.answer.length <= size,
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

  constructor(
    config: LevelConfig,
    private readonly rng: Rng,
    candidates: readonly Candidate[],
    avoid: ReadonlySet<string> = new Set(),
  ) {
    this.rows = config.size;
    this.cols = config.size;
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

  /** Adds words until no more fit. */
  build(themes: readonly ThemeId[]): Layout {
    const order = shuffle(themes, this.rng);
    this.placeFirst(order[0]!);

    const counts = new Map(order.map((theme) => [theme, 0]));
    counts.set(order[0]!, 1);
    for (;;) {
      // The theme with the fewest words goes first, so all of them show up evenly.
      const byNeed = [...counts.keys()].sort((a, b) => counts.get(a)! - counts.get(b)!);
      const theme = byNeed.find((candidate) => {
        if (this.placeFrom(candidate)) return true;
        // Trying again after every other word is slow and seldom works.
        if (counts.get(candidate)! > 0) counts.delete(candidate);
        return false;
      });
      if (!theme) break;
      counts.set(theme, counts.get(theme)! + 1);
    }
    return { words: this.placed, filled: this.letters.filter(Boolean).length };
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

  /** Every way to cross a placed word without leaving the grid. */
  private placementsFor(answer: string): Placement[] {
    const placements: Placement[] = [];
    for (let i = 0; i < answer.length; i++) {
      for (const cell of this.cellsByLetter.get(answer[i]!) ?? []) {
        const existing = this.directions[cell];
        if (existing === 'both') continue;
        const row = Math.floor(cell / this.cols);
        const col = cell % this.cols;
        const down = existing === 'across';
        const start = (down ? row : col) - i;
        if (start < 0 || start + answer.length > (down ? this.rows : this.cols)) continue;
        placements.push(
          down ? { row: start, col, direction: 'down' } : { row, col: start, direction: 'across' },
        );
      }
    }
    return placements;
  }

  /** Number of crossings of a placement, or 0 when it is not valid. */
  private crossingsAt(answer: string, { row, col, direction }: Placement): number {
    const [dr, dc] = step(direction);
    const endRow = row + dr * (answer.length - 1);
    const endCol = col + dc * (answer.length - 1);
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
      if (!this.letters[cell])
        this.cellsByLetter.set(letter, [...(this.cellsByLetter.get(letter) ?? []), cell]);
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

function extent(values: readonly number[]): [number, number] {
  return [Math.min(...values), Math.max(...values)];
}

/** Trims the grid to the smallest square, numbers the words and picks the cells that come already filled in. */
function toPuzzle(placed: readonly PlacedWord[], config: LevelConfig, rng: Rng): Puzzle {
  const ends = placed.map((word) => {
    const [dr, dc] = step(word.direction);
    const last = word.answer.length - 1;
    return { row: word.row + dr * last, col: word.col + dc * last };
  });
  const [firstRow, lastRow] = extent([...placed, ...ends].map(({ row }) => row));
  const [firstCol, lastCol] = extent([...placed, ...ends].map(({ col }) => col));
  const size = Math.max(lastRow - firstRow, lastCol - firstCol) + 1;
  // The shorter side is centred.
  const top = firstRow - Math.floor((size - (lastRow - firstRow + 1)) / 2);
  const left = firstCol - Math.floor((size - (lastCol - firstCol + 1)) / 2);

  const starts = placed.map((word) => (word.row - top) * size + (word.col - left));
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

  const cells = [...new Set(words.flatMap((word) => wordCells(word, size)))];
  const prefilled = shuffle(cells, rng)
    .slice(0, Math.round(cells.length * config.prefilled))
    .sort((a, b) => a - b);
  return { rows: size, cols: size, words, prefilled };
}
