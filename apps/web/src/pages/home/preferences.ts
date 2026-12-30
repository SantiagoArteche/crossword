import type { LevelId, ThemeId } from '@tintas/contracts';
import { useEffect, useState } from 'react';
import { MAIN_THEME_IDS, THEME_IDS } from '../../inks/inks';

export const LEVEL_IDS: LevelId[] = ['easy', 'normal', 'hard', 'hardcore'];

interface Preferences {
  themes: ThemeId[];
  level: LevelId;
}

const STORAGE_KEY = 'tintas:preferences';
const DEFAULTS: Preferences = { themes: MAIN_THEME_IDS, level: 'easy' };

const isMain = (theme: ThemeId) => (MAIN_THEME_IDS as ThemeId[]).includes(theme);

function stored(): Preferences {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Preferences>;
    const themes = THEME_IDS.filter((theme) => value.themes?.includes(theme));
    return {
      themes: themes.length > 0 ? themes : DEFAULTS.themes,
      level: LEVEL_IDS.find((level) => level === value.level) ?? DEFAULTS.level,
    };
  } catch {
    return DEFAULTS;
  }
}

/** The last mix and level the player chose. It starts on the main mode: every main theme at once. */
export function usePreferences() {
  const [preferences, setPreferences] = useState(stored);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // Storage can be blocked: the choice just will not be remembered.
    }
  }, [preferences]);

  return {
    ...preferences,
    setLevel: (level: LevelId) => setPreferences((current) => ({ ...current, level })),
    /** Adds every main theme and leaves the special ones as they are. */
    selectAll: () =>
      setPreferences((current) => ({
        ...current,
        themes: THEME_IDS.filter((id) => isMain(id) || current.themes.includes(id)),
      })),
    selectNone: () => setPreferences((current) => ({ ...current, themes: [] })),
    toggleTheme: (theme: ThemeId) =>
      setPreferences((current) => ({
        ...current,
        // Always in the same order, whatever the order of the clicks.
        themes: THEME_IDS.filter((id) => current.themes.includes(id) !== (id === theme)),
      })),
  };
}
