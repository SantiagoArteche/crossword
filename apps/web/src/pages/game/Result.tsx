import type { Game } from '@tintas/contracts';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { statsQuery } from '../../api/queries';
import { formatClock } from '../../i18n/format';
import { useLocale } from '../../i18n/locale';
import styles from './Result.module.css';

export function Result({ game }: { game: Game }) {
  const { t } = useLocale();
  const { data: stats } = useQuery({ ...statsQuery, refetchOnMount: 'always' });
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => headingRef.current?.focus({ preventScroll: true }), []);

  return (
    <div className={styles.result}>
      <h2 ref={headingRef} tabIndex={-1}>
        {t.game.solved}
      </h2>
      <p>
        {t.game.solvedIn(formatClock(game.elapsedSeconds))}
        {stats && stats.currentStreak > 0 && (
          <>
            {' '}
            <b>
              {stats.currentStreak} {t.streak.days(stats.currentStreak)}.
            </b>
          </>
        )}
      </p>
      <div className={styles.actions}>
        <Link className="button" data-primary to="/">
          {t.game.another}
        </Link>
        <Link className="button" to="/progress">
          {t.game.seeStats}
        </Link>
      </div>
    </div>
  );
}
