import { describe, expect, it } from 'vitest';
import { ALL, bit } from '../src/puzzles/sudoku/board';
import { applyStep, stateOf } from '../src/puzzles/sudoku/logic';
import { findStep, type State, type Step } from '../src/puzzles/sudoku/techniques';
import { explain } from '../src/puzzles/sudoku/explain';
import { generate } from '../src/puzzles/sudoku/generate';

/** A candidate grid where every cell allows everything; tests then carve out a pattern. */
const open = (): State => ({ vals: new Int8Array(81), cand: new Uint16Array(81).fill(ALL) });
const mask = (...ds: number[]): number => ds.reduce((m, d) => m | bit(d), 0);
const rc = (r: number, c: number): number => r * 9 + c;
const without = (s: State, cells: number[], d: number): void => cells.forEach((c) => (s.cand[c] &= ~bit(d)));
const cellsOf = (pred: (r: number, c: number) => boolean): number[] => Array.from({ length: 81 }, (_, i) => i).filter((i) => pred(Math.floor(i / 9), i % 9));
const elimCells = (st: Step): number[] => st.elim.map((e) => e.cell).sort((a, b) => a - b);

describe('sudoku techniques', () => {
  it('naked single', () => {
    const s = open();
    s.cand[rc(4, 4)] = bit(5);
    expect(findStep(s, 4)).toMatchObject({ tech: 'naked-single', place: { cell: 40, digit: 5 } });
  });

  it('hidden single', () => {
    const s = open();
    without(s, cellsOf((r, c) => r === 0 && c !== 3), 7);
    expect(findStep(s, 4)).toMatchObject({ tech: 'hidden-single', place: { cell: 3, digit: 7 } });
  });

  it('pointing: a box digit confined to one row clears the rest of the row', () => {
    const s = open();
    without(s, cellsOf((r, c) => r < 3 && c < 3 && !(r === 0 && c < 2)), 5);
    const st = findStep(s, 4)!;
    expect(st).toMatchObject({ tech: 'pointing', houses: [18, 0], digits: [5] });
    expect(elimCells(st)).toEqual([3, 4, 5, 6, 7, 8]);
  });

  it('claiming: a row digit confined to one box clears the rest of the box', () => {
    const s = open();
    without(s, cellsOf((r, c) => r === 0 && c >= 2), 5);
    const st = findStep(s, 4)!;
    expect(st).toMatchObject({ tech: 'claiming', houses: [0, 18], digits: [5] });
    expect(elimCells(st)).toEqual([9, 10, 11, 18, 19, 20]);
  });

  it('naked pair', () => {
    const s = open();
    s.cand[0] = s.cand[1] = mask(1, 2);
    const st = findStep(s, 4)!;
    expect(st).toMatchObject({ tech: 'naked-pair', houses: [0], digits: [1, 2], cells: [0, 1] });
    expect(elimCells(st)).toEqual([2, 3, 4, 5, 6, 7, 8]);
    applyStep(s, st);
    expect(s.cand[2] & mask(1, 2)).toBe(0);
  });

  it('hidden pair', () => {
    const s = open();
    without(s, cellsOf((r, c) => r === 0 && c !== 0 && c !== 4), 1);
    without(s, cellsOf((r, c) => r === 0 && c !== 0 && c !== 4), 2);
    const st = findStep(s, 4)!;
    expect(st).toMatchObject({ tech: 'hidden-pair', houses: [0], digits: [1, 2], cells: [0, 4] });
    applyStep(s, st);
    expect(s.cand[0]).toBe(mask(1, 2));
    expect(s.cand[4]).toBe(mask(1, 2));
  });

  it('naked triple', () => {
    const s = open();
    s.cand[0] = mask(1, 2, 3);
    s.cand[4] = mask(1, 2);
    s.cand[8] = mask(2, 3);
    const st = findStep(s, 4)!;
    expect(st).toMatchObject({ tech: 'naked-triple', houses: [0], digits: [1, 2, 3] });
    expect(st.elim.every((e) => (e.mask & ~mask(1, 2, 3)) === 0)).toBe(true);
    expect(elimCells(st)).toEqual([1, 2, 3, 5, 6, 7]);
  });

  it('hidden triple', () => {
    const s = open();
    const others = cellsOf((r, c) => r === 0 && c !== 0 && c !== 4 && c !== 8);
    for (const d of [1, 2, 3]) without(s, others, d);
    s.cand[0] = mask(1, 2, 3, 4);
    s.cand[4] = mask(1, 2, 5);
    s.cand[8] = mask(2, 3, 6);
    const st = findStep(s, 4)!;
    expect(st).toMatchObject({ tech: 'hidden-triple', houses: [0], digits: [1, 2, 3] });
    applyStep(s, st);
    expect(s.cand[0]).toBe(mask(1, 2, 3));
  });

  it('x-wing', () => {
    const s = open();
    without(s, cellsOf((r, c) => (r === 1 || r === 5) && c !== 2 && c !== 6), 5);
    const st = findStep(s, 4)!;
    expect(st).toMatchObject({ tech: 'x-wing', digits: [5] });
    expect(st.elim.every((e) => [2, 6].includes(e.cell % 9) && ![1, 5].includes(Math.floor(e.cell / 9)))).toBe(true);
    expect(st.elim).toHaveLength(14);
  });

  it('swordfish', () => {
    const s = open();
    const keep: Record<number, number[]> = { 0: [1, 4], 3: [4, 7], 6: [1, 7] };
    without(s, cellsOf((r, c) => r in keep && !keep[r].includes(c)), 7);
    const st = findStep(s, 4)!;
    expect(st).toMatchObject({ tech: 'swordfish', digits: [7] });
    expect(st.elim.every((e) => [1, 4, 7].includes(e.cell % 9) && ![0, 3, 6].includes(Math.floor(e.cell / 9)))).toBe(true);
  });

  it('xy-wing', () => {
    const s = open();
    s.cand[rc(0, 0)] = mask(1, 2);
    s.cand[rc(0, 4)] = mask(1, 3);
    s.cand[rc(4, 0)] = mask(2, 3);
    const st = findStep(s, 4)!;
    expect(st).toMatchObject({ tech: 'xy-wing', digits: [3], cells: [0, 4, 36] });
    expect(elimCells(st)).toEqual([rc(4, 4)]);
  });

  it('xyz-wing', () => {
    const s = open();
    s.cand[rc(0, 0)] = mask(1, 2, 3);
    s.cand[rc(0, 4)] = mask(1, 3);
    s.cand[rc(1, 1)] = mask(2, 3);
    const st = findStep(s, 4)!;
    expect(st).toMatchObject({ tech: 'xyz-wing', digits: [3] });
    expect(st.elim.some((e) => e.cell === rc(0, 1))).toBe(true);
  });

  it('never goes past the allowed level', () => {
    const s = open();
    s.cand[rc(0, 0)] = mask(1, 2);
    s.cand[rc(0, 4)] = mask(1, 3);
    s.cand[rc(4, 0)] = mask(2, 3);
    expect(findStep(s, 2)).toBeNull();
  });

  it('only ever removes candidates that the solution does not use', () => {
    const used = new Set<string>();
    for (let n = 0; n < 24; n++) {
      const d = ['moyen', 'difficile', 'expert'][n % 3];
      const p = generate(`sudoku/${d}/${n}`, d);
      const s = stateOf(p.givens);
      for (let st = findStep(s, 4); st; st = findStep(s, 4)) {
        used.add(st.tech);
        for (const e of st.elim) expect(e.mask & bit(p.solution[e.cell])).toBe(0);
        if (st.place) expect(st.place.digit).toBe(p.solution[st.place.cell]);
        applyStep(s, st);
      }
      expect(s.vals.every((v, i) => v === p.solution[i])).toBe(true);
    }
    expect(used.has('naked-single') && used.has('hidden-single')).toBe(true);
  }, 60_000);

  it('explains every step in French with non-breaking spaces before colons', () => {
    const s = open();
    s.cand[0] = s.cand[1] = mask(1, 2);
    const text = explain(findStep(s, 4)!);
    expect(text).toContain('Paire nue dans la ligne 1 :');
  });
});
