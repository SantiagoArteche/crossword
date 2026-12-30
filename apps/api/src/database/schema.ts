import type { LevelId, Locale, ThemeId } from '@tintas/contracts';
import {
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import type { Puzzle } from '../puzzle/generator.js';

const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();

export const users = pgTable('users', {
  id: uuid().primaryKey().defaultRandom(),
  /** Always stored in lowercase. */
  email: text().notNull().unique(),
  username: text().notNull(),
  passwordHash: text().notNull(),
  timezone: text().notNull(),
  createdAt: createdAt(),
});

export const sessions = pgTable(
  'sessions',
  {
    /** SHA-256 of the cookie token, so that a database leak does not leak sessions. */
    tokenHash: text().primaryKey(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (table) => [index().on(table.userId), index().on(table.expiresAt)],
);

/** Shared across serverless instances, where an in-memory counter would not hold. */
export const rateLimits = pgTable('rate_limits', {
  key: text().primaryKey(),
  hits: integer().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
});

export const games = pgTable(
  'games',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    locale: text().$type<Locale>().notNull(),
    level: text().$type<LevelId>().notNull(),
    themes: text().array().$type<ThemeId[]>().notNull(),
    /** Kept whole, so that changes to the word banks never alter a game in progress. */
    puzzle: jsonb().$type<Puzzle>().notNull(),
    letters: text().notNull(),
    /** Cells revealed with a hint. */
    revealed: integer().array().notNull().default([]),
    /** Positions in `puzzle.words` confirmed with a check. */
    confirmed: integer().array().notNull().default([]),
    checksUsed: integer().notNull().default(0),
    elapsedSeconds: integer().notNull().default(0),
    /** The player's local date when this is a crossword of the day. */
    dailyDate: date(),
    createdAt: createdAt(),
    /** First move. */
    startedAt: timestamp({ withTimezone: true }),
    completedAt: timestamp({ withTimezone: true }),
  },
  (table) => [
    index().on(table.userId, table.createdAt),
    unique().on(table.userId, table.dailyDate, table.locale, table.level),
  ],
);

/** Local dates on which a player made at least one move. */
export const playDays = pgTable(
  'play_days',
  {
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    day: date().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.day] })],
);
