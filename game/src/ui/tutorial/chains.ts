// Finds example chains on the displayed board: the tutorial's ghost finger and the idle hint use them.
import { canExtend, cellOf, colOf, preview, rowOf, type RunState } from '../../core';

/** Every chain of `minLen..maxLen` tiles reachable within a small search budget. */
function collect(run: RunState, maxLen: number, budget = 2500): number[][] {
  const b = run.b;
  if (!b) return [];
  const { cols, rows, minChain } = b.rules;
  const found: number[][] = [];
  let left = budget;
  const grow = (path: number[]): void => {
    if (left-- <= 0) return;
    if (path.length >= minChain) found.push([...path]);
    if (path.length >= maxLen) return;
    const last = path[path.length - 1];
    const c = colOf(last, cols);
    const r = rowOf(last, cols);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nc = c + dx;
        const nr = r + dy;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const cell = cellOf(nc, nr, cols);
        if (path.includes(cell) || !canExtend(run, path, cell)) continue;
        path.push(cell);
        grow(path);
        path.pop();
      }
    }
  };
  for (let cell = 0; cell < b.board.length && left > 0; cell++) if (canExtend(run, [], cell)) grow([cell]);
  return found;
}

const orthogonal = (path: number[], cols: number): boolean => path.every((c, i) => i === 0 || Math.abs(colOf(c, cols) - colOf(path[i - 1], cols)) + Math.abs(rowOf(c, cols) - rowOf(path[i - 1], cols)) === 1);

/** A short, readable chain to demonstrate: 3 or 4 tiles, straight moves when possible. */
export function easyChain(run: RunState): number[] | null {
  const cols = run.b?.rules.cols ?? 6;
  const all = collect(run, 4);
  return all.find((p) => p.length === 3 && orthogonal(p, cols)) ?? all.find((p) => p.length === 3) ?? all[0] ?? null;
}

/** A decent chain, neither the best nor the worst one (about the 60th percentile by score). */
export function decentChain(run: RunState): number[] | null {
  const all = collect(run, 6, 1800);
  if (all.length === 0) return null;
  const scored = all.map((p) => ({ p, s: preview(run, p)?.score ?? 0 })).sort((a, b) => a.s - b.s);
  return scored[Math.floor((scored.length - 1) * 0.6)].p;
}
