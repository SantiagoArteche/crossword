import { addDays } from '../common/local-date.js';

export interface Streaks {
  current: number;
  best: number;
}

/**
 * @param days Dates with at least one move, oldest first and without repeats.
 * @param today A streak is still alive today if the player moved yesterday.
 */
export function streaksOf(days: readonly string[], today: string): Streaks {
  let run = 0;
  let best = 0;
  let previous: string | undefined;
  for (const day of days) {
    run = previous && addDays(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  const alive = previous !== undefined && previous >= addDays(today, -1);
  return { current: alive ? run : 0, best };
}
