import type { Locale } from '@tintas/contracts';

/** Seven red stripes out of thirteen. */
const STRIPES = [0, 1, 2, 3, 4, 5, 6].map((i) => `M0 ${(0.77 + i * 3.08).toFixed(2)}h30`).join('');

/** Fifty stars would be a blur at this size: these are dots, and fewer. */
const STARS = [2, 5.4, 8.8]
  .flatMap((y, row) => (row % 2 ? [4.25, 8.75] : [2, 6.5, 11]).map((x) => `M${x} ${y}h0`))
  .join('');

/** Argentina for Spanish, United States for English. Decorative: always pair it with text. */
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
          <path fill="#fff" d="M0 0h30v20H0z" />
          <path stroke="#b22234" strokeWidth="1.54" d={STRIPES} />
          <path fill="#3c3b6e" d="M0 0h13v10.77H0z" />
          <path stroke="#fff" strokeWidth="1.3" strokeLinecap="round" d={STARS} />
        </>
      )}
    </svg>
  );
}
