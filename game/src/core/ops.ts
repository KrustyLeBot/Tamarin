// Mutating helpers shared by the engine and by content (items, predators, totems). They keep the
// master deck and the tiles in play (board, bag, discard) in step.
import { cleanTile, colOf } from './board';
import { stream, shuffle } from './rng';
import type { BranchState, KindId, ModId, RunState, Tile } from './types';

export function inPlay(b: BranchState): Tile[] {
  const out: Tile[] = [...b.bag, ...b.discard];
  for (const t of b.board) if (t) out.push(t);
  return out;
}

/** Applies a permanent change to a tile, in the deck and wherever it currently is. */
export function editTile(run: RunState, id: number, edit: (tile: Tile) => void): void {
  const master = run.deck.find((t) => t.id === id);
  if (master) edit(master);
  if (run.b) for (const t of inPlay(run.b)) if (t.id === id) edit(t);
}

export function addTile(run: RunState, kind: KindId, mod?: ModId): Tile {
  const tile: Tile = { id: run.nextId++, kind };
  if (mod) tile.mod = mod;
  run.deck.push(tile);
  if (run.b) run.b.discard.push({ ...tile });
  return tile;
}

/** Removes a tile from the run for good. */
export function destroyTile(run: RunState, id: number): void {
  run.deck = run.deck.filter((t) => t.id !== id);
  const b = run.b;
  if (!b) return;
  b.bag = b.bag.filter((t) => t.id !== id);
  b.discard = b.discard.filter((t) => t.id !== id);
  for (let i = 0; i < b.board.length; i++) if (b.board[i]?.id === id) b.board[i] = null;
}

export function levelUp(run: RunState, kind: KindId, levels = 1): void {
  run.kindLevels[kind] = Math.max(1, (run.kindLevels[kind] ?? 1) + levels);
}

function draw(run: RunState, b: BranchState): Tile | null {
  if (b.bag.length === 0) {
    if (b.discard.length === 0) return null;
    b.bag = shuffle(stream(run.rng, 'deck'), b.discard);
    b.discard = [];
  }
  return b.bag.pop() ?? null;
}

/** Gravity, then new tiles from the bag, column by column from the bottom. */
export function refill(run: RunState): void {
  const b = run.b!;
  const { cols, rows } = b.rules;
  for (let c = 0; c < cols; c++) {
    let write = rows - 1;
    for (let r = rows - 1; r >= 0; r--) {
      const t = b.board[r * cols + c];
      if (!t) continue;
      b.board[r * cols + c] = null;
      b.board[write * cols + c] = t;
      write--;
    }
    for (let r = write; r >= 0; r--) {
      const t = draw(run, b);
      if (!t) break;
      b.board[r * cols + c] = t;
    }
  }
}

/** Takes tiles off the board into the discard (they come back when the bag runs out). */
export function removeCells(run: RunState, cells: number[]): Tile[] {
  const b = run.b!;
  const out: Tile[] = [];
  for (const cell of cells) {
    const t = b.board[cell];
    if (!t) continue;
    b.board[cell] = null;
    out.push(t);
    b.discard.push(cleanTile(t));
  }
  return out;
}

/** Puts every free tile back in the bag and deals the board again. */
export function reshuffleBoard(run: RunState): void {
  const b = run.b!;
  for (let i = 0; i < b.board.length; i++) {
    const t = b.board[i];
    if (!t || t.locked) continue;
    b.board[i] = null;
    b.bag.push(cleanTile(t));
  }
  b.bag.push(...b.discard);
  b.discard = [];
  shuffle(stream(run.rng, 'deck'), b.bag);
  refill(run);
}

export function boardCells(b: BranchState, test: (tile: Tile, cell: number) => boolean): number[] {
  const out: number[] = [];
  b.board.forEach((t, cell) => {
    if (t && test(t, cell)) out.push(cell);
  });
  return out;
}

export const columnOf = (b: BranchState, cell: number): number => colOf(cell, b.rules.cols);

/** How many tiles of each kind the deck holds. */
export function deckCounts(run: RunState): Record<KindId, number> {
  const out: Record<KindId, number> = {};
  for (const t of run.deck) out[t.kind] = (out[t.kind] ?? 0) + 1;
  return out;
}
