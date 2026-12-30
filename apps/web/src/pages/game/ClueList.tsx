import type { Direction } from '@tintas/contracts';
import { useEffect, useRef, type CSSProperties } from 'react';
import { useLocale } from '../../i18n/locale';
import { INKS } from '../../inks/inks';
import styles from './ClueList.module.css';
import type { GameSession, GameState } from './game-session';

interface ClueListProps {
  session: GameSession;
  state: GameState;
  direction: Direction;
}

export function ClueList({ session, state, direction }: ClueListProps) {
  const { t } = useLocale();
  const { game } = state;
  const active = game.completedAt ? undefined : session.activeWord;
  const listRef = useRef<HTMLOListElement>(null);

  // Scrolls the list only, never the page.
  useEffect(() => {
    const list = listRef.current;
    const item = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!list || !item || list.scrollHeight <= list.clientHeight) return;
    const top = item.offsetTop - list.offsetTop;
    if (top < list.scrollTop || top + item.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTo({ top: top - list.clientHeight / 3 });
    }
  }, [active]);

  return (
    <section className={styles.section}>
      <h2>{t.game[direction]}</h2>
      <ol ref={listRef} className={styles.list} lang={game.locale}>
        {game.words.map((word, index) => {
          if (word.direction !== direction) return null;
          return (
            <li key={index}>
              <button
                type="button"
                className={styles.clue}
                data-solved={word.solved && !game.completedAt}
                aria-current={index === active}
                style={{ '--ink': word.theme ? INKS[word.theme] : 'var(--line)' } as CSSProperties}
                onClick={() => session.goToWord(index)}
              >
                <b>{word.number}</b>
                <span>
                  {word.clue}{' '}
                  <small aria-label={t.game.letters(word.length)}>({word.length})</small>
                  {word.solved && <span className="visually-hidden">, {t.game.solvedWord}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
