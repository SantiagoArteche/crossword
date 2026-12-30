import type { Locale, ThemeId } from '@tintas/contracts';
import type { CSSProperties } from 'react';
import { useLocale } from '../../i18n/locale';
import { INKS, letterColor } from '../../inks/inks';
import { areaOf, cellsOf } from './geometry';
import { placeCell, Sheet } from './Sheet';
import type { ThemeCrossword } from './theme-crossword';
import styles from './ThemePicker.module.css';

interface ThemePickerProps {
  crossword: Record<Locale, ThemeCrossword>;
  selected: readonly ThemeId[];
  onToggle: (theme: ThemeId) => void;
}

/** A crossword of theme names where each word is a switch that puts its ink on or off. */
export function ThemePicker({ crossword, selected, onToggle }: ThemePickerProps) {
  const { locale, t } = useLocale();
  const { rows, cols, words } = crossword[locale];
  const printed = words
    .filter((word) => selected.includes(word.theme))
    .map((word) => ({ ...word, id: word.theme, ink: INKS[word.theme] }));

  const letters = new Map<number, { letter: string; inks: string[] }>();
  for (const word of words) {
    for (const [i, cell] of cellsOf(word, cols).entries()) {
      const entry = letters.get(cell) ?? { letter: word.answer[i]!, inks: [] };
      if (selected.includes(word.theme)) entry.inks.push(INKS[word.theme]);
      letters.set(cell, entry);
    }
  }

  return (
    <Sheet key={locale} rows={rows} cols={cols} words={words} printed={printed}>
      {words.map((word) => (
        <button
          key={word.theme}
          type="button"
          className={styles.word}
          style={{ gridArea: areaOf(word), '--ink': INKS[word.theme] } as CSSProperties}
          aria-label={t.themes[word.theme]}
          aria-pressed={selected.includes(word.theme)}
          onClick={() => onToggle(word.theme)}
        />
      ))}
      {[...letters].map(([cell, { letter, inks }]) => (
        <span
          key={cell}
          aria-hidden="true"
          className={styles.letter}
          data-inked={inks.length > 0}
          style={{ ...placeCell(cell, cols), color: letterColor(inks) }}
        >
          {letter}
        </span>
      ))}
    </Sheet>
  );
}
