import { expect, it } from 'vitest';
import { letterOf } from './use-game-keys';

it.each([
  ['a', 'es', 'A'],
  ['é', 'es', 'E'],
  ['ñ', 'es', 'Ñ'],
  ['ñ', 'en', 'N'],
  ['1', 'es', null],
  ['Shift', 'en', null],
] as const)('reads the key %s in "%s" as %s', (key, locale, letter) => {
  expect(letterOf(key, locale)).toBe(letter);
});
