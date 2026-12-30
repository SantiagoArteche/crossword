import type { ThemeId } from '@tintas/contracts';
import { MAIN_THEME_IDS } from '../inks/inks';
import type { Messages } from './es';

const MAX_LISTED = 3;

/** "Total mix", "Total mix + Harry Potter", "Music + Art" or "6 themes". */
export function describeMix(themes: readonly ThemeId[], t: Messages): string {
  if (themes.length === 0) return t.home.pickOne;
  const main = new Set<ThemeId>(MAIN_THEME_IDS);
  const special = themes.filter((theme) => !main.has(theme));
  if (themes.length - special.length === main.size) {
    return [t.home.everything, ...special.map((theme) => t.themes[theme])].join(' + ');
  }
  if (themes.length > MAX_LISTED) return t.home.chosen(themes.length);
  return themes.map((theme) => t.themes[theme]).join(' + ');
}
