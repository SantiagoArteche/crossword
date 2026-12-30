import { formatDay } from '../../i18n/format';
import { useLocale } from '../../i18n/locale';
import styles from './PlayCalendar.module.css';

const DAYS = 12 * 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/** One square per day, one column per week, ending today. */
export function PlayCalendar({ today, days }: { today: string; days: readonly string[] }) {
  const { locale, t } = useLocale();
  const end = new Date(`${today}T00:00:00Z`).getTime();
  const played = new Set(days);
  return (
    <ol className={styles.calendar}>
      {Array.from({ length: DAYS }, (_, i) => {
        const day = new Date(end - (DAYS - 1 - i) * DAY_MS).toISOString().slice(0, 10);
        const status = played.has(day) ? t.stats.played : t.stats.notPlayed;
        const label = `${formatDay(day, locale)}: ${status}`;
        return (
          <li key={day} data-played={played.has(day)} data-today={day === today} title={label}>
            <span className="visually-hidden">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
