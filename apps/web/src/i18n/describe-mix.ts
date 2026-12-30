import type { ThemeId } from '@tintas/contracts';
import { THEME_IDS } from '../inks/inks';
import type { Messages } from './es';

const MAX_LISTED = 3;

/** "Total mix", "Music + Art" or "6 themes". */
export function describeMix(themes: readonly ThemeId[], t: Messages): string {
  if (themes.length === 0) return t.home.pickOne;
  if (themes.length === THEME_IDS.length) return t.home.everything;
  if (themes.length > MAX_LISTED) return t.home.chosen(themes.length);
  return themes.map((theme) => t.themes[theme]).join(' + ');
}
