import type { ThemeId } from '@tintas/contracts';
import { normalizedWords } from './word-bank.js';

/** A word that may go in the crossword, with the clue it would have. */
export interface Candidate {
  answer: string;
  clue: string;
  /** None for the everyday words that fill the gaps. */
  theme: ThemeId | null;
  /** Seen recently: only used when nothing else fits. */
  stale: boolean;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÑ';
export const LETTERS = ALPHABET.length;

/** Words of one length. Sets of them are bitmaps, which makes it quick to find the ones that fit. */
export class Shelf {
  /** The letter of each word in each position, as a bitmap with only that letter. */
  private readonly letters: Uint32Array;
  /** The words with each letter in each position. */
  private readonly withLetter: Uint32Array[];

  constructor(
    readonly words: readonly Candidate[],
    private readonly length: number,
  ) {
    this.letters = new Uint32Array(words.length * length);
    this.withLetter = Array.from({ length: length * LETTERS }, () => this.emptySet());
    for (const [id, { answer }] of words.entries()) {
      for (let position = 0; position < length; position++) {
        const letter = ALPHABET.indexOf(answer[position]!);
        this.letters[id * length + position] = 1 << letter;
        this.wordsWith(letter, position)[id >>> 5]! |= 1 << (id & 31);
      }
    }
  }

  letterAt(id: number, position: number): number {
    return this.letters[id * this.length + position]!;
  }

  wordsWith(letter: number, position: number): Uint32Array {
    return this.withLetter[position * LETTERS + letter]!;
  }

  emptySet(): Uint32Array {
    return new Uint32Array(Math.ceil(this.words.length / 32));
  }

  fullSet(): Uint32Array {
    const set = this.emptySet().fill(0xffffffff);
    if (this.words.length % 32 > 0) set[set.length - 1] = 2 ** (this.words.length % 32) - 1;
    return set;
  }
}

/** The candidates by length, each answer once. */
export class Lexicon {
  private readonly shelves = new Map<number, Shelf>();
  /**
   * Answers that never share a crossword with another: the ones its clue names, the ones whose
   * clue names it, and its plural or singular.
   */
  private readonly rivals = new Map<string, string[]>();
  private readonly ids = new Map<string, number>();

  constructor(candidates: readonly Candidate[]) {
    const byLength = new Map<number, Candidate[]>();
    for (const word of candidates) {
      const words = byLength.get(word.answer.length) ?? [];
      this.ids.set(word.answer, words.length);
      words.push(word);
      byLength.set(word.answer.length, words);
    }
    for (const [length, words] of byLength) this.shelves.set(length, new Shelf(words, length));
    for (const { answer, clue } of candidates) {
      for (const rival of [...normalizedWords(clue), `${answer}S`, `${answer}ES`]) {
        if (!this.ids.has(rival)) continue;
        this.addRival(answer, rival);
        this.addRival(rival, answer);
      }
    }
  }

  shelf(length: number): Shelf | undefined {
    return this.shelves.get(length);
  }

  idOf(answer: string): number {
    return this.ids.get(answer)!;
  }

  rivalsOf(answer: string): readonly string[] {
    return this.rivals.get(answer) ?? [];
  }

  private addRival(answer: string, rival: string): void {
    const rivals = this.rivals.get(answer);
    if (rivals) rivals.push(rival);
    else this.rivals.set(answer, [rival]);
  }
}
