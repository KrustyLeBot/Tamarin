import { makeRand, shuffle, type Rand } from '../../hub/rng';
import { validLines } from './lines';
import { solve } from './solver';
import type { Puzzle } from './types';

export interface Spec {
  n: number;
  /** Highest technique level the grid may need while digging holes. */
  maxLevel: number;
  /** Lowest hardest-technique level that makes the grid worth shipping. */
  minHardest: number;
}

export const SPECS: Record<string, Spec> = {
  facile: { n: 6, maxLevel: 2, minHardest: 0 },
  moyen: { n: 8, maxLevel: 3, minHardest: 3 },
  difficile: { n: 10, maxLevel: 3, minHardest: 3 },
  expert: { n: 12, maxLevel: 4, minHardest: 4 },
};

export interface Generated extends Puzzle {
  /** Highest technique level the grid needs. */
  hardest: number;
  force: number;
}

function columnsDistinct(rows: number[], n: number): boolean {
  const seen = new Set<string>();
  for (let c = 0; c < n; c++) {
    const key = rows.map((m) => (m >> c) & 1).join('');
    if (seen.has(key)) return false;
    seen.add(key);
  }
  return true;
}

/** A random complete legal grid, row by row with column pruning. */
export function randomSolution(n: number, rand: Rand): Int8Array {
  const lines = validLines(n);
  const rows: number[] = [];
  const colSun = new Array(n).fill(0);
  const grid = new Int8Array(n * n);
  const bit = (m: number, i: number) => (m >> i) & 1;

  const fits = (m: number, r: number): boolean => {
    for (let c = 0; c < n; c++) {
      const b = bit(m, c);
      if (colSun[c] + b > n / 2 || r - colSun[c] + (1 - b) > n / 2) return false;
      if (r >= 2 && bit(rows[r - 1], c) === b && bit(rows[r - 2], c) === b) return false;
    }
    return !rows.includes(m);
  };
  let budget = 0;
  const place = (r: number): boolean => {
    if (budget-- <= 0) return false;
    if (r === n) return columnsDistinct(rows, n);
    for (const m of shuffle(rand, lines.slice())) {
      if (!fits(m, r)) continue;
      rows.push(m);
      for (let c = 0; c < n; c++) colSun[c] += bit(m, c);
      if (place(r + 1)) return true;
      rows.pop();
      for (let c = 0; c < n; c++) colSun[c] -= bit(m, c);
    }
    return false;
  };
  // Backtracking can thrash on an unlucky early row: restart with a fresh shuffle instead of digging in.
  do {
    rows.length = 0;
    colSun.fill(0);
    budget = 4000;
  } while (!place(0));
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) grid[r * n + c] = bit(rows[r], c) ? 1 : 2;
  return grid;
}

function dig(solution: Int8Array, n: number, rand: Rand, spec: Spec): Int8Array {
  const givens = Int8Array.from(solution);
  const order = shuffle(rand, Array.from({ length: n * n }, (_, i) => i));
  const pass = (maxLevel: number) => {
    for (const i of order) {
      if (givens[i] === 0) continue;
      const keep = givens[i];
      givens[i] = 0;
      if (!solve(givens, n, maxLevel).solved) givens[i] = keep;
    }
  };
  // Expert digs with the cheap techniques first, so that what the last pass removes needs `unique`.
  pass(Math.min(spec.maxLevel, 3));
  if (spec.maxLevel > 3) pass(spec.maxLevel);
  return givens;
}

export function generate(seed: string, difficulty: string): Generated {
  const spec = SPECS[difficulty] ?? SPECS.facile;
  const rand = makeRand(`binairo|${seed}|${difficulty}`);
  let best: Generated | null = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    const solution = randomSolution(spec.n, rand);
    const givens = dig(solution, spec.n, rand, spec);
    const res = solve(givens, spec.n, spec.maxLevel);
    const cand: Generated = { n: spec.n, solution, givens, hardest: res.hardest, force: res.uses.force + res.uses.unique };
    if (!best || cand.hardest * 1000 + cand.force > best.hardest * 1000 + best.force) best = cand;
    if (cand.hardest >= spec.minHardest) return cand;
  }
  return best!;
}
