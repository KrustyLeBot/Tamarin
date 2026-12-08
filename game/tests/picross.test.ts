import { describe, expect, it } from 'vitest';
import picross from '../src/puzzles/picross';
import { cluesOf } from '../src/puzzles/picross/clues';
import { explain } from '../src/puzzles/picross/explain';
import { generate, SPECS } from '../src/puzzles/picross/generate';
import { arrangements, cluesOfMask } from '../src/puzzles/picross/lines';
import { lineStatus } from '../src/puzzles/picross/lineState';
import { actionFor, axisOf, dragCells, paint } from '../src/puzzles/picross/paint';
import { makeSnapshot, readSnapshot } from '../src/puzzles/picross/snapshot';
import { EMPTY, FILLED, nextStep, solve } from '../src/puzzles/picross/solver';
import { countSolutions, countSolutionsFast } from '../src/puzzles/picross/verify';
import { levelSeed } from '../src/hub/types';

const SEEDS = 30;

describe('definition', () => {
  it('declares four difficulties and a daily rotation', () => {
    expect(picross.difficulties.map((d) => d.id)).toEqual(['facile', 'moyen', 'difficile', 'expert']);
    expect([0, 1, 2, 3, 4, 5, 6].map(picross.dailyDifficulty)).toEqual(['expert', 'facile', 'facile', 'moyen', 'moyen', 'difficile', 'difficile']);
  });
});

describe('clues', () => {
  it('reads runs of a line', () => {
    expect(cluesOfMask(0b0110111, 7)).toEqual([3, 2]);
    expect(cluesOfMask(0, 5)).toEqual([]);
  });
  it('enumerates every layout of a clue', () => {
    expect(arrangements(5, [1, 1]).length).toBe(6);
    expect(arrangements(5, [5])).toEqual([31]);
    expect(arrangements(5, [])).toEqual([0]);
    for (const m of arrangements(8, [2, 3])) expect(cluesOfMask(m, 8)).toEqual([2, 3]);
  });
});

describe('generation', () => {
  it('is deterministic for a seed', () => {
    for (const d of Object.keys(SPECS)) {
      const a = generate(levelSeed('picross', d, 4), d);
      const b = generate(levelSeed('picross', d, 4), d);
      expect(Array.from(a.solution)).toEqual(Array.from(b.solution));
    }
  });

  for (const d of Object.keys(SPECS)) {
    it(`${d}: ${SEEDS} pictures are unique, line-solvable, graded and pleasant`, () => {
      const spec = SPECS[d];
      let slowest = 0;
      for (let s = 0; s < SEEDS; s++) {
        const t0 = performance.now();
        const p = generate(levelSeed('picross', d, s), d);
        slowest = Math.max(slowest, performance.now() - t0);
        expect(p.n).toBe(spec.n);
        expect(cluesOf(p.solution, p.n)).toEqual({ rows: p.rows, cols: p.cols });
        const res = solve(p, p.n);
        expect(res.solved).toBe(true);
        expect(Array.from(res.board).map((b) => (b === FILLED ? 1 : 0))).toEqual(Array.from(p.solution));
        expect(res.advanced).toBeGreaterThanOrEqual(spec.minAdvanced);
        expect(res.advanced).toBeLessThanOrEqual(spec.maxAdvanced);
        expect(res.passes).toBeGreaterThanOrEqual(spec.minPasses);
        expect(p.advanced).toBe(res.advanced);
        for (const c of [...p.rows, ...p.cols]) expect(c.length).toBeGreaterThan(0);
        const filled = p.solution.reduce((a, b) => a + b, 0);
        expect(filled / (p.n * p.n)).toBeGreaterThanOrEqual(0.42);
        expect(filled / (p.n * p.n)).toBeLessThanOrEqual(0.68);
        expect(countSolutions(p, p.n)).toBe(1);
        expect(countSolutionsFast(p, p.n)).toBe(1);
      }
      expect(slowest).toBeLessThan(1500);
    });
  }

  it('easy pictures need no advanced deduction', () => {
    for (let s = 0; s < SEEDS; s++) {
      const p = generate(levelSeed('picross', 'facile', s), 'facile');
      expect(solve(p, p.n, 0).solved).toBe(true);
    }
  });

  it('hard pictures cannot be solved by the simple deductions alone', () => {
    for (const d of ['difficile', 'expert']) for (let s = 0; s < 10; s++) {
      const p = generate(levelSeed('picross', d, s), d);
      expect(solve(p, p.n, 0).solved).toBe(false);
    }
  });

  it('the counters see an ambiguous picture', () => {
    const clues = { rows: [[1], [1]], cols: [[1], [1]] };
    expect(countSolutions(clues, 2)).toBe(2);
    expect(countSolutionsFast(clues, 2)).toBe(2);
  });
});

describe('line solver', () => {
  it('overlap on a single line: positions 3 to 6, with its explanation', () => {
    const board = new Int8Array(100);
    // Rows 1..9 and all columns are made unhelpful by a clue that forces nothing: [1] on 10 cells.
    const free = { rows: [[7], ...Array.from({ length: 9 }, () => [1])], cols: Array.from({ length: 10 }, () => [1]) };
    const step = nextStep(board, 10, free, 0)!;
    expect(step.technique).toBe('overlap');
    expect(step.line).toEqual({ axis: 'row', k: 0 });
    expect(step.fill).toEqual([3, 4, 5, 6]);
    expect(explain(step, 10, [7])).toBe('Ligne 1 : le bloc de 7 couvre forcément les 4 cases du milieu.');
  });

  it('complete: once every block is down the rest of the line is empty', () => {
    const board = new Int8Array(100);
    board[0] = FILLED;
    board[1] = FILLED;
    board[2] = FILLED;
    const free = { rows: [[3], ...Array.from({ length: 9 }, () => [1])], cols: Array.from({ length: 10 }, () => [1, 1]) };
    const step = nextStep(board, 10, free, 0)!;
    expect(step.technique).toBe('complete');
    expect(step.line).toEqual({ axis: 'row', k: 0 });
    expect(step.empty).toEqual([3, 4, 5, 6, 7, 8, 9]);
  });

  it('zero and exact fit', () => {
    const board = new Int8Array(25);
    const zero = nextStep(board, 5, { rows: [[], [1], [1], [1], [1]], cols: [[1], [1], [1], [1], [1]] }, 0)!;
    expect(zero.technique).toBe('zero');
    expect(zero.empty).toEqual([0, 1, 2, 3, 4]);
    const exact = nextStep(board, 5, { rows: [[2, 2], [1], [1], [1], [1]], cols: [[1], [1], [1], [1], [1]] }, 0)!;
    expect(exact.technique).toBe('exact');
    expect(exact.fill).toEqual([0, 1, 3, 4]);
    expect(exact.empty).toEqual([2]);
  });

  it('advanced: a known cell moves a block and forces the others', () => {
    const board = new Int8Array(25);
    board[3] = FILLED;
    board[4] = EMPTY;
    const clues = { rows: [[2], [1], [1], [1], [1]], cols: [[1, 1], [1, 1], [1, 1], [1, 1], [1, 1]] };
    expect(nextStep(board, 5, clues, 0)).toBeNull();
    const step = nextStep(board, 5, clues)!;
    expect(step.technique).toBe('advanced');
    expect(step.fill).toEqual([2]);
    expect(step.empty).toEqual([0, 1]);
  });

  it('every hint step agrees with the solution', () => {
    for (const d of Object.keys(SPECS)) {
      const p = generate(levelSeed('picross', d, 9), d);
      const board = new Int8Array(p.n * p.n);
      for (let guard = 0; guard < 4 * p.n * p.n; guard++) {
        const step = nextStep(board, p.n, p);
        if (!step) break;
        for (const i of step.fill) {
          expect(p.solution[i]).toBe(1);
          board[i] = FILLED;
        }
        for (const i of step.empty) {
          expect(p.solution[i]).toBe(0);
          board[i] = EMPTY;
        }
      }
      expect(board.every((b) => b !== 0)).toBe(true);
    }
  });
});

describe('player line state', () => {
  it('judges lines from the filled cells only', () => {
    expect(lineStatus(8, [3, 2], 0b00000111)).toBe('open');
    expect(lineStatus(8, [3, 2], 0b00001111)).toBe('bad');
    expect(lineStatus(8, [3, 2], 0b00110111)).toBe('done');
    expect(lineStatus(8, [3], 0b00000101)).toBe('open');
    expect(lineStatus(8, [3], 0b10000001)).toBe('bad');
    expect(lineStatus(8, [], 0)).toBe('done');
  });
});

describe('painting', () => {
  it('the first cell decides: set, or clear the tool\'s own mark', () => {
    expect(actionFor('fill', 0)).toBe('set');
    expect(actionFor('fill', 1)).toBe('clear');
    expect(actionFor('fill', 2)).toBe('set');
    expect(actionFor('cross', 2)).toBe('clear');
    expect(actionFor('cross', 1)).toBe('set');
  });
  it('a fill replaces a cross, a cross never erases a fill', () => {
    expect(paint(2, 'fill', 'set')).toBe(1);
    expect(paint(1, 'cross', 'set')).toBe(1);
    expect(paint(0, 'cross', 'set')).toBe(2);
    expect(paint(1, 'fill', 'clear')).toBe(0);
    expect(paint(2, 'fill', 'clear')).toBe(2);
  });
  it('a drag stays on the row or column it started on', () => {
    expect(axisOf(5, 12, 14)).toBe('row');
    expect(axisOf(5, 12, 22)).toBe('col');
    expect(dragCells(5, 12, 14, 'row')).toEqual([12, 13, 14]);
    expect(dragCells(5, 12, 17, 'col')).toEqual([12, 17]);
    expect(dragCells(5, 12, 10, 'row')).toEqual([10, 11, 12]);
  });
});

describe('snapshot', () => {
  it('round-trips through JSON', () => {
    const marks = new Array(25).fill(0);
    marks[3] = 1;
    marks[4] = 2;
    const snap = makeSnapshot(marks, [[[3, 0], [4, 0]]], 1, 999.4);
    const back = readSnapshot(JSON.parse(JSON.stringify(snap)), 25)!;
    expect(back.marks).toEqual(marks);
    expect(back.undo).toEqual([[[3, 0], [4, 0]]]);
    expect(back.hints).toBe(1);
    expect(back.elapsed).toBe(999);
  });
  it('rejects a snapshot of another size or with odd marks', () => {
    expect(readSnapshot(null, 25)).toBeNull();
    expect(readSnapshot({ v: 1, marks: [0, 1], undo: [], hints: 0, elapsed: 0 }, 25)).toBeNull();
    expect(readSnapshot({ v: 1, marks: new Array(25).fill(7), undo: [], hints: 0, elapsed: 0 }, 25)).toBeNull();
  });
});
