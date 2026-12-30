import type { LevelId } from '@tintas/contracts';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api, errorCode } from '../../api/client';
import { gamesQuery } from '../../api/queries';
import { formatClock } from '../../i18n/format';
import { useLocale } from '../../i18n/locale';
import { INKS, MAIN_THEME_IDS } from '../../inks/inks';
import styles from './DailyCard.module.css';

export function DailyCard({ level }: { level: LevelId }) {
  const { locale, t } = useLocale();
  const navigate = useNavigate();
  const { data: games } = useQuery(gamesQuery);
  const open = useMutation({
    mutationFn: () => api.openDaily({ locale, level }),
    onSuccess: (game) => navigate(`/games/${game.id}`),
  });

  const started = games?.find(
    (game) => game.dailyDate && game.locale === locale && game.level === level,
  );
  const action = started?.completedAt
    ? t.home.dailySee
    : started
      ? t.home.dailyContinue
      : t.home.dailyOpen;

  return (
    <section className={styles.daily}>
      <div className={styles.inks} aria-hidden="true">
        {MAIN_THEME_IDS.map((theme) => (
          <span key={theme} style={{ background: INKS[theme] }} />
        ))}
      </div>
      <h2>{t.home.daily}</h2>
      <p>
        {started?.completedAt
          ? t.home.dailySolved(formatClock(started.elapsedSeconds))
          : t.home.dailyDetail}
      </p>
      <button
        type="button"
        className="button"
        disabled={open.isPending}
        onClick={() => open.mutate()}
      >
        {action} · {t.levels[level].name}
      </button>
      {open.error && <p role="alert">{t.errors[errorCode(open.error)]}</p>}
    </section>
  );
}
