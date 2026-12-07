// Helpers shared by the content tests: deterministic boards, runs with chosen totems, score shortcuts.
import { expect } from 'vitest';
import { act, makeTotem, newRun, scoreChain, totemDef, type ItemUse, type NewRunOptions, type RunState, type Tile } from '../src/core';
import { stream } from '../src/core/rng';

export const KIND: Record<string, string> = { b: 'banane', f: 'fraise', r: 'raisin', k: 'kiwi', m: 'myrtille', o: 'orange', c: 'cerise', a: 'ananas' };
const FILLER = ['orange', 'cerise', 'ananas'];

export interface StartOpts extends Partial<NewRunOptions> {
  totems?: string[];
  /** Predator of the branch: the run is moved to the third branch of the étage. */
  boss?: string;
  noix?: number;
  /** Stays in the map instead of starting the branch. */
  map?: boolean;
}

export function start(opts: StartOpts = {}): RunState {
  let run = newRun({ seed: opts.seed ?? 'kit', mode: 'normal', troupe: opts.troupe ?? 'empereur', altitude: opts.altitude ?? 0, locked: opts.locked });
  const rand = stream(run.rng, 'misc');
  for (const id of opts.totems ?? []) {
    const inst = makeTotem(run, id, rand);
    run.totems.push(inst);
    totemDef(id).onBuy?.(run, inst);
  }
  if (opts.noix !== undefined) run.noix = opts.noix;
  if (opts.boss) {
    run.branch = 2;
    run.boss = opts.boss;
  }
  if (!opts.map) run = act(run, { a: 'start' }).run;
  return run;
}

/** Puts a hand-made board on the run; the old tiles go back to the bag so deck and tiles in play stay in step. */
export function boardFrom(run: RunState, rows: string[], mods: Record<number, string> = {}): void {
  const b = run.b!;
  const { cols, rows: nrows } = b.rules;
  expect(rows).toHaveLength(nrows);
  // The displaced tiles leave the run, so the verger keeps its size.
  const gone = new Set(b.board.filter(Boolean).map((t) => t!.id));
  run.deck = run.deck.filter((t) => !gone.has(t.id));
  b.board = [];
  rows.forEach((line, r) => {
    expect(line).toHaveLength(cols);
    [...line].forEach((ch, c) => {
      const cell = r * cols + c;
      const kind = ch === '.' ? FILLER[(r + 2 * c) % 3] : KIND[ch];
      const tile: Tile = { id: run.nextId++, kind };
      if (mods[cell]) tile.mod = mods[cell];
      run.deck.push({ ...tile });
      b.board.push(tile);
    });
  });
}

export const ALL_B = ['bbbbbb', 'bbbbbb', 'bbbbbb', 'bbbbbb', 'bbbbbb', 'bbbbbb'];
export const cell = (r: number, c: number, cols = 6): number => r * cols + c;
export const line = (r: number, c0: number, n: number, cols = 6): number[] => Array.from({ length: n }, (_, i) => r * cols + c0 + i);
export const cellsOf = (pairs: [number, number][], cols = 6): number[] => pairs.map(([r, c]) => r * cols + c);

export const score = (run: RunState, path: number[], rand: (() => number) | null = null) => scoreChain(run, path, rand);

/** Base values of a plain level-1 chain of n tiles: Pulpe and Zeste. */
export const base = (n: number): { p: number; z: number } => ({ p: 10 * (n - 2) + 5 * n, z: n - 2 });

export function expectScore(run: RunState, path: number[], p: number, z: number, rand: (() => number) | null = null): void {
  const res = score(run, path, rand);
  expect({ p: res.pulpe, z: res.zeste }).toEqual({ p, z });
  expect(res.score).toBe(Math.floor(p * z));
}

/** Makes the quota trivial so the next chain wins the branch. */
export const easyQuota = (run: RunState): void => { run.b!.quota = 1; };
export const hugeQuota = (run: RunState): void => { run.b!.quota = 1e12; };

export function chain(run: RunState, path: number[]) {
  return act(run, { a: 'chain', path });
}

export function useItem(run: RunState, id: string, use?: ItemUse) {
  run.items.push(id);
  return act(run, { a: 'item', index: run.items.length - 1, use });
}

export function tilesInPlay(run: RunState): Tile[] {
  const b = run.b!;
  return [...b.bag, ...b.discard, ...(b.board.filter(Boolean) as Tile[])];
}

export function expectConsistent(run: RunState): void {
  const tiles = run.b ? tilesInPlay(run) : run.deck;
  expect(tiles.length).toBe(run.deck.length);
  expect(new Set(tiles.map((t) => t.id)).size).toBe(tiles.length);
}
