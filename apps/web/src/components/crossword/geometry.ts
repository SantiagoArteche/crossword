import type { Direction } from '@tintas/contracts';

export interface WordShape {
  row: number;
  col: number;
  direction: Direction;
  length: number;
}

/** Indexes (`row * cols + col`) of the cells of a word, in order. */
export function cellsOf(word: WordShape, cols: number): number[] {
  const step = word.direction === 'across' ? 1 : cols;
  return Array.from({ length: word.length }, (_, i) => word.row * cols + word.col + i * step);
}

/** CSS `grid-area` that covers a whole word. */
export function areaOf({ row, col, direction, length }: WordShape): string {
  return direction === 'across'
    ? `${row + 1} / ${col + 1} / span 1 / span ${length}`
    : `${row + 1} / ${col + 1} / span ${length} / span 1`;
}
