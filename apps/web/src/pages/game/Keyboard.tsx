import type { Locale } from '@tintas/contracts';
import { useLocale } from '../../i18n/locale';
import type { GameSession } from './game-session';
import styles from './Keyboard.module.css';

const ROWS: Record<Locale, string[]> = {
  es: ['QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM'],
  en: ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'],
};

/** Shown on touch devices only, where the system keyboard would cover the grid. */
export function Keyboard({ session, locale }: { session: GameSession; locale: Locale }) {
  const { t } = useLocale();
  return (
    <div className={styles.keyboard}>
      {ROWS[locale].map((row, index) => (
        <div key={row} className={styles.row}>
          {[...row].map((letter) => (
            <button key={letter} type="button" onClick={() => session.type(letter)}>
              {letter}
            </button>
          ))}
          {index === 2 && (
            <button
              type="button"
              className={styles.erase}
              aria-label={t.game.erase}
              onClick={() => session.erase()}
            >
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path
                  d="M8 5h14v14H8l-6-7zm3 4 6 6m0-6-6 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                />
              </svg>
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
