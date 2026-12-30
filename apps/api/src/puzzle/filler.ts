import type { ThemeId } from '@tintas/contracts';
import { LETTERS, type Candidate, type Lexicon, type Shelf } from './lexicon.js';
import type { Slot } from './pattern.js';
import { shuffle, type Rng } from './rng.js';

/** Theme words to compare for each slot. */
const SAMPLE_SIZE = 8;
/** Words to try in a slot before going back to the one before it. */
const TRIES = 8;
/** Below this, going through the options one by one is quicker than letter by letter. */
const FEW_OPTIONS = 60;
/** Dead ends before giving up: starting again with another pattern is quicker. */
const MAX_DEAD_ENDS = 30;

interface SlotState {
  shelf: Shelf;
  cells: readonly number[];
  /** Words that still fit, as a bitmap of the shelf. */
  options: Uint32Array;
  count: number;
  /** The letters that the options have in each position, as bitmaps. Worked out when needed. */
  letters: number[];
  word: Candidate | undefined;
}

interface Place {
  slot: SlotState;
  word: Candidate;
}

/**
 * Fills the slots of a pattern with words that match in every crossing: first as many theme words as
 * it can take, then whatever fits. After each word, the options of the slots around it shrink.
 */
export class Filler {
  private readonly slots: SlotState[];
  /** The slots that go through each cell, with the position of the cell in them. */
  private readonly crossings = new Map<number, [slot: SlotState, position: number][]>();
  /** What to restore when a word is taken back. */
  private readonly history: Pick<SlotState, 'options' | 'count' | 'letters'>[] = [];
  private readonly changed: SlotState[] = [];
  private deadEnds = 0;

  constructor(
    slots: readonly Slot[],
    private readonly lexicon: Lexicon,
    private readonly rng: Rng,
  ) {
    this.slots = slots.map(({ cells }) => {
      const shelf = lexicon.shelf(cells.length)!;
      const count = shelf.words.length;
      return { shelf, cells, options: shelf.fullSet(), count, letters: [], word: undefined };
    });
    for (const slot of this.slots) {
      for (const [position, cell] of slot.cells.entries()) {
        const crossing = this.crossings.get(cell);
        if (crossing) crossing.push([slot, position]);
        else this.crossings.set(cell, [[slot, position]]);
      }
    }
  }

  /** The words of each slot, in order, or nothing if it gave up. Every theme gets some word. */
  fill(themes: readonly ThemeId[]): Candidate[] | undefined {
    if (!this.propagate([...this.slots])) return undefined;
    if (!this.placeEvery(themes)) return undefined;
    this.addThemeWords();
    if (!this.placeRest()) return undefined;
    return this.slots.map((slot) => slot.word!);
  }

  /** Places a word of each theme, starting with the ones that fit in fewer places. */
  private placeEvery(themes: readonly ThemeId[]): boolean {
    const missing = new Set(themes);
    while (missing.size > 0) {
      const places = new Map([...missing].map((theme) => [theme, [] as Place[]]));
      for (const slot of this.slots) {
        if (slot.word) continue;
        for (const word of this.optionsOf(slot)) {
          if (word.theme) places.get(word.theme)?.push({ slot, word });
        }
      }
      const [theme, options] = [...places].reduce((a, b) => (b[1].length < a[1].length ? b : a));
      if (!this.placeBest(shuffle(options, this.rng))) return false;
      missing.delete(theme);
    }
    return true;
  }

  /** Goes on with as many theme words as the grid can take, always of the least used themes. */
  private addThemeWords(): void {
    const uses = new Map<ThemeId | null, number>();
    const usesOf = ({ theme }: Candidate) => uses.get(theme) ?? 0;
    for (const { word } of this.slots) if (word) uses.set(word.theme, usesOf(word) + 1);
    for (const slot of this.longestFirst()) {
      const words = this.optionsOf(slot).filter((word) => word.theme && !word.stale);
      const places = shuffle(words, this.rng)
        .sort((a, b) => usesOf(a) - usesOf(b))
        .map((word) => ({ slot, word }));
      const placed = this.placeBest(places);
      if (placed) uses.set(placed.theme, usesOf(placed) + 1);
    }
  }

  /** The empty slots, roughly by length. */
  private longestFirst(): SlotState[] {
    return this.slots
      .filter((slot) => !slot.word)
      .map((slot) => ({ slot, rank: slot.cells.length + this.rng() * 3 }))
      .sort((a, b) => b.rank - a.rank)
      .map(({ slot }) => slot);
  }

  /** Of the first few, takes the one that leaves the most freedom, if any fits. */
  private placeBest(places: readonly Place[]): Candidate | undefined {
    const fresh = places.filter(({ word }) => !word.stale);
    let best: (Place & { freedom: number }) | undefined;
    for (const { slot, word } of (fresh.length > 0 ? fresh : places).slice(0, SAMPLE_SIZE)) {
      const mark = this.history.length;
      if (this.place(slot, word)) {
        const freedom = this.freedom();
        if (!best || freedom > best.freedom) best = { slot, word, freedom };
      }
      this.undo(slot, mark);
    }
    if (best) this.place(best.slot, best.word);
    return best?.word;
  }

  /** How many ways there are to go on, as a logarithm. */
  private freedom(): number {
    return this.slots.reduce((sum, { word, count }) => sum + (word ? 0 : Math.log(count)), 0);
  }

  /** Depth-first search, from the slot that is hardest to fill. */
  private placeRest(): boolean {
    let hardest: { slot: SlotState; ease: number } | undefined;
    for (const slot of this.slots) {
      if (slot.word) continue;
      const ease = Math.log(slot.count + 0.5) - slot.cells.length / 4;
      if (!hardest || ease < hardest.ease) hardest = { slot, ease };
    }
    if (!hardest) return true;

    const { slot } = hardest;
    const words = this.optionsOf(slot)
      .map((word) => ({ word, rank: this.rng() + (word.theme ? 2 : 0) - (word.stale ? 3 : 0) }))
      .sort((a, b) => b.rank - a.rank)
      .slice(0, TRIES);
    for (const { word } of words) {
      const mark = this.history.length;
      if (this.place(slot, word) && this.placeRest()) return true;
      this.undo(slot, mark);
      if (++this.deadEnds > MAX_DEAD_ENDS) return false;
    }
    return false;
  }

  /** Puts a word in a slot. Returns false if that leaves another slot without options. */
  private place(slot: SlotState, word: Candidate): boolean {
    this.save(slot);
    slot.word = word;
    slot.options = slot.shelf.emptySet();
    slot.count = 1;
    this.toggle(slot, word.answer);
    const banned = [word.answer, ...this.lexicon.rivalsOf(word.answer)];
    return banned.every((answer) => this.ban(answer)) && this.propagate([slot]);
  }

  private ban(answer: string): boolean {
    const id = this.lexicon.idOf(answer);
    for (const slot of this.slots) {
      if (slot.word || slot.cells.length !== answer.length || !hasBit(slot.options, id)) continue;
      this.save(slot);
      this.toggle(slot, answer);
      if (--slot.count === 0) return false;
    }
    return true;
  }

  private toggle(slot: SlotState, answer: string): void {
    const id = this.lexicon.idOf(answer);
    slot.options[id >>> 5]! ^= 1 << (id & 31);
  }

  /** Drops the options that no longer match the slots they cross, and so on until nothing changes. */
  private propagate(pending: SlotState[]): boolean {
    const queued = new Set(pending);
    while (pending.length > 0) {
      const slot = pending.pop()!;
      queued.delete(slot);
      for (const [position, cell] of slot.cells.entries()) {
        for (const [other, otherPosition] of this.crossings.get(cell)!) {
          if (other === slot || other.word) continue;
          const letters = lettersAt(slot, position);
          if ((lettersAt(other, otherPosition) & ~letters) === 0) continue;
          this.save(other);
          keepLetters(other, otherPosition, letters);
          if (other.count === 0) return false;
          if (!queued.has(other)) {
            queued.add(other);
            pending.push(other);
          }
        }
      }
    }
    return true;
  }

  private save(slot: SlotState): void {
    this.history.push({ options: slot.options, count: slot.count, letters: slot.letters });
    this.changed.push(slot);
    slot.options = slot.options.slice();
    slot.letters = [];
  }

  private undo(slot: SlotState, mark: number): void {
    slot.word = undefined;
    while (this.history.length > mark) Object.assign(this.changed.pop()!, this.history.pop());
  }

  private optionsOf({ shelf, options }: SlotState): Candidate[] {
    const words: Candidate[] = [];
    forEachId(options, (id) => words.push(shelf.words[id]!));
    return words;
  }
}

const hasBit = (set: Uint32Array, id: number) => ((set[id >>> 5]! >>> (id & 31)) & 1) === 1;

function lettersAt({ shelf, options, count, letters: known }: SlotState, position: number): number {
  if (known[position] !== undefined) return known[position];
  let letters = 0;
  if (count < FEW_OPTIONS) {
    forEachId(options, (id) => (letters |= shelf.letterAt(id, position)));
  } else {
    for (let letter = 0; letter < LETTERS; letter++) {
      if (overlaps(options, shelf.wordsWith(letter, position))) letters |= 1 << letter;
    }
  }
  known[position] = letters;
  return letters;
}

/** Keeps only the options with one of the letters in a position. */
function keepLetters(slot: SlotState, position: number, letters: number): void {
  const { shelf, options, count } = slot;
  if (count < FEW_OPTIONS) {
    forEachId(options, (id) => {
      if (shelf.letterAt(id, position) & letters) return;
      options[id >>> 5]! ^= 1 << (id & 31);
      slot.count--;
    });
    return;
  }
  const kept = shelf.emptySet();
  for (let letter = 0; letter < LETTERS; letter++) {
    if (!((letters >>> letter) & 1)) continue;
    const words = shelf.wordsWith(letter, position);
    for (let i = 0; i < kept.length; i++) kept[i]! |= words[i]!;
  }
  slot.count = 0;
  for (let i = 0; i < options.length; i++) {
    options[i]! &= kept[i]!;
    slot.count += bitCount(options[i]!);
  }
}

function forEachId(set: Uint32Array, visit: (id: number) => void): void {
  for (let i = 0; i < set.length; i++) {
    for (let bits = set[i]!; bits !== 0; bits &= bits - 1) {
      visit(i * 32 + 31 - Math.clz32(bits & -bits));
    }
  }
}

function overlaps(a: Uint32Array, b: Uint32Array): boolean {
  for (let i = 0; i < a.length; i++) if (a[i]! & b[i]!) return true;
  return false;
}

function bitCount(bits: number): number {
  bits -= (bits >>> 1) & 0x55555555;
  bits = (bits & 0x33333333) + ((bits >>> 2) & 0x33333333);
  return Math.imul((bits + (bits >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}
