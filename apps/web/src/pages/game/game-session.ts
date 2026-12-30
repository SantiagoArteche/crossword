import type {
  CheckResponse,
  Direction,
  Game,
  HintRequest,
  SaveGameRequest,
} from '@tintas/contracts';
import { errorCode } from '../../api/client';
import { cellsOf } from '../../components/crossword/geometry';

export const EMPTY = '.';

const SAVE_DELAY_MS = 800;
const RETRY_DELAY_MS = 4000;

export interface GameApi {
  saveGame: (id: string, body: SaveGameRequest) => Promise<Game>;
  checkGame: (id: string, body: SaveGameRequest) => Promise<CheckResponse>;
  hint: (id: string, body: HintRequest) => Promise<Game>;
}

export type GameNotice =
  | { kind: 'all-right' | 'full-but-wrong' | 'offline' }
  | { kind: 'some-wrong'; count: number }
  | { kind: 'error'; code: ReturnType<typeof errorCode> };

export interface GameState {
  /** As last seen by the server, except for the letters and the time. */
  game: Game;
  letters: readonly string[];
  cell: number;
  direction: Direction;
  wrong: ReadonlySet<number>;
  elapsedSeconds: number;
  notice: GameNotice | null;
  /** While a hint or a check is on its way. */
  busy: boolean;
}

/**
 * A crossword being played: the cursor, the letters, the clock and their way to the server.
 * It lives outside React so that typing never waits for a request, and it is an external store.
 */
export class GameSession {
  private state: GameState;
  private readonly listeners = new Set<() => void>();
  private readonly locked = new Set<number>();
  /** Requests go one at a time, so that an old answer never replaces a newer one. */
  private queue: Promise<unknown> = Promise.resolve();
  private unsaved = false;
  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  private clock: ReturnType<typeof setInterval> | undefined;
  /** The cell the player has just selected, until the cursor does anything else. */
  private justSelected: number | undefined;
  /** Cells of each word, in the order of `game.words`. */
  private readonly wordCells: readonly number[][];

  constructor(
    game: Game,
    private readonly api: GameApi,
  ) {
    this.wordCells = game.words.map((word) => cellsOf(word, game.cols));
    game.locked.forEach((cell) => this.locked.add(cell));
    this.state = {
      game,
      letters: [...game.letters],
      cell: this.wordCells[0]![0]!,
      direction: game.words[0]!.direction,
      wrong: new Set(),
      elapsedSeconds: game.elapsedSeconds,
      notice: null,
      busy: false,
    };
    this.goToWord(0);
  }

  // External store

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getState = (): GameState => this.state;

  private set(change: Partial<GameState>): void {
    this.state = { ...this.state, ...change };
    this.listeners.forEach((listener) => listener());
  }

  // Clock

  resume(): void {
    if (this.clock || this.isOver) return;
    this.clock = setInterval(
      () => this.set({ elapsedSeconds: this.state.elapsedSeconds + 1 }),
      1000,
    );
  }

  /** Stops the clock and saves right away: the player may not come back. */
  pause(): void {
    clearInterval(this.clock);
    this.clock = undefined;
    void this.flush();
  }

  // Cursor

  get isOver(): boolean {
    return this.state.game.completedAt !== null;
  }

  /** Position in `game.words` of the word under the cursor. */
  get activeWord(): number {
    return this.wordAt(this.state.cell, this.state.direction)!;
  }

  private wordAt(cell: number, direction: Direction): number | undefined {
    const index = this.state.game.words.findIndex(
      (word, i) => word.direction === direction && this.wordCells[i]!.includes(cell),
    );
    return index === -1 ? undefined : index;
  }

  /**
   * Selecting a cell twice in a row turns the cursor, as in every crossword. The first time never
   * leaves the word being filled in, even if the cursor was already on that cell.
   */
  select(cell: number): void {
    if (cell === this.justSelected) {
      this.turn();
      return;
    }
    const { direction } = this.state;
    const isInActiveWord = this.wordCells[this.activeWord]!.includes(cell);
    this.set({ cell, direction: isInActiveWord ? direction : this.directionFor(cell) });
    this.justSelected = cell;
  }

  /** Of the words through a cell: the one that starts there, or else the one left to finish. */
  private directionFor(cell: number): Direction {
    const { direction } = this.state;
    const words = (['across', 'down'] as const).flatMap((way) => this.wordAt(cell, way) ?? []);
    const starting = words.filter((word) => this.wordCells[word]![0] === cell);
    const unfinished = words.filter((word) => this.hasGaps(word));
    const [only] = [words, starting, unfinished].find((some) => some.length === 1) ?? [];
    return only === undefined ? direction : this.state.game.words[only]!.direction;
  }

  private hasGaps(word: number): boolean {
    return this.wordCells[word]!.some((cell) => this.isEmpty(cell));
  }

  turn(): void {
    const { cell, direction } = this.state;
    const other: Direction = direction === 'across' ? 'down' : 'across';
    if (this.wordAt(cell, other) !== undefined) this.set({ direction: other });
  }

  private moveTo(cell: number): void {
    const { direction } = this.state;
    const other: Direction = direction === 'across' ? 'down' : 'across';
    this.justSelected = undefined;
    this.set({
      cell,
      direction: this.wordAt(cell, direction) === undefined ? other : direction,
    });
  }

  goToWord(index: number): void {
    const cells = this.wordCells[index]!;
    this.justSelected = undefined;
    this.set({
      cell: cells.find((cell) => this.isEmpty(cell)) ?? cells[0]!,
      direction: this.state.game.words[index]!.direction,
    });
  }

  /** Next or previous word, skipping the full ones while there is any other. */
  stepWord(step: 1 | -1): void {
    const total = this.wordCells.length;
    const others = Array.from(
      { length: total - 1 },
      (_, i) => (this.activeWord + step * (i + 1) + total) % total,
    );
    const unfinished = others.find((i) => this.hasGaps(i));
    this.goToWord(unfinished ?? others[0]!);
  }

  /** An arrow key: turns first if the cursor points the other way, then moves. */
  move(rowStep: number, colStep: number): void {
    const { cell, direction, game } = this.state;
    const wanted: Direction = colStep !== 0 ? 'across' : 'down';
    if (wanted !== direction && this.wordAt(cell, wanted) !== undefined) {
      this.set({ direction: wanted });
      return;
    }
    let row = Math.floor(cell / game.cols) + rowStep;
    let col = (cell % game.cols) + colStep;
    while (row >= 0 && row < game.rows && col >= 0 && col < game.cols) {
      const next = row * game.cols + col;
      if (this.wordCells.some((cells) => cells.includes(next))) {
        this.moveTo(next);
        return;
      }
      row += rowStep;
      col += colStep;
    }
  }

  // Letters

  private isEmpty(cell: number): boolean {
    return this.state.letters[cell] === EMPTY;
  }

  /** Writes a letter and moves along the word, but never out of it: that is up to the player. */
  type(letter: string): void {
    if (this.isOver) return;
    const { cell } = this.state;
    const isCorrection = !this.isEmpty(cell);
    this.write(cell, letter);
    this.justSelected = undefined;

    const cells = this.wordCells[this.activeWord]!;
    const position = cells.indexOf(cell);
    const following = cells.slice(position + 1);
    const next = isCorrection
      ? following[0]
      : [...following, ...cells.slice(0, position)].find((other) => this.isEmpty(other));
    if (next !== undefined) this.set({ cell: next });
    // Once the word is full there may be something to print: no need to wait.
    if (!this.hasGaps(this.activeWord)) void this.flush();
  }

  erase(): void {
    if (this.isOver) return;
    this.justSelected = undefined;
    const { cell } = this.state;
    if (!this.locked.has(cell) && !this.isEmpty(cell)) {
      this.write(cell, EMPTY);
      return;
    }
    const cells = this.wordCells[this.activeWord]!;
    const previous = cells[cells.indexOf(cell) - 1];
    if (previous === undefined) return;
    this.set({ cell: previous });
    this.write(previous, EMPTY);
  }

  private write(cell: number, letter: string): void {
    if (this.locked.has(cell) || this.state.letters[cell] === letter) return;
    const letters = [...this.state.letters];
    letters[cell] = letter;
    const wrong = new Set(this.state.wrong);
    wrong.delete(cell);
    this.set({ letters, wrong, notice: null });
    this.unsaved = true;
    this.scheduleSave(SAVE_DELAY_MS);
  }

  private isFull(): boolean {
    return this.wordCells.every((cells) => cells.every((cell) => !this.isEmpty(cell)));
  }

  // Server

  private scheduleSave(delay: number): void {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => void this.flush(), delay);
  }

  /** Saves whatever is pending. */
  flush(): Promise<void> {
    clearTimeout(this.saveTimer);
    return this.enqueue(async () => {
      if (!this.unsaved || this.isOver) return;
      this.unsaved = false;
      try {
        this.accept(await this.api.saveGame(this.state.game.id, this.payload()));
        if (this.state.notice?.kind === 'offline') this.set({ notice: null });
        if (!this.isOver && !this.unsaved && this.isFull()) {
          this.set({ notice: { kind: 'full-but-wrong' } });
        }
      } catch (error) {
        this.unsaved = true;
        const code = errorCode(error);
        if (code === 'NETWORK' || code === 'INTERNAL') {
          this.set({ notice: { kind: 'offline' } });
          this.scheduleSave(RETRY_DELAY_MS);
        } else {
          this.set({ notice: { kind: 'error', code } });
        }
      }
    });
  }

  check(): Promise<void> {
    return this.ask(async () => {
      const { game, wrong } = await this.api.checkGame(this.state.game.id, this.payload());
      this.accept(game);
      this.set({
        wrong: new Set(wrong),
        notice: this.isOver
          ? null
          : wrong.length > 0
            ? { kind: 'some-wrong', count: wrong.length }
            : { kind: 'all-right' },
      });
    });
  }

  /** Reveals the letter under the cursor. */
  hint(): Promise<void> {
    const { cell } = this.state;
    return this.ask(async () => {
      this.accept(await this.api.hint(this.state.game.id, { ...this.payload(), cell }));
      const wrong = new Set(this.state.wrong);
      wrong.delete(cell);
      this.set({ wrong, notice: null });
    });
  }

  private ask(action: () => Promise<void>): Promise<void> {
    if (this.state.busy || this.isOver) return Promise.resolve();
    this.set({ busy: true });
    return this.enqueue(async () => {
      try {
        await action();
      } catch (error) {
        this.set({ notice: { kind: 'error', code: errorCode(error) } });
      } finally {
        this.set({ busy: false });
      }
    });
  }

  private enqueue(task: () => Promise<void>): Promise<void> {
    const result = this.queue.then(task);
    this.queue = result;
    return result;
  }

  private payload(): SaveGameRequest {
    return {
      letters: this.state.letters.join(''),
      elapsedSeconds: this.state.elapsedSeconds,
    };
  }

  /** Takes what the server confirmed without touching what was typed meanwhile. */
  private accept(game: Game): void {
    game.locked.forEach((cell) => this.locked.add(cell));
    const letters = game.completedAt
      ? [...game.letters]
      : this.state.letters.map((letter, cell) =>
          this.locked.has(cell) ? game.letters[cell]! : letter,
        );
    this.set({ game, letters });
    if (game.completedAt) {
      clearInterval(this.clock);
      this.clock = undefined;
      this.set({ elapsedSeconds: game.elapsedSeconds, wrong: new Set(), notice: null });
    }
  }
}
