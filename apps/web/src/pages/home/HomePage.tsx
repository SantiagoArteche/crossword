import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api, errorCode } from '../../api/client';
import { SPECIAL_CROSSWORD, THEME_CROSSWORD } from '../../components/crossword/theme-crossword';
import { ThemePicker } from '../../components/crossword/ThemePicker';
import { describeMix } from '../../i18n/describe-mix';
import { useLocale } from '../../i18n/locale';
import { MAIN_THEME_IDS, SPECIAL_THEME_IDS } from '../../inks/inks';
import { DailyCard } from './DailyCard';
import styles from './HomePage.module.css';
import { LevelPicker } from './LevelPicker';
import { usePreferences } from './preferences';
import { StreakStrip } from './StreakStrip';
import { UnfinishedGames } from './UnfinishedGames';

export function HomePage() {
  const { locale, t } = useLocale();
  const navigate = useNavigate();
  const { themes, level, selectAll, selectNone, toggleTheme, setLevel } = usePreferences();
  const [main, special] = [THEME_CROSSWORD[locale], SPECIAL_CROSSWORD[locale]];
  const create = useMutation({
    mutationFn: () => api.createGame({ locale, themes, level }),
    onSuccess: (game) => navigate(`/games/${game.id}`),
  });

  return (
    <div className={styles.home}>
      <section className={styles.mixer} aria-labelledby="mixer-title">
        <div className={styles.heading}>
          <h1 id="mixer-title">{t.home.title}</h1>
          <p className={styles.mix} aria-live="polite">
            {describeMix(themes, t)}
          </p>
          <div className={styles.shortcuts}>
            <button
              type="button"
              className="button"
              disabled={MAIN_THEME_IDS.every((theme) => themes.includes(theme))}
              onClick={selectAll}
            >
              {t.common.all}
            </button>
            <button
              type="button"
              className="button"
              disabled={themes.length === 0}
              onClick={selectNone}
            >
              {t.common.none}
            </button>
          </div>
        </div>
        <ThemePicker crossword={THEME_CROSSWORD} selected={themes} onToggle={toggleTheme} />
        <div className={styles.special}>
          <div>
            <h2>{t.home.special}</h2>
            <p>{t.home.specialDetail}</p>
            <p>{SPECIAL_THEME_IDS.map((theme) => t.themes[theme]).join(' · ')}</p>
          </div>
          <div style={{ width: `${(100 * special.cols) / main.cols}%` }}>
            <ThemePicker crossword={SPECIAL_CROSSWORD} selected={themes} onToggle={toggleTheme} />
          </div>
        </div>
      </section>

      <div className={styles.side}>
        <section className={styles.start}>
          <LevelPicker value={level} onChange={setLevel} />
          <button
            type="button"
            className="button"
            data-primary
            disabled={themes.length === 0 || create.isPending}
            onClick={() => create.mutate()}
          >
            {create.isPending ? t.home.creating : t.home.play}
          </button>
          {create.error && (
            <p role="alert" className={styles.error}>
              {t.errors[errorCode(create.error)]}
            </p>
          )}
        </section>
        <DailyCard level={level} />
        <StreakStrip />
        <UnfinishedGames />
      </div>
    </div>
  );
}
