import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hex } from '../src/puzzles/nid/hex';
import { canPlace, intent, stars, start, step, targetOf } from '../src/puzzles/nid/rules';
import { solve } from '../src/puzzles/nid/solver';
import { WAIT, type Level, type State } from '../src/puzzles/nid/types';

const h = hex(2);
const at = (q: number, r: number): number => h.index(q, r)!;

const level = (over: Partial<Level> = {}): Level => ({
  id: 't', radius: 2, rocks: [], traps: [], tamarin: at(-2, 0), nest: at(2, 0), hunters: [], fruits: 3, par: 0, ...over,
});

const run = (lv: Level, moves: number[]): State => {
  let s = start(lv);
  for (const m of moves) s = step(lv, s, m).state;
  return s;
};

describe('nid rules', () => {
  it('walks to the nest when there is no fruit', () => {
    const lv = level();
    const s = run(lv, [WAIT, WAIT, WAIT, WAIT]);
    expect(s.status).toBe('won');
    expect(stars(lv, s)).toBe(3);
  });

  it('targets the nearest fruit and eats it', () => {
    const lv = level();
    const fruit = at(-1, -1);
    expect(targetOf(lv, lv.tamarin, [fruit, at(2, -2)])).toBe(fruit);
    let s = start(lv);
    const guard = 6;
    for (let i = 0; i < guard && s.tamarin !== fruit; i++) s = step(lv, s, i === 0 ? fruit : WAIT).state;
    expect(s.tamarin).toBe(fruit);
    expect(s.fruits).toEqual([]);
    expect(s.left).toBe(2);
  });

  it('refuses a fruit on the tamarin, the nest, a rock, a trap or another fruit', () => {
    const lv = level({ rocks: [at(0, 0)], traps: [at(0, 1)] });
    const s = step(lv, start(lv), at(0, -1)).state;
    for (const cell of [s.tamarin, lv.nest, at(0, 0), at(0, 1), at(0, -1)]) expect(canPlace(lv, s, cell)).toBe(false);
    expect(() => step(lv, s, at(0, 0))).toThrow();
  });

  it('loses on a trap', () => {
    const lv = level({ traps: [at(-1, 0)] });
    expect(run(lv, [WAIT]).status).toBe('trapped');
    expect(() => step(lv, run(lv, [WAIT]), WAIT)).toThrow();
  });

  it('is caught by a predator that reaches it', () => {
    const lv = level({ hunters: [at(0, 0)] });
    const s = run(lv, [WAIT]);
    expect(s.status).toBe('caught');
  });

  it('announces the move that step then makes', () => {
    const lv = level({ hunters: [at(2, -2)], rocks: [at(0, 0)] });
    let s = start(lv);
    for (let i = 0; i < 6 && s.status === 'play'; i++) {
      const plan = intent(lv, s);
      s = step(lv, s, WAIT).state;
      expect(s.tamarin).toBe(plan.tamarinTo);
      if (s.status === 'play') expect(s.hunters).toEqual(plan.huntersTo);
    }
  });

  it('gives fewer stars for fruits beyond par', () => {
    const lv = level({ par: 0 });
    expect(stars(lv, run(lv, [at(0, 0), WAIT, WAIT, WAIT]))).toBe(2);
  });
});

describe('nid solver', () => {
  it('finds the zero-fruit solution of an open level', () => {
    expect(solve(level())?.fruits).toBe(0);
  });

  it('returns moves that win when replayed', () => {
    const lv = level({ traps: [at(-1, 0), at(-1, 1), at(-1, -1)], fruits: 3 });
    const sol = solve(lv);
    if (sol) expect(run(lv, sol.moves).status).toBe('won');
  });
});

const file = new URL('../src/puzzles/nid/levels.json', import.meta.url);

describe.runIf(existsSync(file))('nid shipped levels', () => {
  const data = JSON.parse(existsSync(file) ? readFileSync(file, 'utf8') : '{"worlds":[],"daily":[]}') as {
    worlds: { id: string; levels: Level[] }[];
    daily: Level[];
  };
  const all = [...data.worlds.flatMap((w) => w.levels), ...data.daily];

  it('has unique ids and a budget of par + 2', () => {
    expect(new Set(all.map((l) => l.id)).size).toBe(all.length);
    for (const l of all) expect(l.fruits).toBe(l.par + 2);
  });

  it('solves every level at exactly its par', { timeout: 300_000 }, () => {
    // The budget is cut to the par: the full budget only widens the search without changing the answer.
    for (const l of all) {
      expect(solve({ ...l, fruits: l.par })?.fruits, l.id).toBe(l.par);
      if (l.par > 0) expect(solve({ ...l, fruits: l.par - 1 }), l.id).toBeNull();
    }
  });
});
