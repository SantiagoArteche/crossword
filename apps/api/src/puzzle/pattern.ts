import type { Direction } from '@tintas/contracts';
import type { Rng } from './rng.js';

/** A run of cells between blocks, where a word goes. */
export interface Slot {
  direction: Direction;
  row: number;
  col: number;
  cells: number[];
}

/** Share of the grid taken by blocks, as in a newspaper. */
const BLOCKS = 0.247;
const LONGEST_WORD = { base: 5, perRow: 1 / 3 };
const STEPS = 3000;
const COOLING = 0.9985;

/** Every run of white cells in a square grid, single cells included. */
export function runsOf(blocks: Uint8Array, size: number): Slot[] {
  const runs: Slot[] = [];
  for (const direction of ['across', 'down'] as const) {
    for (let line = 0; line < size; line++) {
      let cells: number[] = [];
      for (let i = 0; i <= size; i++) {
        const cell = direction === 'across' ? line * size + i : i * size + line;
        if (i < size && !blocks[cell]) {
          cells.push(cell);
        } else if (cells.length > 0) {
          const start = cells[0]!;
          runs.push({ direction, row: Math.floor(start / size), col: start % size, cells });
          cells = [];
        }
      }
    }
  }
  return runs;
}

/**
 * Draws the blocks of a grid, or gives up. They look the same upside down, leave no words of two
 * letters nor cells without a word, and keep the grid in one piece.
 */
export function drawBlocks(size: number, rng: Rng): Uint8Array | undefined {
  const blocks = new Uint8Array(size * size);
  const half = Math.floor(blocks.length / 2);
  const longest = Math.round(LONGEST_WORD.base + size * LONGEST_WORD.perRow);
  const put = (cell: number, value: 0 | 1) => {
    blocks[cell] = value;
    blocks[blocks.length - 1 - cell] = value;
  };

  const placed: number[] = [];
  while (placed.length < Math.round((blocks.length * BLOCKS) / 2)) {
    const cell = Math.floor(rng() * half);
    if (blocks[cell]) continue;
    put(cell, 1);
    placed.push(cell);
  }

  // Simulated annealing: moves blocks around, less and less willing to make things worse.
  let cost = flawsOf(blocks, size, longest);
  let temperature = 2;
  for (let step = 0; step < STEPS; step++, temperature *= COOLING) {
    const i = Math.floor(rng() * placed.length);
    const from = placed[i]!;
    const to = Math.floor(rng() * half);
    if (blocks[to]) continue;
    put(from, 0);
    put(to, 1);
    const next = flawsOf(blocks, size, longest);
    if (next <= cost || rng() < Math.exp((cost - next) / temperature)) {
      cost = next;
      placed[i] = to;
    } else {
      put(to, 0);
      put(from, 1);
    }
  }
  return cost < SERIOUS && isConnected(blocks, size) ? blocks : undefined;
}

const SERIOUS = 100;

/** How bad a pattern is: `SERIOUS` or more if it cannot be used, less if it is only ugly. */
function flawsOf(blocks: Uint8Array, size: number, longest: number): number {
  const at = (row: number, col: number) =>
    row < 0 || col < 0 || row >= size || col >= size ? 1 : blocks[row * size + col]!;
  let ugly = 0;
  let serious = 0;
  for (let line = 0; line < size; line++) {
    let across = 0;
    let down = 0;
    for (let i = 0; i <= size; i++) {
      if (!at(line, i)) across++;
      else {
        if (across === 2 || across > longest) serious++;
        across = 0;
      }
      if (!at(i, line)) down++;
      else {
        if (down === 2 || down > longest) serious++;
        down = 0;
      }
      if (i === size) continue;

      const right = at(line, i + 1);
      const below = at(line + 1, i);
      if (at(line, i)) {
        const touching = (i + 1 < size ? right : 0) + (line + 1 < size ? below : 0);
        ugly += touching * 0.35;
        if (touching === 2 && at(line + 1, i + 1)) ugly += 3;
      } else {
        const loose = Number(at(line, i - 1) && right) + Number(at(line - 1, i) && below);
        if (loose === 1) ugly += 0.1;
        if (loose === 2) serious++;
      }
    }
  }
  return serious * SERIOUS + ugly;
}

function isConnected(blocks: Uint8Array, size: number): boolean {
  const pending = [blocks.indexOf(0)];
  const seen = new Set(pending);
  while (pending.length > 0) {
    const cell = pending.pop()!;
    const neighbours = [cell - size, cell + size];
    if (cell % size > 0) neighbours.push(cell - 1);
    if ((cell + 1) % size > 0) neighbours.push(cell + 1);
    for (const next of neighbours) {
      if (blocks[next] !== 0 || seen.has(next)) continue;
      seen.add(next);
      pending.push(next);
    }
  }
  return seen.size === blocks.filter((block) => !block).length;
}
