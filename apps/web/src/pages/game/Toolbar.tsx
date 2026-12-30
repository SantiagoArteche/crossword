import { Link } from 'react-router';
import { describeMix } from '../../i18n/describe-mix';
import { formatClock } from '../../i18n/format';
import { useLocale } from '../../i18n/locale';
import { INKS } from '../../inks/inks';
import type { GameSession, GameState } from './game-session';
import styles from './Toolbar.module.css';

export function Toolbar({ session, state }: { session: GameSession; state: GameState }) {
  const { t } = useLocale();
  const { game, elapsedSeconds, busy } = state;
  const isOver = game.completedAt !== null;
  const title = game.dailyDate ? t.game.daily : describeMix(game.themes, t);

  return (
    <div className={styles.toolbar}>
      <div className={styles.title}>
        <Link to="/" aria-label={t.common.back} className={styles.back}>
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path d="M21 12H5m7-8-8 8 8 8" fill="none" stroke="currentColor" strokeWidth="3" />
          </svg>
        </Link>
        <div>
          <h1>{title}</h1>
          <p>{t.levels[game.level.id].name}</p>
        </div>
      </div>

      <ul className={styles.inks}>
        {game.themes.map((theme) => (
          <li key={theme} style={{ background: INKS[theme] }} title={t.themes[theme]}>
            <span className="visually-hidden">{t.themes[theme]}</span>
          </li>
        ))}
      </ul>

      <p className={styles.clock} role="timer" aria-label={t.game.time}>
        {formatClock(elapsedSeconds)}
      </p>

      {!isOver && game.level.checks !== 0 && (
        <div className={styles.help}>
          <button
            type="button"
            className="button"
            disabled={busy || game.checksLeft === 0}
            onClick={() => void session.check()}
          >
            {t.game.check}
            {game.checksLeft !== null && <small>{t.game.left(game.checksLeft)}</small>}
          </button>
          <button
            type="button"
            className="button"
            disabled={busy || game.hintsLeft === 0}
            onClick={() => void session.hint()}
          >
            {t.game.hint}
            {game.hintsLeft !== null && <small>{t.game.left(game.hintsLeft)}</small>}
          </button>
        </div>
      )}
    </div>
  );
}
