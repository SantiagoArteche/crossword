import type { Locale } from '@tintas/contracts';
import { createContext, use } from 'react';
import { en } from './en';
import { es, type Messages } from './es';

export const MESSAGES: Record<Locale, Messages> = { es, en };

export const DEFAULT_LOCALE: Locale = 'es';

export interface LocaleContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: Messages;
}

export const LocaleContext = createContext<LocaleContextValue>({
  locale: DEFAULT_LOCALE,
  setLocale: () => undefined,
  t: es,
});

export const useLocale = () => use(LocaleContext);
