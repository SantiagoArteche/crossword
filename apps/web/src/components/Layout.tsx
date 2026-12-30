import { NavLink, Outlet, Link } from 'react-router';
import { useLocale } from '../i18n/locale';
import { useLogout } from '../session/session';
import styles from './Layout.module.css';
import { LocaleSwitch } from './LocaleSwitch';
import { Wordmark } from './Wordmark';

export function Layout() {
  const { t } = useLocale();
  const logout = useLogout();
  return (
    <>
      <header className={styles.header}>
        <Link to="/" className={styles.home}>
          <Wordmark />
        </Link>
        <nav className={styles.nav}>
          <NavLink to="/" end>
            {t.nav.play}
          </NavLink>
          <NavLink to="/progress">{t.nav.stats}</NavLink>
        </nav>
        <div className={styles.locale}>
          <LocaleSwitch />
        </div>
        <button
          type="button"
          className={styles.logout}
          disabled={logout.isPending}
          onClick={() => logout.mutate()}
        >
          {t.nav.logout}
        </button>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </>
  );
}
