import type { Game } from '@tintas/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RequestError } from '../../api/client';
import { GameSession, type GameApi } from './game-session';

/*
 * S O L
 * A . U
 * L I N A
 */
const SOLUTION = 'SOL.A.U.LINA';
const word = (number: number, direction: 'across' | 'down', cell: number, length: number) => ({
  number,
  direction,
  row: Math.floor(cell / 4),
  col: cell % 4,
  length,
  clue: '',
  theme: null,
  solved: false,
});
const GAME: Game = {
  id: 'game',
  locale: 'es',
  level: { id: 'normal', feedback: 'live', hints: 5, checks: null, showsThemes: true },
  themes: ['art'],
  dailyDate: null,
  rows: 3,
  cols: 4,
  words: [
    word(1, 'across', 0, 3),
    word(3, 'across', 8, 4),
    word(1, 'down', 0, 3),
    word(2, 'down', 2, 3),
  ],
  letters: '............',
  locked: [],
  hintsLeft: 5,
  checksLeft: null,
  elapsedSeconds: 10,
  completedAt: null,
};

const api = {
  saveGame: vi.fn<GameApi['saveGame']>(),
  checkGame: vi.fn<GameApi['checkGame']>(),
  hint: vi.fn<GameApi['hint']>(),
};

let session: GameSession;
const lettersNow = () => session.getState().letters.join('');
const typeAll = (letters: string) => [...letters].forEach((letter) => session.type(letter));
/** Fills in the gaps of each word in turn. */
const fillWords = (...gaps: string[]) =>
  gaps.forEach((letters, word) => {
    session.goToWord(word);
    typeAll(letters);
  });

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  api.saveGame.mockImplementation((_, body) =>
    Promise.resolve({
      ...GAME,
      ...body,
      completedAt: body.letters === SOLUTION ? '2026-01-01T00:00:00Z' : null,
    }),
  );
  session = new GameSession(GAME, api);
});

afterEach(() => {
  session.pause();
  vi.useRealTimers();
});

describe('the cursor', () => {
  it('turns when a cell is selected twice in a row', () => {
    expect(session.getState()).toMatchObject({ cell: 0, direction: 'across' });
    session.select(0);
    expect(session.getState().direction).toBe('across');
    session.select(0);
    expect(session.getState().direction).toBe('down');
    session.select(1); // Only an across word goes through this cell.
    expect(session.getState()).toMatchObject({ cell: 1, direction: 'across' });
  });

  it('stays on the chosen word when its cell is selected on the board', () => {
    session.goToWord(2);
    session.select(0);
    typeAll('SAL');
    expect(lettersNow()).toBe('S...A...L...');
  });

  it('takes the word that starts on a cell, or else the one left to finish', () => {
    session.goToWord(1);
    session.select(2); // The last letter of SOL and the first of LUA.
    expect(session.activeWord).toBe(3);
    typeAll('LUA');
    session.goToWord(0);
    session.select(10); // LINA is empty and LUA is full, and neither starts here.
    expect(session.activeWord).toBe(1);
  });

  it('turns before moving with the arrows and jumps over gaps', () => {
    session.move(1, 0);
    expect(session.getState()).toMatchObject({ cell: 0, direction: 'down' });
    session.move(1, 0);
    expect(session.getState().cell).toBe(4);
    session.move(0, 1);
    expect(session.getState().cell).toBe(6);
    session.move(0, 1);
    expect(session.getState().cell).toBe(6);
  });

  it('stays on a word once it is full, and lets it be corrected', () => {
    typeAll('SOL');
    expect(session.getState()).toMatchObject({ cell: 2, direction: 'across' });
    session.select(0);
    typeAll('MI');
    expect(lettersNow()).toBe('MIL.........');
    expect(session.getState()).toMatchObject({ cell: 2, direction: 'across' });
  });

  it('steps to the next word that is not full', () => {
    typeAll('SOL');
    session.goToWord(3);
    session.stepWord(1);
    expect(session.activeWord).toBe(1);
  });

  it('erases the letter under it, or steps back to the previous one', () => {
    typeAll('SO');
    session.erase();
    expect(session.getState().cell).toBe(1);
    expect(lettersNow()).toBe('S...........');
  });
});

describe('saving', () => {
  it('waits for a pause in typing', async () => {
    session.type('S');
    await vi.advanceTimersByTimeAsync(500);
    session.type('O');
    await vi.advanceTimersByTimeAsync(500);
    expect(api.saveGame).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(500);
    expect(api.saveGame).toHaveBeenCalledExactlyOnceWith('game', {
      letters: 'SO..........',
      elapsedSeconds: 10,
    });
  });

  it('keeps what is typed while a save is on its way', async () => {
    const { promise, resolve } = Promise.withResolvers<Game>();
    api.saveGame.mockReturnValueOnce(promise);
    typeAll('SOL');
    await vi.advanceTimersByTimeAsync(0);
    session.goToWord(1);
    session.type('L');
    resolve({ ...GAME, letters: 'SOL.........', locked: [0, 1, 2] });
    await vi.advanceTimersByTimeAsync(0);
    expect(lettersNow()).toBe('SOL.....L...');

    session.select(0);
    session.type('X');
    expect(lettersNow()).toBe('SOL.....L...'); // Locked by the server.
  });

  it('tries again when the connection fails, without losing letters', async () => {
    api.saveGame.mockRejectedValueOnce(new RequestError('NETWORK'));
    session.type('S');
    await vi.advanceTimersByTimeAsync(1000);
    expect(session.getState().notice).toEqual({ kind: 'offline' });
    await vi.advanceTimersByTimeAsync(5000);
    expect(api.saveGame).toHaveBeenCalledTimes(2);
    expect(session.getState().notice).toBeNull();
  });

  it('finishes the game when the server says so and stops the clock', async () => {
    session.resume();
    fillWords('SOL', 'LINA', 'A', 'U');
    await vi.advanceTimersByTimeAsync(0);
    expect(session.isOver).toBe(true);
    const { elapsedSeconds } = session.getState();
    await vi.advanceTimersByTimeAsync(5000);
    expect(session.getState().elapsedSeconds).toBe(elapsedSeconds);
  });

  it('warns when the grid is full but not solved', async () => {
    fillWords('SOL', 'LINA', 'A', 'X');
    await vi.advanceTimersByTimeAsync(0);
    expect(session.isOver).toBe(false);
    expect(session.getState().notice).toEqual({ kind: 'full-but-wrong' });
  });
});

describe('help', () => {
  it('marks wrong letters until they change', async () => {
    api.checkGame.mockImplementation((_, body) =>
      Promise.resolve({ game: { ...GAME, letters: body.letters }, wrong: [1] }),
    );
    typeAll('SX');
    await session.check();
    expect([...session.getState().wrong]).toEqual([1]);
    expect(session.getState().notice).toEqual({ kind: 'some-wrong', count: 1 });
    session.select(1);
    session.type('O');
    expect(session.getState().wrong.size).toBe(0);
  });

  it('reveals the letter under the cursor and tells when there are none left', async () => {
    api.hint.mockResolvedValueOnce({ ...GAME, letters: 'S...........', locked: [0] });
    await session.hint();
    expect(api.hint.mock.lastCall![1].cell).toBe(0);
    expect(lettersNow()).toBe('S...........');

    api.hint.mockRejectedValueOnce(new RequestError('NO_HINTS_LEFT'));
    await session.hint();
    expect(session.getState()).toMatchObject({
      busy: false,
      notice: { kind: 'error', code: 'NO_HINTS_LEFT' },
    });
  });
});
