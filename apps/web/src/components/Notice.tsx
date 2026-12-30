import { useLocale } from '../i18n/locale';
import styles from './Notice.module.css';

/** Full-page message while something loads or when it fails. */
export function Notice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useLocale();
  return (
    <div className={styles.notice} role={onRetry ? 'alert' : 'status'}>
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="button" onClick={onRetry}>
          {t.common.retry}
        </button>
      )}
    </div>
  );
}
