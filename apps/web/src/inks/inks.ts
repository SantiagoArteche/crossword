import type { MainThemeId, SpecialThemeId, ThemeId } from '@tintas/contracts';

const MAIN_INKS: Record<MainThemeId, string> = {
  music: '#ff6fae',
  history: '#e5a93c',
  geography: '#45bdf5',
  sports: '#ff7a45',
  science: '#3fd0a0',
  art: '#ffdd33',
  film: '#b08cff',
  literature: '#cdb79b',
  food: '#b5db3c',
  technology: '#a3b4cc',
};

const SPECIAL_INKS: Record<SpecialThemeId, string> = {
  'martin-cirio': '#7af0e0',
  'vampire-diaries': '#f0525a',
  'harry-potter': '#c08457',
  football: '#4fae5a',
};

export const INKS: Record<ThemeId, string> = { ...MAIN_INKS, ...SPECIAL_INKS };

/** Everyday words, and the ones whose theme is not known yet. */
const PLAIN_INK = '#e6e8f1';

export const inkOf = (theme: ThemeId | null) => (theme ? INKS[theme] : PLAIN_INK);

export const MAIN_THEME_IDS = Object.keys(MAIN_INKS) as MainThemeId[];
export const SPECIAL_THEME_IDS = Object.keys(SPECIAL_INKS) as SpecialThemeId[];
export const THEME_IDS: ThemeId[] = [...MAIN_THEME_IDS, ...SPECIAL_THEME_IDS];

export const KEY = '#14143a';
export const PAPER = '#ffffff';

type Rgb = [number, number, number];

const toRgb = (hex: string): Rgb => {
  const value = parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
};

/** What one ink looks like printed over another (`mix-blend-mode: multiply`). */
export function overprint(a: string, b: string): string {
  const other = toRgb(b);
  const mixed = toRgb(a).map((channel, i) => Math.round((channel * other[i]!) / 255));
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

/** The most readable letter colour over the inks printed on a cell. */
export function letterColor(inks: readonly string[]): string {
  const background = inks.reduce(overprint, PAPER);
  return contrast(background, KEY) >= contrast(background, PAPER) ? KEY : PAPER;
}
