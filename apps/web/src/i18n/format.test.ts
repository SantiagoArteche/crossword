import { expect, it } from 'vitest';
import { formatClock, formatDay } from './format';

it('formats durations', () => {
  expect(formatClock(0)).toBe('0:00');
  expect(formatClock(247)).toBe('4:07');
  expect(formatClock(3753)).toBe('1:02:33');
});

it('writes days without shifting them to another timezone', () => {
  expect(formatDay('2026-03-01', 'es')).toBe('domingo, 1 de marzo');
  expect(formatDay('2026-03-01', 'en')).toBe('Sunday, March 1');
});
