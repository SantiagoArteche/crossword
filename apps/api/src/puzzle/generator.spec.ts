import { describe, expect, it } from 'vitest';
import { generatePuzzle } from './generator.js';
import { LEVEL_IDS } from './levels.js';
import { THEME_IDS } from './themes.js';

describe('generatePuzzle', () => {
  it('is deterministic: same seed, same crossword', () => {
    const options = { locale: 'es', themes: THEME_IDS, level: 'normal', seed: 'a' } as const;
    expect(generatePuzzle(options)).toEqual(generatePuzzle(options));
    expect(generatePuzzle(options)).not.toEqual(generatePuzzle({ ...options, seed: 'b' }));
  });

  it('always fits every theme at once in the smallest grid', () => {
    for (let i = 0; i < 20; i++) {
      const puzzle = generatePuzzle({
        locale: 'es',
        themes: THEME_IDS,
        level: 'easy',
        seed: `${i}`,
      });
      expect(new Set(puzzle.words.map((word) => word.theme)).size).toBe(THEME_IDS.length);
    }
  });

  it('prefers words that were not seen recently', () => {
    const options = { locale: 'es', themes: ['music'], level: 'easy' } as const;
    const seen = new Set(generatePuzzle({ ...options, seed: 'a' }).words.map((w) => w.answer));
    const next = generatePuzzle({ ...options, seed: 'b', avoid: seen });
    expect(next.words.filter((word) => seen.has(word.answer)).length).toBeLessThanOrEqual(1);
  });

  it('only fills in cells on the easy level', () => {
    for (const level of LEVEL_IDS) {
      const puzzle = generatePuzzle({ locale: 'en', themes: THEME_IDS, level, seed: 'a' });
      expect(puzzle.prefilled.length > 0).toBe(level === 'easy');
    }
  });
});
