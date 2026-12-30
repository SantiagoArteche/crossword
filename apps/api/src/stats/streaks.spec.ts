import { describe, expect, it } from 'vitest';
import { localDate } from '../common/local-date.js';
import { streaksOf } from './streaks.js';

describe('streaksOf', () => {
  it.each([
    ['no days at all', [], { current: 0, best: 0 }],
    ['only today', ['2026-03-10'], { current: 1, best: 1 }],
    ['up to yesterday', ['2026-03-08', '2026-03-09'], { current: 2, best: 2 }],
    ['broken two days ago', ['2026-03-07', '2026-03-08'], { current: 0, best: 2 }],
    [
      'a gap after a longer streak',
      ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-10'],
      { current: 1, best: 3 },
    ],
    [
      'across the end of a month',
      ['2026-02-27', '2026-02-28', '2026-03-01'],
      { current: 0, best: 3 },
    ],
  ])('%s', (_, days, expected) => {
    expect(streaksOf(days, '2026-03-10')).toEqual(expected);
  });
});

it('a new day starts at midnight in the timezone of the player', () => {
  const instant = new Date('2026-03-10T02:30:00Z');
  expect(localDate('America/Argentina/Buenos_Aires', instant)).toBe('2026-03-09');
  expect(localDate('Asia/Tokyo', instant)).toBe('2026-03-10');
});
