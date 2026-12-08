import { describe, expect, it } from 'vitest';
import binairo from '../src/puzzles/binairo';
import { generate, SPECS } from '../src/puzzles/binairo/generate';
import { cellIndex } from '../src/puzzles/binairo/lines';
import { isSolved, violations } from '../src/puzzles/binairo/rules';
import { makeSnapshot, readSnapshot } from '../src/puzzles/binairo/snapshot';
import { nextStep, solve, stepsOf } from '../src/puzzles/binairo/solver';
import { countSolutions, countSolutionsFast } from '../src/puzzles/binairo/verify';
import { levelSeed } from '../src/hub/types';

const SEEDS = 30;
const grid = (n: number, rows: Record<number, number[]>): Int8Array => {
  const g = new Int8Array(n * n);
  for (const [r, v] of Object.entries(rows)) v.forEach((x, c) => (g[Number(r) * n + c] = x));
  return g;
};

describe('definition', () => {
  it('declares four difficulties and a daily rotation', () => {
    expect(binairo.difficulties.map((d) => d.id)).toEqual(['facile', 'moyen', 'difficile', 'expert']);
    expect([0, 1, 2, 3, 4, 5, 6].map(binairo.dailyDifficulty)).toEqual(['expert', 'facile', 'facile', 'moyen', 'moyen', 'difficile', 'difficile']);
  });
});

describe('generation', () => {
  it('is deterministic for a seed', () => {
    for (const d of Object.keys(SPECS)) {
      const a = generate(levelSeed('binairo', d, 3), d);
      const b = generate(levelSeed('binairo', d, 3), d);
      expect(Array.from(a.givens)).toEqual(Array.from(b.givens));
      expect(Array.from(a.solution)).toEqual(Array.from(b.solution));
    }
  });

  it('differs between seeds', () => {
    const a = generate('binairo/facile/1', 'facile');
    const b = generate('binairo/facile/2', 'facile');
    expect(Array.from(a.solution)).not.toEqual(Array.from(b.solution));
  });

  for (const d of Object.keys(SPECS)) {
    it(`${d}: ${SEEDS} grids are valid, unique, graded and fast`, () => {
      const spec = SPECS[d];
      let slowest = 0;
      for (let s = 0; s < SEEDS; s++) {
        const t0 = performance.now();
        const p = generate(levelSeed('binairo', d, s), d);
        slowest = Math.max(slowest, performance.now() - t0);
        expect(p.n).toBe(spec.n);
        expect(isSolved(p.solution, p.n)).toBe(true);
        for (let i = 0; i < p.n * p.n; i++) if (p.givens[i]) expect(p.givens[i]).toBe(p.solution[i]);
        // Solvable by logic within the difficulty's allowed techniques, hence unique.
        const res = solve(p.givens, p.n, spec.maxLevel);
        expect(res.solved).toBe(true);
        expect(Array.from(res.cells)).toEqual(Array.from(p.solution));
        expect(res.hardest).toBeLessThanOrEqual(spec.maxLevel);
        expect(res.hardest).toBeGreaterThanOrEqual(spec.minHardest);
        expect(p.hardest).toBe(res.hardest);
        // Independent counts, by search.
        expect(countSolutionsFast(p.givens, p.n)).toBe(1);
        if (p.n <= 10) expect(countSolutions(p.givens, p.n)).toBe(1);
      }
      expect(slowest).toBeLessThan(1500);
    }, 60000);
  }

  it('easy grids never need more than the basic three techniques', () => {
    for (let s = 0; s < SEEDS; s++) {
      const p = generate(levelSeed('binairo', 'facile', s), 'facile');
      const res = solve(p.givens, p.n);
      expect(res.uses.force + res.uses.unique).toBe(0);
    }
  });

  it('expert grids need the uniqueness technique', () => {
    for (let s = 0; s < 5; s++) {
      const p = generate(levelSeed('binairo', 'expert', s), 'expert');
      expect(solve(p.givens, p.n, 3).solved).toBe(false);
    }
  });

  it('the brute-force counters see several solutions on an open grid', () => {
    expect(countSolutions(new Int8Array(16), 4)).toBe(2);
    expect(countSolutionsFast(new Int8Array(16), 4)).toBe(2);
  });
});

describe('techniques', () => {
  it('pairs: two equal neighbours are flanked by the other symbol', () => {
    const steps = stepsOf('pair', grid(6, { 0: [0, 1, 1, 0] }), 6);
    const sets = steps.flatMap((s) => s.sets).filter((x) => x.idx < 6);
    expect(sets).toEqual([{ idx: 0, v: 2 }, { idx: 3, v: 2 }]);
  });

  it('sandwich: X _ X forces the other symbol', () => {
    const steps = stepsOf('sandwich', grid(6, { 2: [2, 0, 2] }), 6);
    expect(steps[0].sets).toEqual([{ idx: cellIndex(6, 'row', 2, 1), v: 1 }]);
  });

  it('count: a line with half of a symbol is completed with the other', () => {
    const steps = stepsOf('count', grid(6, { 0: [1, 0, 0, 1, 2, 1] }), 6);
    expect(steps).toHaveLength(1);
    expect(steps[0].sets).toEqual([{ idx: 1, v: 2 }, { idx: 2, v: 2 }]);
  });

  it('force: a symbol that leaves no legal completion is excluded', () => {
    const steps = stepsOf('force', grid(6, { 0: [1, 0, 0, 0, 0, 1] }), 6);
    expect(steps.flatMap((s) => s.sets).filter((x) => x.idx < 6)).toEqual([{ idx: 1, v: 2 }, { idx: 4, v: 2 }]);
    // The cheaper techniques find nothing there, so the hint falls on force.
    expect(nextStep(grid(6, { 0: [1, 0, 0, 0, 0, 1] }), 6, 2)).toBeNull();
    expect(nextStep(grid(6, { 0: [1, 0, 0, 0, 0, 1] }), 6)!.technique).toBe('force');
  });

  it('unique: a line copying a finished one but two cells must swap them', () => {
    const g = grid(4, { 0: [1, 2, 1, 2], 3: [1, 0, 0, 2] });
    const steps = stepsOf('unique', g, 4);
    expect(steps).toHaveLength(1);
    expect(steps[0].sets).toEqual([{ idx: 13, v: 1 }, { idx: 14, v: 2 }]);
    expect(steps[0].twin).toEqual({ axis: 'row', k: 0 });
  });

  it('hints are sound: every step agrees with the solution', () => {
    for (const d of Object.keys(SPECS)) {
      const p = generate(levelSeed('binairo', d, 7), d);
      const cells = Int8Array.from(p.givens);
      for (let guard = 0; guard < p.n * p.n; guard++) {
        const step = nextStep(cells, p.n);
        if (!step) break;
        for (const { idx, v } of step.sets) {
          expect(v).toBe(p.solution[idx]);
          cells[idx] = v;
        }
      }
      expect(Array.from(cells)).toEqual(Array.from(p.solution));
    }
  });
});

describe('rules', () => {
  it('flags three in a row, an excess count and identical lines', () => {
    const three = violations(grid(6, { 0: [1, 1, 1] }), 6);
    expect(three.rows[0]).toBe(true);
    expect(three.cells.size).toBe(3);
    expect(violations(grid(6, { 1: [1, 0, 1, 0, 1, 0] }), 6).rows[1]).toBe(false);
    expect(violations(grid(6, { 1: [1, 2, 1, 2, 1, 1] }), 6).rows[1]).toBe(true);
    const twins = violations(grid(4, { 0: [1, 2, 1, 2], 2: [1, 2, 1, 2] }), 4);
    expect(twins.rows[0] && twins.rows[2]).toBe(true);
  });

  it('a full valid grid is solved, an invalid one is not', () => {
    const p = generate('binairo/facile/0', 'facile');
    expect(isSolved(p.solution, p.n)).toBe(true);
    const bad = Int8Array.from(p.solution);
    bad[0] = bad[0] === 1 ? 2 : 1;
    expect(isSolved(bad, p.n)).toBe(false);
  });
});

describe('snapshot', () => {
  it('round-trips through JSON', () => {
    const p = generate('binairo/moyen/0', 'moyen');
    const marks = new Array(p.n * p.n).fill(0);
    const free = Array.from(p.givens).findIndex((g) => g === 0);
    marks[free] = 2;
    const snap = makeSnapshot(marks, [[[free, 0]]], 2, 4321.6);
    const back = readSnapshot(JSON.parse(JSON.stringify(snap)), p.givens)!;
    expect(back.marks).toEqual(marks);
    expect(back.undo).toEqual([[[free, 0]]]);
    expect(back.hints).toBe(2);
    expect(back.elapsed).toBe(4322);
  });

  it('rejects a snapshot of another grid and never marks a given', () => {
    const p = generate('binairo/facile/0', 'facile');
    expect(readSnapshot(null, p.givens)).toBeNull();
    expect(readSnapshot({ v: 1, marks: [1, 2], undo: [], hints: 0, elapsed: 0 }, p.givens)).toBeNull();
    const given = Array.from(p.givens).findIndex((g) => g !== 0);
    const marks = new Array(p.n * p.n).fill(0);
    marks[given] = 1;
    expect(readSnapshot({ v: 1, marks, undo: [], hints: 0, elapsed: 0 }, p.givens)!.marks[given]).toBe(0);
  });
});
