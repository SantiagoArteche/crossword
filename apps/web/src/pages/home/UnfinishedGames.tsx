import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { gamesQuery } from '../../api/queries';
import { describeMix } from '../../i18n/describe-mix';
import { useLocale } from '../../i18n/locale';
import { INKS } from '../../inks/inks';
import styles from './UnfinishedGames.module.css';

export function UnfinishedGames() {
  const { t } = useLocale();
  const { data: games } = useQuery(gamesQuery);
  const unfinished = games?.filter((game) => !game.completedAt) ?? [];
  if (unfinished.length === 0) return null;

  return (
    <section>
      <h2 className={styles.title}>{t.home.inProgress}</h2>
      <ul className={styles.list}>
        {unfinished.map((game) => (
          <li key={game.id}>
            <Link to={`/games/${game.id}`} className={styles.game}>
              <span className={styles.name}>
                {game.dailyDate ? t.home.daily : describeMix(game.themes, t)}
              </span>
              <span className={styles.detail}>
                {t.levels[game.level].name} · {game.locale.toUpperCase()} ·{' '}
                {t.home.progress(Math.round(game.progress * 100))}
              </span>
              <span className={styles.bar} aria-hidden="true">
                <span
                  style={{
                    width: `${game.progress * 100}%`,
                    background: stripes(game.themes.map((theme) => INKS[theme])),
                  }}
                />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Equal bands of each ink, side by side. */
function stripes(inks: string[]): string {
  const stops = inks.map(
    (ink, i) => `${ink} ${(i / inks.length) * 100}% ${((i + 1) / inks.length) * 100}%`,
  );
  return `linear-gradient(to right, ${stops.join(', ')})`;
}
