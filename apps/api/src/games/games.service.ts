import { randomUUID } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import type { CheckResponse, Game, GameSummary, Locale, User } from '@tintas/contracts';
import { and, desc, eq, isNotNull, isNull, or } from 'drizzle-orm';
import { ApiException } from '../common/api-exception.js';
import { localDate } from '../common/local-date.js';
import { InjectDatabase } from '../database/database.module.js';
import type { Database } from '../database/database.js';
import { games, playDays } from '../database/schema.js';
import { generatePuzzle } from '../puzzle/generator.js';
import { MAIN_THEME_IDS } from '../puzzle/themes.js';
import {
  checksLeft,
  correctWords,
  EMPTY,
  hintsLeft,
  initialLetters,
  lockedCells,
  mergeLetters,
  solutionOf,
  toGame,
  toSummary,
  wrongCells,
  type GameRow,
} from './game-state.js';
import type { CreateGameDto, DailyGameDto, HintDto, SaveGameDto } from './games.dto.js';

/** Words from this many past games are avoided in a new one. */
const REMEMBERED_GAMES = 5;
const MAX_LISTED_GAMES = 12;

@Injectable()
export class GamesService {
  constructor(@InjectDatabase() private readonly db: Database) {}

  async create(user: User, { locale, level, themes }: CreateGameDto): Promise<Game> {
    const avoid = await this.recentAnswers(user.id, locale);
    const puzzle = generatePuzzle({ locale, themes, level, seed: randomUUID(), avoid });
    // Crosswords that were opened but never played would only pile up.
    await this.db
      .delete(games)
      .where(and(eq(games.userId, user.id), isNull(games.startedAt), isNull(games.dailyDate)));
    const [row] = await this.db
      .insert(games)
      .values({ userId: user.id, locale, level, themes, puzzle, letters: initialLetters(puzzle) })
      .returning();
    return toGame(row!);
  }

  /** The crossword of the day mixes every main theme and is the same for everyone. */
  async openDaily(user: User, { locale, level }: DailyGameDto): Promise<Game> {
    const dailyDate = localDate(user.timezone);
    const isToday = and(
      eq(games.userId, user.id),
      eq(games.dailyDate, dailyDate),
      eq(games.locale, locale),
      eq(games.level, level),
    );
    const [existing] = await this.db.select().from(games).where(isToday);
    if (existing) return toGame(existing);

    const themes = [...MAIN_THEME_IDS];
    const seed = `daily:${dailyDate}:${locale}:${level}`;
    const puzzle = generatePuzzle({ locale, themes, level, seed });
    await this.db
      .insert(games)
      .values({
        userId: user.id,
        locale,
        level,
        themes,
        puzzle,
        letters: initialLetters(puzzle),
        dailyDate,
      })
      .onConflictDoNothing();
    const [row] = await this.db.select().from(games).where(isToday);
    return toGame(row!);
  }

  /** Games in progress plus today's crosswords of the day, solved or not. */
  async list(user: User): Promise<GameSummary[]> {
    const rows = await this.db
      .select()
      .from(games)
      .where(
        and(
          eq(games.userId, user.id),
          isNotNull(games.startedAt),
          or(isNull(games.completedAt), eq(games.dailyDate, localDate(user.timezone))),
        ),
      )
      .orderBy(desc(games.createdAt))
      .limit(MAX_LISTED_GAMES);
    return rows.map(toSummary);
  }

  async find(user: User, id: string): Promise<Game> {
    const [row] = await this.db
      .select()
      .from(games)
      .where(and(eq(games.id, id), eq(games.userId, user.id)));
    if (!row) throw new ApiException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    return toGame(row);
  }

  async save(user: User, id: string, dto: SaveGameDto): Promise<Game> {
    return toGame(await this.play(user, id, dto, (row) => row));
  }

  async check(user: User, id: string, dto: SaveGameDto): Promise<CheckResponse> {
    let wrong: number[] = [];
    const row = await this.play(user, id, dto, (current) => {
      if (checksLeft(current) === 0) {
        throw new ApiException(HttpStatus.CONFLICT, 'NO_CHECKS_LEFT');
      }
      wrong = wrongCells(current.puzzle, current.letters);
      return {
        ...current,
        checksUsed: current.checksUsed + 1,
        confirmed: correctWords(current.puzzle, current.letters),
      };
    });
    return { game: toGame(row), wrong };
  }

  async hint(user: User, id: string, dto: HintDto): Promise<Game> {
    const row = await this.play(user, id, dto, (current) => {
      const { cell } = dto;
      const answer = solutionOf(current.puzzle)[cell] ?? EMPTY;
      if (answer === EMPTY) throw new ApiException(HttpStatus.BAD_REQUEST, 'INVALID_INPUT');
      // Nothing to reveal, so it does not cost a hint.
      if (lockedCells(current).includes(cell)) return current;
      if (hintsLeft(current) === 0) throw new ApiException(HttpStatus.CONFLICT, 'NO_HINTS_LEFT');
      const revealed = [...current.revealed, cell];
      return { ...current, revealed, letters: mergeLetters({ ...current, revealed }, dto.letters) };
    });
    return toGame(row);
  }

  /**
   * Saves what the player sent, applies the action and closes the game if it is now solved.
   * The row stays locked meanwhile, so that simultaneous requests cannot spend a hint twice.
   */
  private play(
    user: User,
    id: string,
    dto: SaveGameDto,
    action: (row: GameRow) => GameRow,
  ): Promise<GameRow> {
    return this.db.transaction(async (tx) => {
      const [stored] = await tx
        .select()
        .from(games)
        .where(and(eq(games.id, id), eq(games.userId, user.id)))
        .for('update');
      if (!stored) throw new ApiException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
      if (stored.completedAt) return stored;
      if (dto.letters.length !== stored.letters.length) {
        throw new ApiException(HttpStatus.BAD_REQUEST, 'INVALID_INPUT');
      }

      const now = new Date();
      const next = action({
        ...stored,
        letters: mergeLetters(stored, dto.letters),
        elapsedSeconds: elapsedAt(now, stored, dto.elapsedSeconds),
      });
      const moved = next.letters !== stored.letters;
      const solved = next.letters === solutionOf(next.puzzle);

      const [updated] = await tx
        .update(games)
        .set({
          letters: next.letters,
          revealed: next.revealed,
          confirmed: next.confirmed,
          checksUsed: next.checksUsed,
          elapsedSeconds: next.elapsedSeconds,
          startedAt: next.startedAt ?? (moved ? now : null),
          completedAt: solved ? now : null,
        })
        .where(eq(games.id, id))
        .returning();
      if (moved) {
        await tx
          .insert(playDays)
          .values({ userId: user.id, day: localDate(user.timezone, now) })
          .onConflictDoNothing();
      }
      return updated!;
    });
  }

  private async recentAnswers(userId: string, locale: Locale): Promise<Set<string>> {
    const rows = await this.db
      .select({ puzzle: games.puzzle })
      .from(games)
      .where(and(eq(games.userId, userId), eq(games.locale, locale)))
      .orderBy(desc(games.createdAt))
      .limit(REMEMBERED_GAMES);
    return new Set(rows.flatMap(({ puzzle }) => puzzle.words.map((word) => word.answer)));
  }
}

/** The client keeps the time (it pauses), but it can neither go back nor beat the clock. */
function elapsedAt(now: Date, row: GameRow, sent: number): number {
  const sinceCreation = Math.ceil((now.getTime() - row.createdAt.getTime()) / 1000);
  return Math.max(row.elapsedSeconds, Math.min(sent, sinceCreation));
}
