import type { Locale } from '@tintas/contracts';
import { useLocale } from '../i18n/locale';
import { Flag } from './Flag';
import styles from './LocaleSwitch.module.css';

const OPTIONS: { locale: Locale; short: string; name: string }[] = [
  { locale: 'es', short: 'ES', name: 'Español' },
  { locale: 'en', short: 'EN', name: 'English' },
];

export function LocaleSwitch() {
  const { locale: current, setLocale, t } = useLocale();
  return (
    <div className={styles.switch} role="group" aria-label={t.nav.language}>
      {OPTIONS.map(({ locale, short, name }) => (
        <button
          key={locale}
          type="button"
          lang={locale}
          aria-label={name}
          aria-pressed={locale === current}
          onClick={() => setLocale(locale)}
        >
          <Flag locale={locale} />
          <span aria-hidden="true">{short}</span>
        </button>
      ))}
    </div>
  );
}
