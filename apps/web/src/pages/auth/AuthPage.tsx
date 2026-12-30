import { useQuery } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import type { ThemeId } from '@tintas/contracts';
import { errorCode } from '../../api/client';
import { meQuery } from '../../api/queries';
import { THEME_CROSSWORD } from '../../components/crossword/theme-crossword';
import { ThemePicker } from '../../components/crossword/ThemePicker';
import { LocaleSwitch } from '../../components/LocaleSwitch';
import { Wordmark } from '../../components/Wordmark';
import { useLocale } from '../../i18n/locale';
import { THEME_IDS } from '../../inks/inks';
import { useAuthenticate, type Credentials } from '../../session/session';
import styles from './AuthPage.module.css';

const SAMPLE: ThemeId[] = ['geography', 'history', 'science', 'food', 'literature'];

export function AuthPage({ mode }: { mode: Credentials['mode'] }) {
  const { t } = useLocale();
  const location = useLocation();
  const { data: user } = useQuery(meQuery);
  const authenticate = useAuthenticate();
  const [sample, setSample] = useState(SAMPLE);
  const isRegister = mode === 'register';

  if (user) {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from ?? '/'} replace />;
  }

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const field = (name: string) =>
      event.currentTarget.elements.namedItem(name) as HTMLInputElement;
    const credentials = { email: field('email').value, password: field('password').value };
    authenticate.mutate(
      isRegister
        ? { mode: 'register', ...credentials, username: field('username').value }
        : { mode: 'login', ...credentials },
    );
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>
          <Wordmark />
        </h1>
        <LocaleSwitch />
      </header>

      <main className={styles.main}>
        <div className={styles.pitch}>
          <p className={styles.lead}>{t.auth.pitch}</p>
          <p>{t.auth.pitchDetail}</p>
        </div>
        <div className={styles.sample}>
          <ThemePicker
            crossword={THEME_CROSSWORD}
            selected={sample}
            onToggle={(theme) =>
              setSample((current) =>
                THEME_IDS.filter((id) => current.includes(id) !== (id === theme)),
              )
            }
          />
        </div>

        <form className={styles.form} onSubmit={submit}>
          <h2>{isRegister ? t.auth.registerTitle : t.auth.loginTitle}</h2>
          {isRegister && (
            <label>
              {t.auth.username}
              <input
                name="username"
                autoComplete="nickname"
                minLength={2}
                maxLength={24}
                required
              />
            </label>
          )}
          <label>
            {t.auth.email}
            <input name="email" type="email" autoComplete="email" maxLength={254} required />
          </label>
          <label>
            {t.auth.password}
            <input
              name="password"
              type="password"
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              minLength={8}
              maxLength={128}
              aria-describedby={isRegister ? 'password-hint' : undefined}
              required
            />
          </label>
          {isRegister && (
            <p id="password-hint" className={styles.hint}>
              {t.auth.passwordHint}
            </p>
          )}
          {authenticate.error && (
            <p role="alert" className={styles.error}>
              {t.errors[errorCode(authenticate.error)]}
            </p>
          )}
          <button className="button" data-primary disabled={authenticate.isPending}>
            {isRegister ? t.auth.register : t.auth.login}
          </button>
          <p className={styles.switch}>
            {isRegister ? t.auth.toLogin : t.auth.toRegister}{' '}
            <Link
              to={isRegister ? '/login' : '/register'}
              state={location.state as unknown}
              replace
              onClick={() => authenticate.reset()}
            >
              {isRegister ? t.auth.login : t.auth.register}
            </Link>
          </p>
        </form>
      </main>
    </div>
  );
}
