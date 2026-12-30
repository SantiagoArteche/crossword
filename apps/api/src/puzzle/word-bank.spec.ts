import { describe, expect, it } from 'vitest';
import { LOCALES } from './locales.js';
import { THEME_IDS } from './themes.js';
import { normalizedWords, WORD_BANK, type BankWord } from './word-bank.js';

function problemsOf(word: BankWord, alphabet: RegExp): string[] {
  const problems: string[] = [];
  if (!alphabet.test(word.answer)) problems.push('answer has odd characters or length');
  if (![1, 2, 3].includes(word.tier)) problems.push('unknown tier');
  for (const clue of [word.easy, word.hard]) {
    if (clue.length < 2 || clue.length > 80) problems.push(`clue length: ${clue}`);
    if (normalizedWords(clue).includes(word.answer)) problems.push(`clue gives it away: ${clue}`);
  }
  return problems.map((problem) => `${word.answer}: ${problem}`);
}

describe.each(LOCALES)('word bank (%s)', (locale) => {
  const words = WORD_BANK[locale];

  it('only has well-formed words', () => {
    const alphabet = locale === 'es' ? /^[A-ZÑ]{3,13}$/ : /^[A-Z]{3,13}$/;
    expect(words.flatMap((word) => problemsOf(word, alphabet))).toEqual([]);
  });

  it.each(THEME_IDS)('does not repeat answers about %s', (theme) => {
    const answers = words.filter((word) => word.theme === theme).map((word) => word.answer);
    expect(answers.filter((answer, i) => answers.indexOf(answer) !== i)).toEqual([]);
  });

  it.each(THEME_IDS)('has enough words about %s for every level', (theme) => {
    const own = words.filter((word) => word.theme === theme);
    expect(own.filter((word) => word.tier <= 2).length).toBeGreaterThanOrEqual(150);
    expect(own.filter((word) => word.tier >= 2).length).toBeGreaterThanOrEqual(150);
  });
});
