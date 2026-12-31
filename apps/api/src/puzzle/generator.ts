import type { Direction, LevelId, Locale, ThemeId } from '@tintas/contracts';
import { Filler } from './filler.js';
import { LEVELS, type LevelConfig } from './levels.js';
import { Lexicon, type Candidate } from './lexicon.js';
import { drawBlocks, runsOf, type Slot } from './pattern.js';
import { createRng, shuffle, type Rng } from './rng.js';
import { COMMON_WORDS, WORD_BANK } from './word-bank.js';

export interface PuzzleWord {
  number: number;
  direction: Direction;
  row: number;
  col: number;
  answer: string;
  clue: string;
  /** None for the everyday words that fill the gaps. */
  theme: ThemeId | null;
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
  /** How many times to try before settling for the best crossword so far. */
  attempts?: number;
}

/** Rows and columns: enough for a good while, and with cells that are easy to see. */
const SIZE = 9;
const FEWEST_WORDS = 27;
const MOST_WORDS = 30;

const ATTEMPTS = 24;
/** Share of theme words that is good enough to stop trying. */
const ENOUGH = 0.5;
const LAST_ATTEMPT = 1000;

export function generatePuzzle(options: GenerateOptions): Puzzle {
  const { locale, themes, level, seed, avoid, attempts = ATTEMPTS } = options;
  const { prefilled } = LEVELS[level];
  const rng = createRng(seed);
  const lexicon = new Lexicon(candidatesFor(locale, themes, LEVELS[level], rng, avoid));

  // The one with the most theme words wins.
  let best: { slots: Slot[]; words: Candidate[]; themed: number } | undefined;
  for (let i = 0; i < attempts || (!best && i < LAST_ATTEMPT); i++) {
    const blocks = drawBlocks(SIZE, rng);
    if (!blocks) continue;
    const slots = runsOf(blocks, SIZE).filter(({ cells }) => cells.length > 1);
    if (slots.length < FEWEST_WORDS || slots.length > MOST_WORDS) continue;
    if (!slots.every(({ cells }) => lexicon.shelf(cells.length))) continue;
    const words = new Filler(slots, lexicon, rng).fill(themes);
    if (!words) continue;
    const themed = words.filter(({ theme }) => theme).length;
    if (!best || themed > best.themed) best = { slots, words, themed };
    if (themed >= words.length * ENOUGH) break;
  }
  if (!best) throw new Error(`Could not lay out a ${level} crossword with ${themes.join(', ')}`);

  return toPuzzle(best.slots, best.words, prefilled, rng);
}

/** One word per answer: of a theme if there is one, or else an everyday one. */
function candidatesFor(
  locale: Locale,
  themes: readonly ThemeId[],
  { tiers, clue }: LevelConfig,
  rng: Rng,
  avoid: ReadonlySet<string> = new Set(),
): Candidate[] {
  const themed = WORD_BANK[locale].filter(
    (word) => themes.includes(word.theme) && tiers.includes(word.tier),
  );
  const common = COMMON_WORDS[locale].filter((word) => word.tier <= Math.max(...tiers));
  const byAnswer = new Map<string, Candidate>();
  for (const word of [...common, ...shuffle(themed, rng)]) {
    const { answer, theme } = word;
    byAnswer.set(answer, { answer, clue: word[clue], theme, stale: avoid.has(answer) });
  }
  return [...byAnswer.values()];
}

/** Indexes of the cells a word takes up, in order. */
export function wordCells(
  { row, col, direction, answer }: Pick<PuzzleWord, 'row' | 'col' | 'direction' | 'answer'>,
  cols: number,
): number[] {
  const step = direction === 'across' ? 1 : cols;
  return Array.from(answer, (_, i) => row * cols + col + step * i);
}

/** Numbers the words and picks the cells that come already filled in. */
function toPuzzle(
  slots: readonly Slot[],
  candidates: readonly Candidate[],
  prefilled: number,
  rng: Rng,
): Puzzle {
  const starts = [...new Set(slots.map(({ cells }) => cells[0]!))].sort((a, b) => a - b);
  const words = slots
    .map(({ direction, row, col, cells }, i): PuzzleWord => {
      const { answer, clue, theme } = candidates[i]!;
      return { number: starts.indexOf(cells[0]!) + 1, direction, row, col, answer, clue, theme };
    })
    .sort((a, b) => a.direction.localeCompare(b.direction) || a.number - b.number);

  const cells = [...new Set(slots.flatMap((slot) => slot.cells))];
  return {
    rows: SIZE,
    cols: SIZE,
    words,
    prefilled: shuffle(cells, rng)
      .slice(0, Math.round(cells.length * prefilled))
      .sort((a, b) => a - b),
  };
}
