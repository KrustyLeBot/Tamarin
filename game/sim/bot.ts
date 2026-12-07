// Search helpers shared by the tests and the balance simulator.
import { canExtend, cellOf, colOf, rowOf } from '../src/core/board';
import { scoreChain } from '../src/core/scoring';
import type { RunState } from '../src/core/types';

/** Best chain found by a bounded depth-first search, judged by its previewed score. */
export function bestChain(run: RunState, budget = 4000): { path: number[]; score: number } | null {
  const b = run.b!;
  const { cols, rows, minChain, jumps } = b.rules;
  const reach = jumps > 0 ? 2 : 1;
  let best: { path: number[]; score: number } | null = null;
  let left = budget;
  const grow = (path: number[]): void => {
    if (left-- <= 0) return;
    if (path.length >= minChain) {
      const score = scoreChain(run, path, null).score;
      if (!best || score > best.score) best = { path: [...path], score };
    }
    const last = path[path.length - 1];
    const c = colOf(last, cols);
    const r = rowOf(last, cols);
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const nc = c + dx;
        const nr = r + dy;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const cell = cellOf(nc, nr, cols);
        if (!canExtend(run, path, cell)) continue;
        path.push(cell);
        grow(path);
        path.pop();
      }
    }
  };
  for (let cell = 0; cell < b.board.length; cell++) {
    if (canExtend(run, [], cell)) grow([cell]);
  }
  return best;
}
