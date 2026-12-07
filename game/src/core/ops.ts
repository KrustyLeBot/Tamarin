// Mutating helpers shared by the engine and by content (items, predators, totems). They keep the
// master deck and the fruits in play (hand, bag, discard, clearing) in step.
import { stream, shuffle } from './rng';
import type { BranchState, KindId, ModId, RunState, Tile } from './types';

/** A copy of the card without anything a branch may have attached to it. */
export function cleanTile(tile: Tile): Tile {
  const out: Tile = { id: tile.id, kind: tile.kind };
  if (tile.mod) out.mod = tile.mod;
  if (tile.bonus) out.bonus = tile.bonus;
  return out;
}

export function inPlay(b: BranchState): Tile[] {
  const out: Tile[] = [...b.hand, ...b.bag, ...b.discard];
  for (const f of b.fruits) if (f) out.push(f.tile);
  return out;
}

/** Applies a permanent change to a fruit, in the deck and wherever it currently is. */
export function editTile(run: RunState, id: number, edit: (tile: Tile) => void): void {
  const master = run.deck.find((t) => t.id === id);
  if (master) edit(master);
  if (run.b) for (const t of inPlay(run.b)) if (t.id === id) edit(t);
}

export function addTile(run: RunState, kind: KindId, mod?: ModId): Tile {
  const tile: Tile = { id: run.nextId++, kind };
  if (mod) tile.mod = mod;
  run.deck.push(tile);
  if (run.b) run.b.discard.push(cleanTile(tile));
  return tile;
}

/** Removes a fruit from the run for good. */
export function destroyTile(run: RunState, id: number): void {
  run.deck = run.deck.filter((t) => t.id !== id);
  const b = run.b;
  if (!b) return;
  b.hand = b.hand.filter((t) => t.id !== id);
  b.bag = b.bag.filter((t) => t.id !== id);
  b.discard = b.discard.filter((t) => t.id !== id);
  for (let i = 0; i < b.fruits.length; i++) if (b.fruits[i]?.tile.id === id) b.fruits[i] = null;
}

export function levelUp(run: RunState, kind: KindId, levels = 1): void {
  run.kindLevels[kind] = Math.max(1, (run.kindLevels[kind] ?? 1) + levels);
}

function drawOne(run: RunState, b: BranchState): Tile | null {
  if (b.bag.length === 0) {
    if (b.discard.length === 0) return null;
    b.bag = shuffle(stream(run.rng, 'deck'), b.discard);
    b.discard = [];
  }
  return b.bag.pop() ?? null;
}

/** Fills the hand up to the rules' size; returns the ids drawn. */
export function fillHand(run: RunState): number[] {
  const b = run.b!;
  const drawn: number[] = [];
  while (b.hand.length < b.rules.hand) {
    const t = drawOne(run, b);
    if (!t) break;
    b.hand.push(t);
    drawn.push(t.id);
  }
  return drawn;
}

/** Takes a fruit off the clearing into the discard (it comes back when the bag runs out). */
export function removeFruit(run: RunState, cell: number): Tile | null {
  const b = run.b!;
  const f = b.fruits[cell];
  if (!f) return null;
  b.fruits[cell] = null;
  b.discard.push(cleanTile(f.tile));
  return f.tile;
}

/** How many fruits of each kind the deck holds. */
export function deckCounts(run: RunState): Record<KindId, number> {
  const out: Record<KindId, number> = {};
  for (const t of run.deck) out[t.kind] = (out[t.kind] ?? 0) + 1;
  return out;
}
