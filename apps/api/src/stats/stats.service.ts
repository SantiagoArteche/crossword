import { Injectable } from '@nestjs/common';
import type { Stats, ThemeId, User } from '@tintas/contracts';
import { and, asc, count, eq, isNotNull, min, sql, sum } from 'drizzle-orm';
import { addDays, localDate } from '../common/local-date.js';
import { InjectDatabase } from '../database/database.module.js';
import type { Database } from '../database/database.js';
import { games, playDays } from '../database/schema.js';
import { LEVEL_IDS } from '../puzzle/levels.js';
import { THEME_IDS } from '../puzzle/themes.js';
import { streaksOf } from './streaks.js';

const RECENT_DAYS = 12 * 7;

@Injectable()
export class StatsService {
  constructor(@InjectDatabase() private readonly db: Database) {}

  async statsOf(user: User): Promise<Stats> {
    const solvedByUser = and(eq(games.userId, user.id), isNotNull(games.completedAt));
    const word = sql`jsonb_array_elements(${games.puzzle} -> 'words')`;
    const theme = sql<ThemeId | null>`${word} ->> 'theme'`;

    const [levels, themes, days] = await Promise.all([
      this.db
        .select({
          level: games.level,
          solved: count(),
          withoutHelp:
            sql<number>`count(*) filter (where ${games.checksUsed} = 0 and cardinality(${games.revealed}) = 0)`.mapWith(
              Number,
            ),
          dailies: count(games.dailyDate),
          bestSeconds: min(games.elapsedSeconds),
          totalSeconds: sum(games.elapsedSeconds).mapWith(Number),
        })
        .from(games)
        .where(solvedByUser)
        .groupBy(games.level),
      this.db.select({ theme, words: count() }).from(games).where(solvedByUser).groupBy(theme),
      this.db
        .select({ day: playDays.day })
        .from(playDays)
        .where(eq(playDays.userId, user.id))
        .orderBy(asc(playDays.day)),
    ]);

    const today = localDate(user.timezone);
    const playedDays = days.map(({ day }) => day);
    const { current, best } = streaksOf(playedDays, today);
    const total = (key: 'solved' | 'withoutHelp' | 'dailies' | 'totalSeconds') =>
      levels.reduce((result, level) => result + level[key], 0);

    return {
      today,
      currentStreak: current,
      bestStreak: best,
      recentDays: playedDays.filter((day) => day > addDays(today, -RECENT_DAYS)),
      solved: total('solved'),
      solvedWithoutHelp: total('withoutHelp'),
      dailiesSolved: total('dailies'),
      totalSeconds: total('totalSeconds'),
      levels: LEVEL_IDS.map((id) => {
        const found = levels.find(({ level }) => level === id);
        return { level: id, solved: found?.solved ?? 0, bestSeconds: found?.bestSeconds ?? null };
      }),
      themes: THEME_IDS.map((id) => ({
        theme: id,
        words: themes.find((row) => row.theme === id)?.words ?? 0,
      })),
    };
  }
}
