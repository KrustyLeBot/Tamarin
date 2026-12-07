// Helpers shared by the content tests: a clearing built by hand (tamarins, fruits, rocks, hand) and
// the days played through `act`, so every test checks a real effect, not a hook in isolation.
import { expect } from 'vitest';
import {
  act, hex, makeTotem, newRun, previewDay, totemDef, troupeCells,
  type Action, type GameEvent, type ItemUse, type NewRunOptions, type RunState, type Tile,
} from '../src/core';
import { stream } from '../src/core/rng';

export type Axial = [q: number, r: number];

export const cellOf = (run: RunState, [q, r]: Axial): number => {
  const i = hex(run.b?.rules.radius ?? 3).index(q, r);
  if (i === undefined) throw new Error(`No cell at ${q},${r}`);
  return i;
};

/** Axial neighbour directions, the same order as core/hex. */
export const DIR: Axial[] = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
export const step = ([q, r]: Axial, dir: number, n = 1): Axial => [q + DIR[dir][0] * n, r + DIR[dir][1] * n];

export interface StartOpts extends Partial<NewRunOptions> {
  totems?: string[];
  /** Predator of the branch: the run is moved to the third branch of the étage. */
  boss?: string;
  etage?: number;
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
  if (opts.etage) run.etage = opts.etage;
  if (opts.boss) {
    run.branch = 2;
    run.boss = opts.boss;
  }
  if (!opts.map) run = act(run, { a: 'start' }).run;
  return run;
}

export interface FruitSpec {
  at: Axial;
  kind: string;
  /** Days before it is ripe; default 0. */
  wait?: number;
  mod?: string;
  bonus?: number;
}

export interface Scene {
  /** Tamarin cells, in moving order. */
  tamarins?: Axial[];
  rocks?: Axial[];
  fruits?: FruitSpec[];
  /** Kinds of the hand (strings) or full tiles. */
  hand?: (string | { kind: string; mod?: string; bonus?: number })[];
  hunters?: Axial[];
}

/** An empty clearing with only what the scene lists; deck and fruits in play stay in step. */
export function arrange(run: RunState, scene: Scene): RunState {
  const out = structuredClone(run);
  const b = out.b!;
  const keep = (tile: Tile): Tile => {
    const t: Tile = { id: out.nextId++, kind: tile.kind };
    if (tile.mod) t.mod = tile.mod;
    if (tile.bonus) t.bonus = tile.bonus;
    out.deck.push({ ...t });
    return t;
  };
  // Whatever stood on the clearing or in the hand leaves the run.
  const gone = new Set<number>();
  for (const f of b.fruits) if (f) gone.add(f.tile.id);
  if (scene.hand) for (const t of b.hand) gone.add(t.id);
  out.deck = out.deck.filter((t) => !gone.has(t.id));
  b.bag = b.bag.filter((t) => !gone.has(t.id));
  b.discard = b.discard.filter((t) => !gone.has(t.id));
  b.fruits = b.fruits.map(() => null);
  b.rocks = b.rocks.map(() => false);
  b.hunters = [];
  for (const at of scene.rocks ?? []) b.rocks[cellOf(out, at)] = true;
  for (const f of scene.fruits ?? []) {
    b.fruits[cellOf(out, f.at)] = { tile: keep({ id: 0, kind: f.kind, mod: f.mod, bonus: f.bonus }), wait: f.wait ?? 0 };
  }
  if (scene.tamarins) b.tamarins = scene.tamarins.map((at, id) => ({ id, cell: cellOf(out, at), scared: 0 }));
  if (scene.hunters) b.hunters = scene.hunters.map((at, id) => ({ id, cell: cellOf(out, at), rest: 0 }));
  if (scene.hand) {
    b.hand = scene.hand.map((h) => keep({ id: 0, ...(typeof h === 'string' ? { kind: h } : h) }));
  }
  return out;
}

/** Starts a branch and arranges it. */
export const scene = (scn: Scene, opts: StartOpts = {}): RunState => arrange(start(opts), scn);

export interface Played {
  run: RunState;
  events: GameEvent[];
}

export const place = (run: RunState, hand: number, at: Axial): Played => act(run, { a: 'place', hand, cell: cellOf(run, at) });
export const rest = (run: RunState): Played => act(run, { a: 'rest' });

export function totalOf(events: GameEvent[]): Extract<GameEvent, { t: 'total' }> | undefined {
  return events.find((e): e is Extract<GameEvent, { t: 'total' }> => e.t === 'total');
}

/** Pulpe, Zeste and eaters of the festin that day. */
export function feast(played: Played): { p: number; z: number; eaters: number; score: number } {
  const t = totalOf(played.events);
  expect(t, 'a festin was expected').toBeDefined();
  return { p: t!.pulpe, z: t!.zeste, eaters: t!.eaters, score: t!.score };
}

export const noFeast = (played: Played): boolean => totalOf(played.events) === undefined;

/** A huge quota keeps a branch open however well it scores. */
export const hugeQuota = (run: RunState): RunState => {
  const out = structuredClone(run);
  out.b!.quota = 1e12;
  return out;
};

export function useItem(run: RunState, id: string, use?: ItemUse): Played {
  const r = structuredClone(run);
  r.items.push(id);
  return act(r, { a: 'item', index: r.items.length - 1, use });
}

export function inPlayTiles(run: RunState): Tile[] {
  const b = run.b!;
  return [...b.hand, ...b.bag, ...b.discard, ...(b.fruits.filter(Boolean).map((f) => f!.tile))];
}

/** The deck and the fruits in play are the same cards. */
export function expectConsistent(run: RunState): void {
  const tiles = run.b ? inPlayTiles(run) : run.deck;
  expect(tiles.length).toBe(run.deck.length);
  expect(new Set(tiles.map((t) => t.id)).size).toBe(tiles.length);
  expect([...tiles].map((t) => t.id).sort()).toEqual(run.deck.map((t) => t.id).sort());
}

export const act1 = (run: RunState, action: Action): Played => act(run, action);

export { troupeCells };

/** One greedy day: the placement with the best previewed score (first one on ties), or a rest. */
export function botDay(run: RunState): Action {
  const b = run.b!;
  let best: { hand: number; cell: number; score: number } | null = null;
  for (let hand = 0; hand < b.hand.length; hand++) {
    for (let cell = 0; cell < b.fruits.length; cell++) {
      const p = previewDay(run, hand, cell);
      if (p && (!best || p.score > best.score)) best = { hand, cell, score: p.score };
    }
  }
  return best ? { a: 'place', hand: best.hand, cell: best.cell } : { a: 'rest' };
}
