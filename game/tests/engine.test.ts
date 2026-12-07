import { describe, expect, it } from 'vitest';
import './engine-stubs';
import { hex } from '../src/core/hex';
import { act, newRun, previewDay } from '../src/core/run';
import type { RunState, Tile } from '../src/core/types';
import { bestMove } from '../sim/bot';

const H = hex(3);
const at = (q: number, r: number): number => H.index(q, r)!;

function start(seed = 'test'): RunState {
  return act(newRun({ seed, mode: 'normal', troupe: 'empereur', altitude: 0 }), { a: 'start' }).run;
}

/** A started branch on a bare clearing: no rock, chosen tamarins, chosen hand, a high quota. */
function bare(tamarins: number[], hand: Tile['kind'][], seed = 'bare'): RunState {
  const run = start(seed);
  const b = run.b!;
  b.rocks.fill(false);
  b.fruits.fill(null);
  b.hunters = [];
  b.tamarins = tamarins.map((cell, id) => ({ id, cell, scared: 0 }));
  b.hand = hand.map((kind, i) => ({ id: 9000 + i, kind }));
  b.quota = 1e9;
  return run;
}

const place = (run: RunState, hand: number, cell: number) => act(run, { a: 'place', hand, cell });

describe('engine: the clearing', () => {
  it('deals a clearing, a troupe and a hand', () => {
    const run = start();
    const b = run.b!;
    expect(b.fruits).toHaveLength(37);
    expect(b.tamarins).toHaveLength(3);
    expect(b.rocks.filter(Boolean)).toHaveLength(4);
    expect(b.hand).toHaveLength(3);
    expect(b.daysLeft).toBe(10);
    for (const t of b.tamarins) expect(H.dist(H.center, t.cell)).toBe(1);
  });

  it('is deterministic for a seed', () => {
    const play = (seed: string) => {
      let run = start(seed);
      for (let i = 0; i < 6 && run.phase === 'branch'; i++) run = act(run, bestMove(run, 1)).run;
      return JSON.stringify(run);
    };
    expect(play('same')).toBe(play('same'));
  });

  it('refuses an occupied cell', () => {
    const run = bare([at(0, 0)], ['banane']);
    expect(() => place(run, 0, at(0, 0))).toThrow();
  });
});

describe('engine: a day', () => {
  it('a ripe fruit next to a tamarin is eaten the same day', () => {
    const run = bare([at(0, 0)], ['banane']);
    const { run: next, events } = place(run, 0, at(1, 0));
    expect(events.some((e) => e.t === 'eat')).toBe(true);
    expect(next.b!.tamarins[0].cell).toBe(at(1, 0));
    expect(next.b!.fruits[at(1, 0)]).toBeNull();
    expect(next.b!.score).toBe(8);
    expect(next.b!.daysLeft).toBe(9);
  });

  it('an unripe fruit waits, then is eaten when ripe', () => {
    let run = bare([at(0, 0)], ['fraise', 'banane']);
    run = place(run, 0, at(1, 0)).run;
    expect(run.b!.score).toBe(0);
    expect(run.b!.fruits[at(1, 0)]?.wait).toBe(0);
    run = act(run, { a: 'rest' }).run;
    expect(run.b!.score).toBe(12);
  });

  it('a tamarin steps toward a ripe fruit two cells away', () => {
    const run = bare([at(0, 0)], ['banane']);
    const { run: next, events } = place(run, 0, at(2, 0));
    expect(events.some((e) => e.t === 'eat')).toBe(false);
    expect(H.dist(next.b!.tamarins[0].cell, at(2, 0))).toBe(1);
  });

  it('ignores fruit beyond its sight', () => {
    const run = bare([at(0, 0)], ['banane']);
    const next = place(run, 0, at(3, 0)).run;
    expect(next.b!.tamarins[0].cell).toBe(at(0, 0));
  });

  it('two fruits ripe on the same day feed two tamarins: ×2 Zeste and the same-fruit bonus', () => {
    let run = bare([at(-1, 0), at(1, 0)], ['banane', 'banane']);
    // Out of sight of both, so nothing moves while we set up.
    run.b!.rules.sight = 1;
    run.b!.fruits[at(-2, 0)] = { tile: { id: 9200, kind: 'banane' }, wait: 1 };
    run.b!.fruits[at(2, 0)] = { tile: { id: 9201, kind: 'banane' }, wait: 1 };
    const { events } = act(run, { a: 'rest' });
    expect(events.filter((e) => e.t === 'eat')).toHaveLength(0);
    const next = act(run, { a: 'rest' }).run;
    const { events: e2, run: r2 } = act(next, { a: 'rest' });
    const total = e2.find((e) => e.t === 'total');
    expect(total && total.t === 'total' && total.eaters).toBe(2);
    // Pulpe 8 + 8, Zeste 2 for two eaters + 1 for the same fruit.
    expect(r2.b!.score).toBe(16 * 3);
  });

  it('the preview gives the exact score of the day', () => {
    const run = bare([at(0, 0), at(2, -1)], ['banane', 'kiwi', 'fraise']);
    for (const cell of [at(1, 0), at(1, -1), at(-1, 0)]) {
      const p = previewDay(run, 0, cell)!;
      expect(p.score).toBe(place(run, 0, cell).run.b!.score);
    }
  });

  it('loses when the days run out below the quota', () => {
    let run = bare([at(0, 0)], ['banane']);
    for (let i = 0; i < 10; i++) run = act(run, { a: 'rest' }).run;
    expect(run.phase).toBe('lost');
  });

  it('wins as soon as the quota is reached, with a noix per day left', () => {
    const run = bare([at(0, 0)], ['banane']);
    run.b!.quota = 5;
    const next = place(run, 0, at(1, 0)).run;
    expect(next.phase).toBe('reward');
    expect(next.reward!.lines.some((l) => l.label.startsWith('Jours restants (9)'))).toBe(true);
  });

  it('Balancer throws the hand and draws a new one without using a day', () => {
    const run = start();
    const before = run.b!.hand.map((t) => t.id);
    const next = act(run, { a: 'toss' }).run;
    expect(next.b!.tossesLeft).toBe(run.b!.tossesLeft - 1);
    expect(next.b!.daysLeft).toBe(run.b!.daysLeft);
    expect(next.b!.hand.map((t) => t.id)).not.toEqual(before);
  });
});

describe('engine: hunters', () => {
  it('a hunter steps toward the nearest tamarin and freezes it when next to it', () => {
    let run = bare([at(0, 0)], ['banane']);
    run.b!.hunters = [{ id: 0, cell: at(2, 0), rest: 0 }];
    run = act(run, { a: 'rest' }).run;
    expect(run.b!.hunters[0].cell).toBe(at(1, 0));
    const { run: next, events } = act(run, { a: 'rest' });
    expect(events.some((e) => e.t === 'scare')).toBe(true);
    expect(next.b!.tamarins[0].scared).toBe(2);
    // Frozen: it ignores a ripe fruit next to it.
    next.b!.hand = [{ id: 9300, kind: 'banane' }];
    const frozen = place(next, 0, at(-1, 0)).run;
    expect(frozen.b!.score).toBe(0);
  });

  it('cannot walk through fruits', () => {
    let run = bare([at(0, 0)], ['banane']);
    run.b!.hunters = [{ id: 0, cell: at(3, 0), rest: 0 }];
    // A wall of unripe kiwis between the hunter and the troupe.
    for (const c of [at(2, 0), at(2, -1), at(3, -1), at(2, 1)]) run.b!.fruits[c] = { tile: { id: 9400 + c, kind: 'kiwi' }, wait: 3 };
    run = act(run, { a: 'rest' }).run;
    expect(run.b!.hunters[0].cell).toBe(at(3, 0));
  });
});

describe('engine: the bot', () => {
  it('finds the obvious meal', () => {
    const run = bare([at(0, 0)], ['banane']);
    const a = bestMove(run, 1);
    expect(a.a).toBe('place');
    const next = act(run, a).run;
    expect(next.b!.score).toBeGreaterThan(0);
  });
});
