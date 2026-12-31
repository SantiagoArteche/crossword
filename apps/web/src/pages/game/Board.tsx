import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { cellsOf } from '../../components/crossword/geometry';
import { placeCell, Sheet } from '../../components/crossword/Sheet';
import { useLocale } from '../../i18n/locale';
import { inkOf, letterColor } from '../../inks/inks';
import styles from './Board.module.css';
import { EMPTY, type GameSession, type GameState } from './game-session';

interface BoardProps {
  session: GameSession;
  state: GameState;
}

export function Board({ session, state }: BoardProps) {
  const { t } = useLocale();
  const { game, letters, cell: activeCell, wrong } = state;
  const isOver = game.completedAt !== null;
  const activeWord = game.words[session.activeWord]!;
  const activeCells = new Set(isOver ? [] : cellsOf(activeWord, game.cols));
  const boardRef = useRef<HTMLDivElement>(null);
  // Words that were already printed when the board appeared do not wait for their turn.
  const [solvedAtStart] = useState(() => game.words.map((word) => word.solved));

  const cells = new Map<number, { number?: number; inks: string[] }>();
  for (const word of game.words) {
    for (const [i, cell] of cellsOf(word, game.cols).entries()) {
      const entry = cells.get(cell) ?? { inks: [] };
      if (i === 0) entry.number = word.number;
      if (word.solved) entry.inks.push(inkOf(word.theme));
      cells.set(cell, entry);
    }
  }
  // However many words there are, printing them all takes about the same time.
  const pace = Math.min(1, 28 / game.words.length);
  const printed = game.words.flatMap((word, id) =>
    word.solved
      ? [
          {
            ...word,
            id,
            ink: inkOf(word.theme),
            order: isOver && !solvedAtStart[id] ? id * pace : 0,
          },
        ]
      : [],
  );
  const locked = new Set(game.locked);

  // Shows the whole board from the start, if it fits.
  useEffect(() => {
    boardRef.current?.scrollIntoView({ block: 'nearest' });
  }, []);

  // Follows the cursor: scrolls to it, and moves the focus if the board already has it.
  useEffect(() => {
    const board = boardRef.current;
    const cell = board?.querySelector<HTMLElement>(`[data-cell="${activeCell}"]`);
    if (!board || !cell) return;
    if (board.contains(document.activeElement)) cell.focus({ preventScroll: true });
    cell.scrollIntoView({ block: 'nearest' });
  }, [activeCell]);

  return (
    <div ref={boardRef} className={styles.board} role="group" aria-label={t.game.board}>
      <Sheet blocked rows={game.rows} cols={game.cols} words={game.words} printed={printed}>
        {[...cells]
          .sort(([a], [b]) => a - b)
          .map(([cell, { number, inks }]) => {
            const letter = letters[cell] === EMPTY ? '' : letters[cell]!;
            const isWrong = wrong.has(cell);
            const isLocked = locked.has(cell);
            const label = [
              t.game.cell(Math.floor(cell / game.cols) + 1, (cell % game.cols) + 1),
              letter || t.game.empty,
              isWrong && t.game.wrong,
              isLocked && t.game.locked,
            ];
            return (
              <button
                key={cell}
                type="button"
                className={styles.cell}
                data-cell={cell}
                data-active={!isOver && cell === activeCell}
                data-in-word={activeCells.has(cell)}
                data-inked={inks.length > 0}
                data-locked={isLocked}
                data-wrong={isWrong}
                tabIndex={cell === activeCell ? 0 : -1}
                aria-label={label.filter(Boolean).join(', ')}
                style={
                  {
                    ...placeCell(cell, game.cols),
                    '--letter': letterColor(inks),
                    '--tint': activeWord.theme ? inkOf(activeWord.theme) : 'var(--line)',
                  } as CSSProperties
                }
                onClick={() => session.select(cell)}
              >
                {number !== undefined && <small>{number}</small>}
                {letter}
              </button>
            );
          })}
      </Sheet>
    </div>
  );
}
