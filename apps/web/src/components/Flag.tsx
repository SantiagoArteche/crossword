import type { Locale } from '@tintas/contracts';

/** Argentina for Spanish, United Kingdom for English. Decorative: always pair it with text. */
export function Flag({ locale }: { locale: Locale }) {
  return (
    <svg viewBox="0 0 30 20" width="24" height="16" aria-hidden="true">
      {locale === 'es' ? (
        <>
          <path fill="#fff" d="M0 0h30v20H0z" />
          <path fill="#74acdf" d="M0 0h30v6.67H0zM0 13.33h30V20H0z" />
          <circle cx="15" cy="10" r="2" fill="#f6b40e" stroke="#85340a" strokeWidth="0.3" />
        </>
      ) : (
        <>
          <path fill="#012169" d="M0 0h30v20H0z" />
          <path stroke="#fff" strokeWidth="4" d="m0 0 30 20m0-20L0 20" />
          <path stroke="#c8102e" strokeWidth="1.6" d="m0 0 30 20m0-20L0 20" />
          <path stroke="#fff" strokeWidth="6.6" d="M15 0v20M0 10h30" />
          <path stroke="#c8102e" strokeWidth="4" d="M15 0v20M0 10h30" />
        </>
      )}
    </svg>
  );
}
