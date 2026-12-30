import type { NestExpressApplication } from '@nestjs/platform-express';
import type { CheckResponse, Game, GameSummary, LevelId, Stats } from '@tintas/contracts';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addDays, localDate } from '../src/common/local-date.js';
import { DATABASE } from '../src/database/database.module.js';
import type { Database } from '../src/database/database.js';
import { games, playDays } from '../src/database/schema.js';
import { solutionOf } from '../src/games/game-state.js';
import { createApp } from './create-app.js';

const TIMEZONE = 'America/Argentina/Buenos_Aires';

let app: NestExpressApplication;
let db: Database;
let players = 0;
let ip: string;
let agent: ReturnType<typeof request.agent>;
let userId: string;

async function signUp(): Promise<void> {
  players++;
  ip = `10.0.0.${players}`;
  agent = request.agent(app.getHttpServer()).set('X-Forwarded-For', ip);
  const { body } = await agent
    .post('/api/auth/register')
    .send({
      email: `player${players}@example.com`,
      username: 'Player',
      password: 'correct horse',
      timezone: TIMEZONE,
    })
    .expect(201);
  userId = body.id;
}

async function create(level: LevelId, themes = ['music', 'art']): Promise<Game> {
  const response = await agent.post('/api/games').send({ locale: 'es', level, themes }).expect(201);
  return response.body as Game;
}

async function solutionFor(game: Game): Promise<string> {
  const [row] = await db.select().from(games).where(eq(games.id, game.id));
  return solutionOf(row!.puzzle);
}

async function save(game: Game, letters: string, elapsedSeconds = 0): Promise<Game> {
  const response = await agent
    .put(`/api/games/${game.id}/letters`)
    .send({ letters, elapsedSeconds })
    .expect(200);
  return response.body as Game;
}

const cellsOf = (game: Game, index: number) => {
  const word = game.words[index]!;
  const step = word.direction === 'across' ? 1 : game.cols;
  return Array.from({ length: word.length }, (_, i) => word.row * game.cols + word.col + i * step);
};

/** Everyday words have no theme. */
const themesOf = (game: Game) => new Set(game.words.map((word) => word.theme));
const themedWords = (game: Game) => game.words.filter((word) => word.theme).length;

/** The grid with the right letters only on some cells. */
const only = (solution: string, cells: number[]) =>
  [...solution].map((letter, cell) => (cells.includes(cell) ? letter : '.')).join('');

/** Indexes of the cells that belong to a word. */
const filledCells = (solution: string) =>
  [...solution].flatMap((letter, cell) => (letter === '.' ? [] : [cell]));

const setLetter = (letters: string, cell: number, letter: string) =>
  letters.slice(0, cell) + letter + letters.slice(cell + 1);

const wrongLetter = (solution: string, cell: number) => (solution[cell] === 'Z' ? 'Y' : 'Z');

beforeAll(async () => {
  app = await createApp();
  db = app.get<Database>(DATABASE);
});

afterAll(() => app.close());

beforeEach(signUp);

describe('creating a game', () => {
  it('never sends the answers', async () => {
    const game = await create('normal');
    expect(game.letters).toMatch(/^\.+$/);
    expect(JSON.stringify(game)).not.toContain('answer');
    expect(themesOf(game)).toEqual(new Set(['music', 'art', null]));
  });

  it('hides the theme of each clue on hardcore', async () => {
    const game = await create('hardcore');
    expect(game.words.every((word) => word.theme === null)).toBe(true);
  });

  it.each([
    ['no themes', { themes: [] }],
    ['repeated themes', { themes: ['art', 'art'] }],
    ['an unknown theme', { themes: ['astrology'] }],
    ['an unknown level', { level: 'impossible' }],
    ['an unknown locale', { locale: 'fr' }],
  ])('rejects %s', async (_, change) => {
    await agent
      .post('/api/games')
      .send({ locale: 'es', level: 'easy', themes: ['art'], ...change })
      .expect(400, { code: 'INVALID_INPUT' });
  });

  it('needs a session', async () => {
    await request(app.getHttpServer()).get('/api/games').expect(401);
  });

  it('is private to its player', async () => {
    const game = await create('easy');
    await signUp();
    await agent.get(`/api/games/${game.id}`).expect(404, { code: 'NOT_FOUND' });
    await agent
      .put(`/api/games/${game.id}/letters`)
      .send({ letters: game.letters, elapsedSeconds: 0 })
      .expect(404);
  });
});

describe('playing', () => {
  it('confirms words live on normal and locks them', async () => {
    const game = await create('normal');
    const solution = await solutionFor(game);
    const cells = cellsOf(game, 0);

    const saved = await save(game, only(solution, cells));
    expect(saved.words.map((word) => word.solved).indexOf(true)).toBe(0);
    expect(saved.locked).toEqual([...cells].sort((a, b) => a - b));
    // A solved word cannot be erased.
    expect((await save(game, '.'.repeat(solution.length))).letters).toBe(saved.letters);
  });

  it('confirms words on hard only by spending one of its checks', async () => {
    const game = await create('hard');
    const solution = await solutionFor(game);
    const cells = cellsOf(game, 0);
    const outside = filledCells(solution).find((c) => !cells.includes(c))!;
    const letters = setLetter(only(solution, cells), outside, wrongLetter(solution, outside));

    expect((await save(game, letters)).words.some((word) => word.solved)).toBe(false);

    const check = () =>
      agent.post(`/api/games/${game.id}/check`).send({ letters, elapsedSeconds: 0 });
    const { body } = (await check().expect(200)) as { body: CheckResponse };
    expect(body.wrong).toEqual([outside]);
    expect(body.game.words[0]!.solved).toBe(true);
    expect(body.game.checksLeft).toBe(2);

    await check().expect(200);
    await check().expect(200);
    await check().expect(409, { code: 'NO_CHECKS_LEFT' });
  });

  it('gives nothing away on hardcore until it is solved', async () => {
    const game = await create('hardcore');
    const solution = await solutionFor(game);
    const cell = cellsOf(game, 0)[0]!;
    const body = { letters: game.letters, elapsedSeconds: 0 };
    await agent.post(`/api/games/${game.id}/check`).send(body).expect(409);
    await agent
      .post(`/api/games/${game.id}/hint`)
      .send({ ...body, cell })
      .expect(409);

    const almost = await save(game, setLetter(solution, cell, wrongLetter(solution, cell)));
    expect(almost.completedAt).toBeNull();
    expect(almost.words.some((word) => word.solved)).toBe(false);

    const done = await save(game, solution);
    expect(done.completedAt).not.toBeNull();
    expect(done.words.every((word) => word.solved)).toBe(true);
    expect(themesOf(done)).toEqual(new Set(['music', 'art', null]));
  });

  it('reveals a cell with a hint, once per cell and up to the limit', async () => {
    const game = await create('normal');
    const solution = await solutionFor(game);
    const cells = filledCells(solution);
    const hint = (cell: number) =>
      agent
        .post(`/api/games/${game.id}/hint`)
        .send({ letters: game.letters, elapsedSeconds: 0, cell });

    const first = (await hint(cells[0]!).expect(200)).body as Game;
    expect(first.letters[cells[0]!]).toBe(solution[cells[0]!]);
    expect(first.hintsLeft).toBe(4);
    expect(((await hint(cells[0]!).expect(200)).body as Game).hintsLeft).toBe(4);

    await hint(solution.indexOf('.')).expect(400);
    // Far from each other, so that hints never complete a word by themselves.
    for (const cell of [10, 20, 30, 40]) await hint(cells[cell]!).expect(200);
    await hint(cells[50]!).expect(409, { code: 'NO_HINTS_LEFT' });
  });

  it('ignores letters outside the words and rejects a grid of another size', async () => {
    const game = await create('normal');
    const solution = await solutionFor(game);
    const saved = await save(game, 'A'.repeat(solution.length));
    expect(saved.letters.replaceAll('A', '.')).toBe(game.letters);
    expect(saved.letters.indexOf('.')).toBe(solution.indexOf('.'));
    await agent
      .put(`/api/games/${game.id}/letters`)
      .send({ letters: 'A', elapsedSeconds: 0 })
      .expect(400);
  });

  it('keeps the time between what was saved and what the clock allows', async () => {
    const game = await create('normal');
    expect((await save(game, game.letters, 99_999)).elapsedSeconds).toBeLessThan(60);
  });

  it('does not change once solved', async () => {
    const game = await create('easy');
    const done = await save(game, await solutionFor(game));
    expect(await save(game, game.letters, 500)).toEqual(done);
  });
});

describe('the crossword of the day', () => {
  const daily = async () =>
    (await agent.post('/api/games/daily').send({ locale: 'en', level: 'easy' }).expect(200))
      .body as Game;

  it('mixes every main theme, is the same for everyone and opens only once a day', async () => {
    const mine = await daily();
    expect(mine.themes).toHaveLength(10);
    expect(mine.dailyDate).toBe(localDate(TIMEZONE));
    expect((await daily()).id).toBe(mine.id);

    await signUp();
    const theirs = await daily();
    expect(theirs.id).not.toBe(mine.id);
    expect(theirs.words).toEqual(mine.words);
  });
});

describe('the list of games', () => {
  it('has the ones in progress and the daily ones from today', async () => {
    const list = async () => (await agent.get('/api/games').expect(200)).body as GameSummary[];
    const started = await create('normal');
    const solution = await solutionFor(started);
    await save(started, only(solution, cellsOf(started, 0)));
    const solved = await create('normal');
    await save(solved, await solutionFor(solved));
    await create('normal'); // Never played.

    const response = await agent.post('/api/games/daily').send({ locale: 'es', level: 'easy' });
    const daily = response.body as Game;
    await save(daily, await solutionFor(daily));

    const summaries = await list();
    expect(summaries.map((game) => game.id)).toEqual([daily.id, started.id]);
    expect(summaries[0]).toMatchObject({ progress: 1, completedAt: expect.any(String) });
    expect(summaries[1]!.progress).toBeGreaterThan(0);
    expect(summaries[1]!.progress).toBeLessThan(1);
  });
});

describe('stats', () => {
  const stats = async () => (await agent.get('/api/stats').expect(200)).body as Stats;

  it('start from zero', async () => {
    expect(await stats()).toMatchObject({
      today: localDate(TIMEZONE),
      currentStreak: 0,
      bestStreak: 0,
      recentDays: [],
      solved: 0,
      solvedWithoutHelp: 0,
      totalSeconds: 0,
    });
  });

  it('count a day as played with the first move, not by opening a game', async () => {
    const today = localDate(TIMEZONE);
    await db.insert(playDays).values(
      [addDays(today, -1), addDays(today, -2), addDays(today, -4)].map((day) => ({
        userId,
        day,
      })),
    );
    const game = await create('normal');
    expect(await stats()).toMatchObject({ currentStreak: 2, bestStreak: 2 });

    await save(game, only(await solutionFor(game), cellsOf(game, 0)));
    expect(await stats()).toMatchObject({ currentStreak: 3, bestStreak: 3, solved: 0 });
    expect((await stats()).recentDays.at(-1)).toBe(today);
  });

  it('add up solved games, help, levels and themes', async () => {
    const alone = await create('normal');
    await save(alone, await solutionFor(alone));
    const helped = await create('easy', ['food']);
    const solution = await solutionFor(helped);
    const cell = filledCells(solution).find((c) => !helped.locked.includes(c))!;
    await agent
      .post(`/api/games/${helped.id}/hint`)
      .send({ letters: helped.letters, elapsedSeconds: 0, cell })
      .expect(200);
    await save(helped, solution);

    const result = await stats();
    expect(result).toMatchObject({ solved: 2, solvedWithoutHelp: 1, dailiesSolved: 0 });
    expect(result.levels.map(({ level, solved }) => [level, solved])).toEqual([
      ['easy', 1],
      ['normal', 1],
      ['hard', 0],
      ['hardcore', 0],
    ]);
    const words = Object.fromEntries(result.themes.map(({ theme, words }) => [theme, words]));
    expect(words.food).toBe(themedWords(helped));
    expect(words.music! + words.art!).toBe(themedWords(alone));
    expect(words.sports).toBe(0);
  });
});
