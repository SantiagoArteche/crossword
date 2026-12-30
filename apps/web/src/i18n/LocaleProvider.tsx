import type { Locale } from '@tintas/contracts';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_LOCALE, LocaleContext, MESSAGES } from './locale';

const STORAGE_KEY = 'tintas:locale';

function storedLocale(): Locale {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE; // Storage can be blocked.
  }
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState(storedLocale);

  useEffect(() => {
    document.documentElement.lang = locale === 'es' ? 'es-AR' : 'en';
    try {
      localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      // The choice just will not outlive this visit.
    }
  }, [locale]);

  const value = useMemo(() => ({ locale, setLocale, t: MESSAGES[locale] }), [locale]);
  return <LocaleContext value={value}>{children}</LocaleContext>;
}
