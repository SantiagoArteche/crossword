import { useQuery } from '@tanstack/react-query';
import { statsQuery } from '../../api/queries';
import { formatDay } from '../../i18n/format';
import { useLocale } from '../../i18n/locale';
import styles from './StreakStrip.module.css';

const DAY_MS = 24 * 60 * 60 * 1000;

function lastWeek(today: string): string[] {
  const end = new Date(`${today}T00:00:00Z`).getTime();
  return Array.from({ length: 7 }, (_, i) =>
    new Date(end - (6 - i) * DAY_MS).toISOString().slice(0, 10),
  );
}

export function StreakStrip() {
  const { locale, t } = useLocale();
  const { data: stats } = useQuery(statsQuery);
  if (!stats) return null;

  const { currentStreak, today } = stats;
  const played = new Set(stats.recentDays);
  const advice = played.has(today)
    ? t.streak.done
    : currentStreak > 0
      ? t.streak.keep
      : t.streak.start;

  return (
    <section className={styles.streak} aria-label={t.streak.label}>
      <p className={styles.count}>
        <b>{currentStreak}</b> {t.streak.days(currentStreak)}
      </p>
      <ol className={styles.week}>
        {lastWeek(today).map((day) => (
          <li key={day} data-played={played.has(day)} data-today={day === today}>
            <span className="visually-hidden">
              {formatDay(day, locale)}: {played.has(day) ? t.stats.played : t.stats.notPlayed}
            </span>
          </li>
        ))}
      </ol>
      <p className={styles.advice}>{advice}</p>
    </section>
  );
}
