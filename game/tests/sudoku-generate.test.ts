import { describe, expect, it } from 'vitest';
import { generate, LEVEL_OF } from '../src/puzzles/sudoku/generate';
import { countSolutions, validGrid } from '../src/puzzles/sudoku/solve';
import { solveLogic } from '../src/puzzles/sudoku/logic';

const SEEDS = 30;
const seed = (d: string, n: number): string => `sudoku/${d}/${n}`;

describe('sudoku generation', () => {
  it('is deterministic for a seed and varies across seeds', () => {
    const a = generate(seed('moyen', 3), 'moyen');
    expect(generate(seed('moyen', 3), 'moyen')).toEqual(a);
    expect(generate(seed('moyen', 4), 'moyen').givens).not.toEqual(a.givens);
  });

  for (const d of Object.keys(LEVEL_OF)) {
    it(`${d}: unique solution, symmetric givens, graded ${LEVEL_OF[d]} (${SEEDS} seeds)`, () => {
      for (let n = 0; n < SEEDS; n++) {
        const p = generate(seed(d, n), d);
        expect(validGrid(p.solution)).toBe(true);
        expect(p.givens.every((g, i) => g === 0 || g === p.solution[i])).toBe(true);
        expect(countSolutions(p.givens, 3)).toBe(1);
        for (let i = 0; i < 81; i++) expect(p.givens[i] === 0).toBe(p.givens[80 - i] === 0);
        // Solvable with its own grade of techniques and not with fewer: no guessing, and the grade is real.
        expect(solveLogic(p.givens, p.level).solved).toBe(true);
        if (p.level > 1) expect(solveLogic(p.givens, p.level - 1).solved).toBe(false);
        expect(p.level).toBe(LEVEL_OF[d]);
      }
    }, 60_000);
  }

  it('keeps many givens on facile grids', () => {
    for (let n = 0; n < 10; n++) expect(generate(seed('facile', n), 'facile').givens.filter(Boolean).length).toBeGreaterThanOrEqual(36);
  });

  it('rejects an unknown difficulty', () => {
    expect(() => generate('x', 'nope')).toThrow();
  });
});
