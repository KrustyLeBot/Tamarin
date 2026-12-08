import { cellIndex, popcount } from './lines';
import type { Axis, Mark } from './types';

export interface Violations {
  /** Per row / column: a rule is broken in it. */
  rows: boolean[];
  cols: boolean[];
  /** Cells of a run of three equal neighbours. */
  cells: Set<number>;
}

export function lineHasDuplicate(a: ArrayLike<number>, b: ArrayLike<number>): boolean {
  for (let i = 0; i < a.length; i++) if (a[i] === 0 || a[i] !== b[i]) return false;
  return true;
}

function lineValues(cells: ArrayLike<number>, n: number, axis: Axis, k: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(cells[cellIndex(n, axis, k, i)]);
  return out;
}

/** Rule violations of a grid, ignoring what is not decided yet. */
export function violations(cells: ArrayLike<number>, n: number): Violations {
  const res: Violations = { rows: new Array(n).fill(false), cols: new Array(n).fill(false), cells: new Set() };
  const lines: Record<Axis, number[][]> = { row: [], col: [] };
  for (const axis of ['row', 'col'] as const) {
    for (let k = 0; k < n; k++) {
      const v = lineValues(cells, n, axis, k);
      lines[axis].push(v);
      const flag = (axis === 'row' ? res.rows : res.cols) as boolean[];
      let suns = 0;
      let moons = 0;
      for (let i = 0; i < n; i++) {
        if (v[i] === 1) suns++;
        else if (v[i] === 2) moons++;
        if (i >= 2 && v[i] !== 0 && v[i] === v[i - 1] && v[i] === v[i - 2]) {
          flag[k] = true;
          for (const d of [0, 1, 2]) res.cells.add(cellIndex(n, axis, k, i - d));
        }
      }
      if (suns > n / 2 || moons > n / 2) flag[k] = true;
    }
    for (let a = 0; a < n; a++)
      for (let b = a + 1; b < n; b++)
        if (lineHasDuplicate(lines[axis][a], lines[axis][b])) {
          const flag = (axis === 'row' ? res.rows : res.cols) as boolean[];
          flag[a] = flag[b] = true;
        }
  }
  return res;
}

export function isSolved(cells: ArrayLike<number>, n: number): boolean {
  for (let i = 0; i < n * n; i++) if (cells[i] === 0) return false;
  const v = violations(cells, n);
  return !v.rows.includes(true) && !v.cols.includes(true);
}

/** Placed symbols per line: [suns, moons]. */
export function lineCounts(cells: ArrayLike<number>, n: number, axis: Axis, k: number): [number, number] {
  let suns = 0;
  let moons = 0;
  for (let i = 0; i < n; i++) {
    const c = cells[cellIndex(n, axis, k, i)] as Mark;
    if (c === 1) suns++;
    else if (c === 2) moons++;
  }
  return [suns, moons];
}

export const isBalanced = (mask: number, n: number): boolean => popcount(mask) === n / 2;
