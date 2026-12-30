import type { CSSProperties, ReactNode } from 'react';
import { areaOf, cellsOf, type WordShape } from './geometry';
import styles from './Sheet.module.css';

export interface PrintedWord extends WordShape {
  id: string | number;
  ink: string;
  /** Position in a sequence of words that get printed one after another. */
  order?: number;
}

interface SheetProps {
  rows: number;
  cols: number;
  words: readonly WordShape[];
  printed: readonly PrintedWord[];
  /** Paints the cells without letters, as in a newspaper. */
  blocked?: boolean;
  /** Laid over the paper and the inks, on the same grid. */
  children: ReactNode;
}

/** The paper of a crossword with the inks of its printed words, which mix where they cross. */
export function Sheet({ rows, cols, words, printed, blocked = false, children }: SheetProps) {
  const cells = [...new Set(words.flatMap((word) => cellsOf(word, cols)))];
  return (
    <div className={styles.frame} style={{ '--cols': cols, '--rows': rows } as CSSProperties}>
      <div className={styles.sheet} data-blocked={blocked}>
        {cells.map((cell) => (
          <span key={cell} className={styles.paper} style={placeCell(cell, cols)} />
        ))}
        {printed.map((word) => (
          <span
            key={word.id}
            className={styles.ink}
            data-direction={word.direction}
            style={
              {
                gridArea: areaOf(word),
                '--ink': word.ink,
                '--order': word.order ?? 0,
              } as CSSProperties
            }
          />
        ))}
        {children}
      </div>
    </div>
  );
}

export const placeCell = (cell: number, cols: number): CSSProperties => ({
  gridRow: Math.floor(cell / cols) + 1,
  gridColumn: (cell % cols) + 1,
});
