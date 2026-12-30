import type { Stats } from '@tintas/contracts';
import { useQuery } from '@tanstack/react-query';
import type { CSSProperties } from 'react';
import { errorCode } from '../../api/client';
import { statsQuery } from '../../api/queries';
import { Notice } from '../../components/Notice';
import { formatClock } from '../../i18n/format';
import { useLocale } from '../../i18n/locale';
import { INKS } from '../../inks/inks';
import { PlayCalendar } from './PlayCalendar';
import styles from './StatsPage.module.css';

export function StatsPage() {
  const { t } = useLocale();
  const { data: stats, error, refetch } = useQuery(statsQuery);

  if (error) return <Notice message={t.errors[errorCode(error)]} onRetry={() => void refetch()} />;
  if (!stats) return <Notice message={t.common.loading} />;

  const figures: [string, string | number][] = [
    [t.stats.best, stats.bestStreak],
    [t.stats.solved, stats.solved],
    [t.stats.withoutHelp, stats.solvedWithoutHelp],
    [t.stats.dailies, stats.dailiesSolved],
    [t.stats.time, formatClock(stats.totalSeconds)],
  ];

  return (
    <div className={styles.page}>
      <h1>{t.stats.title}</h1>

      <section className={styles.streak}>
        <p className={styles.current}>
          <b>{stats.currentStreak}</b>
          <span>{t.streak.days(stats.currentStreak)}</span>
        </p>
        <div>
          <h2>{t.stats.calendar}</h2>
          <PlayCalendar today={stats.today} days={stats.recentDays} />
        </div>
      </section>

      <dl className={styles.figures}>
        {figures.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <div className={styles.columns}>
        <section>
          <h2>{t.stats.themes}</h2>
          <ThemeBars themes={stats.themes} />
        </section>
        <section>
          <h2>{t.stats.levels}</h2>
          <table className={styles.levels}>
            <thead>
              <tr>
                <th scope="col">{t.stats.level}</th>
                <th scope="col">{t.stats.solved}</th>
                <th scope="col">{t.stats.bestTime}</th>
              </tr>
            </thead>
            <tbody>
              {stats.levels.map(({ level, solved, bestSeconds }) => (
                <tr key={level}>
                  <th scope="row">{t.levels[level].name}</th>
                  <td>{solved}</td>
                  <td>{bestSeconds === null ? '—' : formatClock(bestSeconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}

function ThemeBars({ themes }: { themes: Stats['themes'] }) {
  const { t } = useLocale();
  const most = Math.max(...themes.map(({ words }) => words));
  if (most === 0) return <p className={styles.empty}>{t.stats.empty}</p>;
  return (
    <ul className={styles.bars}>
      {themes.map(({ theme, words }) => (
        <li key={theme}>
          <span>{t.themes[theme]}</span>
          <span
            className={styles.bar}
            style={{ '--share': words / most, background: INKS[theme] } as CSSProperties}
          />
          <b>{words}</b>
        </li>
      ))}
    </ul>
  );
}
