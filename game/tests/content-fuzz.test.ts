// Whole runs with random content: every action must keep the invariants (deck in step with the cards
// in play, no negative noix, no thrown error from a legal action), whatever totems and items are in play.
import { describe, expect, it } from 'vitest';
import { act, makeTotem, newRun, REG, totemDef, type Action, type RunState } from '../src/core';
import { pick, shuffle, makeRng, stream } from '../src/core/rng';
import { botDay, expectConsistent } from './content-kit';

function invariants(run: RunState): void {
  expect(run.noix).toBeGreaterThanOrEqual(0);
  expect(run.totems.length).toBeLessThanOrEqual(run.totemSlots + 2);
  expectConsistent(run);
  if (run.b) {
    const b = run.b;
    expect(b.fruits).toHaveLength(b.rocks.length);
    const cells = [...b.tamarins.map((t) => t.cell), ...b.hunters.map((h) => h.cell)];
    expect(new Set(cells).size).toBe(cells.length);
    for (const cell of cells) {
      expect(b.rocks[cell]).toBe(false);
      expect(b.fruits[cell]).toBeNull();
    }
  }
}

function playFuzz(seed: string, troupe: string): RunState {
  const rand = stream(makeRng(`fuzz-${seed}`), 'misc');
  let run = newRun({ seed, mode: 'normal', troupe, altitude: Math.floor(rand() * 4) });
  // A random row of totems from the whole registry, kind-gated ones included only when they apply.
  const pool = [...REG.totems.values()].filter((d) => !d.kind || run.kinds.includes(d.kind));
  for (const def of shuffle(rand, pool).slice(0, 5)) {
    if (run.totems.length >= run.totemSlots) break;
    const inst = makeTotem(run, def.id, rand);
    run.totems.push(inst);
    totemDef(def.id).onBuy?.(run, inst);
  }
  for (let guard = 0; guard < 1500 && run.phase !== 'lost' && run.phase !== 'won'; guard++) {
    let action: Action;
    if (run.phase === 'map') action = { a: 'start' };
    else if (run.phase === 'branch') {
      const b = run.b!;
      if (rand() < 0.1 && b.tossesLeft > 0) action = { a: 'toss' };
      else if (rand() < 0.08 && run.items.length) action = itemAction(run, rand);
      else action = rand() < 0.75 ? botDay(run) : { a: 'rest' };
    } else if (run.phase === 'reward') action = { a: 'collect' };
    else if (run.phase === 'shop') {
      const buyable = run.shop!.offers.filter((o) => !o.sold && o.cost <= run.noix);
      const offer = buyable.length ? pick(rand, buyable) : null;
      if (offer && !run.shop!.open && (offer.type !== 'totem' || run.totems.length < run.totemSlots) && (offer.type !== 'item' || run.items.length < run.itemSlots)) {
        action = { a: 'buy', uid: offer.uid };
      } else if (run.shop!.open) action = { a: 'pick', index: 0 };
      else action = { a: 'leaveShop' };
    } else break;
    try {
      run = act(run, action).run;
    } catch (e) {
      // A pack choice can be refused when the pouch or the row is full: leave it.
      if (action.a === 'pick') run = act(run, { a: 'skipPack' }).run;
      else if (action.a === 'item') continue;
      else throw e;
    }
    invariants(run);
    if (run.etage > 4) break;
  }
  return run;
}

/** An item use with plausible targets; may be refused by the item, which the caller tolerates. */
function itemAction(run: RunState, rand: () => number): Action {
  const b = run.b!;
  const def = REG.items.get(run.items[0])!;
  const cells = def.target === 'cells'
    ? (def.id === 'pioche' ? b.rocks.flatMap((r, i) => (r ? [i] : [])) : b.fruits.flatMap((f, i) => (f ? [i] : []))).slice(0, def.maxTargets ?? 1)
    : [];
  const hand = def.target === 'hand' ? [Math.floor(rand() * b.hand.length)] : [];
  return { a: 'item', index: 0, use: { hand, cells } };
}

describe('fuzz: whole runs with random content', () => {
  it.each([...REG.troupes.keys()])('keeps every invariant for the %s troupe', (troupe) => {
    for (let n = 0; n < 3; n++) {
      const run = playFuzz(`${troupe}-${n}`, troupe);
      expect(['branch', 'map', 'shop', 'reward', 'lost', 'won']).toContain(run.phase);
    }
  }, 60_000);

  it('applies every item at least once during a branch without breaking the verger', () => {
    for (const def of REG.items.values()) {
      let run = newRun({ seed: `item-${def.id}`, mode: 'normal', troupe: 'empereur', altitude: 0 });
      run = act(run, { a: 'start' }).run;
      run.b!.quota = 1e9;
      run.items = [def.id];
      const use = itemAction(run, () => 0);
      let after: RunState | null = null;
      try {
        after = act(run, use).run;
      } catch {
        // Not usable in this state (nothing to ripen, no hunter...): fine.
      }
      if (after) {
        invariants(after);
        act(after, botDay(after));
      }
    }
  });
});
