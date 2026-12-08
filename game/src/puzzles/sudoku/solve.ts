// Plain backtracking over bitmasks: unique-solution proof and the seeded full grid. No techniques here.
import { ALL, HOUSES, PEERS, POP, bit, lone } from './board';
import { shuffle, type Rand } from '../../hub/rng';

function masks(vals: ArrayLike<number>): { used: Uint16Array; ok: boolean } {
  // used[cell] = digits already seen by that cell
  const used = new Uint16Array(81);
  for (let i = 0; i < 81; i++) {
    const v = vals[i];
    if (!v) continue;
    for (const p of PEERS[i]) {
      if (vals[p] === v) return { used, ok: false };
      used[p] |= bit(v);
    }
  }
  return { used, ok: true };
}

/** Number of solutions of a grid (0 = no digit), counted up to `limit`. */
export function countSolutions(grid: ArrayLike<number>, limit = 2): number {
  const vals = Int8Array.from(grid);
  const { used, ok } = masks(vals);
  if (!ok) return 0;
  let count = 0;
  const search = (): void => {
    let best = -1;
    let bestPop = 10;
    let bestMask = 0;
    for (let i = 0; i < 81; i++) {
      if (vals[i]) continue;
      const m = ALL & ~used[i];
      const p = POP[m];
      if (p < bestPop) {
        best = i;
        bestPop = p;
        bestMask = m;
        if (p <= 1) break;
      }
    }
    if (best < 0) {
      count++;
      return;
    }
    for (let m = bestMask; m && count < limit; m &= m - 1) {
      const low = m & -m;
      const d = lone(low);
      const touched: number[] = [];
      vals[best] = d;
      for (const p of PEERS[best]) {
        if (!vals[p] && !(used[p] & low)) {
          used[p] |= low;
          touched.push(p);
        }
      }
      search();
      for (const p of touched) used[p] &= ~low;
      vals[best] = 0;
    }
  };
  search();
  return count;
}

/** A complete valid grid, drawn from the seeded stream. */
export function randomFullGrid(rand: Rand): Int8Array {
  const vals = new Int8Array(81);
  const used = new Uint16Array(81);
  const fill = (): boolean => {
    let best = -1;
    let bestPop = 10;
    for (let i = 0; i < 81; i++) {
      if (vals[i]) continue;
      const p = POP[ALL & ~used[i]];
      if (p < bestPop) {
        best = i;
        bestPop = p;
        if (p <= 1) break;
      }
    }
    if (best < 0) return true;
    const choices: number[] = [];
    for (let d = 1; d <= 9; d++) if (!(used[best] & bit(d))) choices.push(d);
    shuffle(rand, choices);
    for (const d of choices) {
      const touched: number[] = [];
      vals[best] = d;
      for (const p of PEERS[best]) {
        if (!vals[p] && !(used[p] & bit(d))) {
          used[p] |= bit(d);
          touched.push(p);
        }
      }
      if (fill()) return true;
      for (const p of touched) used[p] &= ~bit(d);
      vals[best] = 0;
    }
    return false;
  };
  // Start from a random first row so the MRV search is not steered into the same family of grids.
  const first = shuffle(rand, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  for (let c = 0; c < 9; c++) {
    vals[c] = first[c];
    for (const p of PEERS[c]) used[p] |= bit(first[c]);
  }
  fill();
  return vals;
}

/** True when every house holds each digit once. */
export function validGrid(vals: ArrayLike<number>): boolean {
  for (const house of HOUSES) {
    let seen = 0;
    for (const c of house) seen |= vals[c] ? bit(vals[c]) : 0;
    if (seen !== ALL) return false;
  }
  return true;
}
