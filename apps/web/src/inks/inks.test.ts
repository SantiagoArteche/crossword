import { expect, it } from 'vitest';
import { contrast, inkOf, INKS, letterColor, overprint, PAPER, THEME_IDS } from './inks';

it('mixes inks the way multiply blending does', () => {
  expect(overprint('#ff6fae', PAPER)).toBe('#ff6fae');
  expect(overprint('#ffff00', '#00ffff')).toBe('#00ff00');
});

it('keeps letters readable over every ink and every pair of inks', () => {
  // Letters in the grid are large and bold: WCAG AA asks for 3:1.
  for (const a of THEME_IDS) {
    expect(contrast(INKS[a], letterColor([INKS[a]]))).toBeGreaterThan(4.5);
    for (const b of [...THEME_IDS, null]) {
      const inks = [INKS[a], inkOf(b)];
      expect(contrast(overprint(INKS[a], inkOf(b)), letterColor(inks))).toBeGreaterThan(3);
    }
  }
});
