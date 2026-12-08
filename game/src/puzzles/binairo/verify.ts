// Independent checks used by the tests: count solutions (capped) by search instead of by technique.
import { isSolved, violations } from './rules';
import { solve } from './solver';

/** Plain cell-by-cell backtracking: no technique involved, slow on big sparse grids. */
export function countSolutions(givens: ArrayLike<number>, n: number, cap = 2): number {
  const g = new Int8Array(n * n);
  const sun = [new Array(n).fill(0), new Array(n).fill(0)];
  const moon = [new Array(n).fill(0), new Array(n).fill(0)];
  let count = 0;
  const half = n / 2;
  const sameLine = (a: number, b: number, row: boolean): boolean => {
    for (let i = 0; i < n; i++) if (g[row ? a * n + i : i * n + a] !== g[row ? b * n + i : i * n + b]) return false;
    return true;
  };
  const run = (idx: number): void => {
    if (count >= cap) return;
    if (idx === n * n) {
      count++;
      return;
    }
    const r = Math.floor(idx / n);
    const c = idx % n;
    for (const v of [1, 2]) {
      if (givens[idx] !== 0 && givens[idx] !== v) continue;
      if (c >= 2 && g[idx - 1] === v && g[idx - 2] === v) continue;
      if (r >= 2 && g[idx - n] === v && g[idx - 2 * n] === v) continue;
      const t = v === 1 ? sun : moon;
      if (t[0][r] + 1 > half || t[1][c] + 1 > half) continue;
      g[idx] = v;
      t[0][r]++;
      t[1][c]++;
      let ok = true;
      if (c === n - 1) for (let k = 0; k < r && ok; k++) if (sameLine(k, r, true)) ok = false;
      if (r === n - 1) for (let k = 0; k < c && ok; k++) if (sameLine(k, c, false)) ok = false;
      if (ok) run(idx + 1);
      t[0][r]--;
      t[1][c]--;
      g[idx] = 0;
    }
  };
  run(0);
  return count;
}

/** Branching search that propagates with the sound techniques; complete, and fast enough for 12 x 12. */
export function countSolutionsFast(givens: ArrayLike<number>, n: number, cap = 2): number {
  let count = 0;
  const run = (start: ArrayLike<number>): void => {
    if (count >= cap) return;
    const { cells } = solve(start, n, 3);
    const v = violations(cells, n);
    if (v.rows.includes(true) || v.cols.includes(true)) return;
    const free = cells.indexOf(0);
    if (free < 0) {
      if (isSolved(cells, n)) count++;
      return;
    }
    for (const sym of [1, 2]) {
      const next = Int8Array.from(cells);
      next[free] = sym;
      run(next);
    }
  };
  run(givens);
  return count;
}
