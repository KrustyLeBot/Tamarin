// Whole runs with forced totems, random items and tosses: nothing may throw, the invariants must hold,
// and over all seeds every totem, predator and item must have been exercised.
import { describe, expect, it } from 'vitest';
import {
  REG, act, canExtend, itemDef, makeTotem, neighbours, newRun, totemDef, type Action, type ItemUse, type RunState,
} from '../src/core';
import { makeRng, pick, randInt, shuffle, stream, type Rand } from '../src/core/rng';
import { bestChain } from '../sim/bot';

const SEEDS = 150;
const GUARD = 2500;
const QUOTA_MULTS = [0.002, 0.05, 0.3, 1];

interface Seen {
  totems: Set<string>;
  bosses: Set<string>;
  items: Set<string>;
  troupes: Set<string>;
  ended: Record<string, number>;
}

function checkInvariants(run: RunState): void {
  const tiles = run.b ? [...run.b.bag, ...run.b.discard, ...run.b.board.filter(Boolean)] : run.deck;
  if (tiles.length !== run.deck.length) throw new Error(`tiles in play ${tiles.length} != deck ${run.deck.length}`);
  if (new Set(tiles.map((t) => t!.id)).size !== tiles.length) throw new Error('duplicate tile id');
  if (!(run.noix >= 0)) throw new Error(`noix ${run.noix}`);
  if (!Number.isFinite(run.stats.totalScore) || run.stats.totalScore < 0) throw new Error('bad total score');
  if (run.b && (!Number.isFinite(run.b.score) || run.b.score < 0)) throw new Error('bad branch score');
  for (const inst of run.totems) if (!REG.totems.has(inst.id)) throw new Error(`unknown totem ${inst.id}`);
}

function randomChain(run: RunState, rand: Rand): number[] | null {
  const b = run.b!;
  const { minChain, diagonals } = b.rules;
  for (let attempt = 0; attempt < 12; attempt++) {
    const first = randInt(rand, b.board.length);
    if (!canExtend(run, [], first)) continue;
    const path = [first];
    const target = minChain + randInt(rand, 5);
    while (path.length < target) {
      const options = neighbours(path[path.length - 1], b.rules, diagonals).filter((c) => canExtend(run, path, c));
      if (options.length === 0) break;
      path.push(pick(rand, options));
    }
    if (path.length >= minChain) return path;
  }
  return null;
}

function itemUse(run: RunState, id: string, rand: Rand): ItemUse | null {
  const def = itemDef(id);
  if (def.where === 'branch' && run.phase !== 'branch') return null;
  if (def.canUse && !def.canUse(run)) return null;
  if (def.target === 'none') return {};
  if (def.target === 'kind') return { kind: pick(rand, run.kinds) };
  const cells = shuffle(rand, run.b!.board.flatMap((t, c) => (t ? [c] : [])));
  const max = def.maxTiles ?? 1;
  return { cells: cells.slice(0, max > 1 ? 2 + randInt(rand, max - 1) : 1) };
}

function useHeld(run: RunState, rand: Rand, seen: Seen, chance: number): RunState {
  for (let i = run.items.length - 1; i >= 0; i--) {
    if (rand() > chance) continue;
    const use = itemUse(run, run.items[i], rand);
    if (!use) continue;
    seen.items.add(run.items[i]);
    run = act(run, { a: 'item', index: i, use }).run;
    checkInvariants(run);
    if (run.phase !== 'branch' && run.phase !== 'map' && run.phase !== 'shop') break;
  }
  return run;
}

/** Five random totems in the row, replacing the ones forced at the previous étage. */
function forceTotems(run: RunState, forced: Set<number>, rand: Rand, seen: Seen): void {
  for (const inst of run.totems.filter((t) => forced.has(t.uid))) totemDef(inst.id).onSell?.(run, inst);
  run.totems = run.totems.filter((t) => !forced.has(t.uid));
  forced.clear();
  const owned = new Set(run.totems.map((t) => t.id));
  const pool = [...REG.totems.values()].filter((d) => !owned.has(d.id) && (!d.kind || run.kinds.includes(d.kind)));
  for (const def of shuffle(rand, pool).slice(0, 5)) {
    const inst = makeTotem(run, def.id, rand);
    run.totems.push(inst);
    forced.add(inst.uid);
    def.onBuy?.(run, inst);
  }
}

function shop(run: RunState, rand: Rand, seen: Seen): RunState {
  const free = REG.items.size ? [...REG.items.keys()] : [];
  for (let i = 0; i < 2 && run.items.length < run.itemSlots; i++) run.items.push(pick(rand, free));
  run = useHeld(run, rand, seen, 0.4);
  for (const offer of [...run.shop!.offers, ...run.shop!.packs, ...(run.shop!.upgrade ? [run.shop!.upgrade] : [])]) {
    if (offer.sold || run.noix < offer.cost || rand() > 0.7) continue;
    if (offer.type === 'totem' && run.totems.length >= run.totemSlots) continue;
    if (offer.type === 'item' && run.items.length >= run.itemSlots) continue;
    run = act(run, { a: 'buy', uid: offer.uid }).run;
    const open = run.shop!.open;
    if (open) {
      const ok = open.choices.flatMap((c, i) => {
        if (c.type === 'totem') return run.totems.length < run.totemSlots ? [i] : [];
        if (c.type === 'item') {
          const def = itemDef(c.item);
          return def.family === 'engrais' && def.target === 'none' || run.items.length < run.itemSlots ? [i] : [];
        }
        return [i];
      });
      run = ok.length ? act(run, { a: 'pick', index: pick(rand, ok) }).run : act(run, { a: 'skipPack' }).run;
    }
    checkInvariants(run);
  }
  if (run.shop && rand() < 0.2 && run.noix >= run.shop.rerollCost + 2) run = act(run, { a: 'reroll' }).run;
  if (run.totems.length > 0 && rand() < 0.1) run = act(run, { a: 'sellTotem', slot: randInt(rand, run.totems.length) }).run;
  return act(run, { a: 'leaveShop' }).run;
}

function branch(run: RunState, rand: Rand, seen: Seen): RunState {
  if (run.b!.boss) seen.bosses.add(run.b!.boss);
  for (let guard = 0; guard < 40 && run.phase === 'branch'; guard++) {
    run = useHeld(run, rand, seen, 0.3);
    if (run.phase !== 'branch') break;
    const b = run.b!;
    if (b.tossesLeft > 0 && rand() < 0.2) {
      const cells = shuffle(rand, b.board.flatMap((t, c) => (t && !t.locked ? [c] : []))).slice(0, 1 + randInt(rand, b.rules.tossSize));
      if (cells.length) {
        run = act(run, { a: 'toss', cells }).run;
        checkInvariants(run);
        if (run.phase !== 'branch') break;
      }
    }
    const path = (rand() < 0.5 ? bestChain(run, 80)?.path : null) ?? randomChain(run, rand) ?? bestChain(run, 4000)?.path;
    if (!path) throw new Error('no chain although the board was declared playable');
    const action: Action = { a: 'chain', path };
    run = act(run, action).run;
    checkInvariants(run);
  }
  return run;
}

function playRun(n: number, seen: Seen): RunState {
  const rng = makeRng(`fuzz-${n}`);
  const rand = stream(rng, 'misc');
  const troupes = [...REG.troupes.keys()];
  const troupe = troupes[n % troupes.length];
  const altitude = randInt(rand, REG.altitudes.length + 1);
  seen.troupes.add(troupe);
  let run = newRun({ seed: `fuzz-${n}`, mode: 'normal', troupe, altitude });
  run.flags.quotaMult = (run.flags.quotaMult ?? 1) * QUOTA_MULTS[n % QUOTA_MULTS.length];
  const bosses = [...REG.bosses.keys()];
  const forced = new Set<number>();
  for (let steps = 0; steps < GUARD && run.phase !== 'lost' && run.phase !== 'won'; steps++) {
    if (run.phase === 'map') {
      if (run.branch === 0) forceTotems(run, forced, rand, seen);
      if (run.branch === 2) run.boss = bosses[(n + run.etage) % bosses.length];
      for (const inst of run.totems) seen.totems.add(inst.id);
      run = useHeld(run, rand, seen, 0.3);
      run = act(run, { a: 'start' }).run;
    } else if (run.phase === 'branch') run = branch(run, rand, seen);
    else if (run.phase === 'reward') run = act(run, { a: 'collect' }).run;
    else if (run.phase === 'shop') run = shop(run, rand, seen);
    for (const inst of run.totems) seen.totems.add(inst.id);
    checkInvariants(run);
  }
  return run;
}

describe('content fuzz', () => {
  it(`plays ${SEEDS} whole runs and exercises every totem, predator and item`, () => {
    const seen: Seen = { totems: new Set(), bosses: new Set(), items: new Set(), troupes: new Set(), ended: {} };
    for (let n = 0; n < SEEDS; n++) {
      const run = playRun(n, seen);
      expect(['lost', 'won'], `seed ${n} ended in ${run.phase}`).toContain(run.phase);
      seen.ended[run.phase] = (seen.ended[run.phase] ?? 0) + 1;
    }
    const missing = (all: Iterable<string>, got: Set<string>) => [...all].filter((id) => !got.has(id));
    expect(missing(REG.totems.keys(), seen.totems)).toEqual([]);
    expect(missing(REG.bosses.keys(), seen.bosses)).toEqual([]);
    expect(missing(REG.items.keys(), seen.items)).toEqual([]);
    expect(missing(REG.troupes.keys(), seen.troupes)).toEqual([]);
    expect(seen.ended.won ?? 0).toBeGreaterThan(0);
  }, 120_000);
});
