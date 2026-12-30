import type { Locale, ThemeId } from '@tintas/contracts';
import enCommon from './words/en/common.js';
import enArt from './words/en/art.js';
import enFilm from './words/en/film.js';
import enFood from './words/en/food.js';
import enFootball from './words/en/football.js';
import enGeography from './words/en/geography.js';
import enHarryPotter from './words/en/harry-potter.js';
import enHistory from './words/en/history.js';
import enLiterature from './words/en/literature.js';
import enMartinCirio from './words/en/martin-cirio.js';
import enMusic from './words/en/music.js';
import enScience from './words/en/science.js';
import enSports from './words/en/sports.js';
import enTechnology from './words/en/technology.js';
import enVampireDiaries from './words/en/vampire-diaries.js';
import esCommon from './words/es/common.js';
import esArt from './words/es/art.js';
import esFilm from './words/es/film.js';
import esFood from './words/es/food.js';
import esFootball from './words/es/football.js';
import esGeography from './words/es/geography.js';
import esHarryPotter from './words/es/harry-potter.js';
import esHistory from './words/es/history.js';
import esLiterature from './words/es/literature.js';
import esMartinCirio from './words/es/martin-cirio.js';
import esMusic from './words/es/music.js';
import esScience from './words/es/science.js';
import esSports from './words/es/sports.js';
import esTechnology from './words/es/technology.js';
import esVampireDiaries from './words/es/vampire-diaries.js';

export type Tier = 1 | 2 | 3;

export interface BankWord<Theme extends ThemeId | null = ThemeId> {
  answer: string;
  theme: Theme;
  tier: Tier;
  easy: string;
  hard: string;
}

function parse<Theme extends ThemeId | null>(source: string, theme: Theme): BankWord<Theme>[] {
  return source
    .trim()
    .split('\n')
    .map((line) => {
      const [answer = '', tier, easy = '', hard = ''] = line.split('|');
      return { answer, theme, tier: Number(tier) as Tier, easy, hard };
    });
}

function parseThemes(sources: Record<ThemeId, string>): readonly BankWord[] {
  return Object.entries(sources).flatMap(([theme, source]) => parse(source, theme as ThemeId));
}

export const WORD_BANK: Record<Locale, readonly BankWord[]> = {
  es: parseThemes({
    music: esMusic,
    history: esHistory,
    geography: esGeography,
    sports: esSports,
    science: esScience,
    art: esArt,
    film: esFilm,
    literature: esLiterature,
    food: esFood,
    technology: esTechnology,
    'martin-cirio': esMartinCirio,
    'vampire-diaries': esVampireDiaries,
    'harry-potter': esHarryPotter,
    football: esFootball,
  }),
  en: parseThemes({
    music: enMusic,
    history: enHistory,
    geography: enGeography,
    sports: enSports,
    science: enScience,
    art: enArt,
    film: enFilm,
    literature: enLiterature,
    food: enFood,
    technology: enTechnology,
    'martin-cirio': enMartinCirio,
    'vampire-diaries': enVampireDiaries,
    'harry-potter': enHarryPotter,
    football: enFootball,
  }),
};

/** Short everyday words that fill the gaps between the ones about the themes. */
export const COMMON_WORDS: Record<Locale, readonly BankWord<null>[]> = {
  es: parse(esCommon, null),
  en: parse(enCommon, null),
};

/** The words of a text, uppercase and without accents (Ñ is a letter of its own and stays). */
export function normalizedWords(text: string): string[] {
  return (
    text
      .toUpperCase()
      .normalize('NFD')
      .replace(/N\u0303/g, 'Ñ')
      .replace(/[\u0300-\u036f]/g, '')
      .match(/[A-ZÑ]+/g) ?? []
  );
}
