import { makeRand, randInt, type Rand } from '../../hub/rng';
import { cluesOf } from './clues';
import { solve } from './solver';
import type { Puzzle } from './types';

export interface Spec {
  n: number;
  /** Line-solver grade the picture must reach to be shipped. */
  minAdvanced: number;
  maxAdvanced: number;
  minPasses: number;
}

export const SPECS: Record<string, Spec> = {
  facile: { n: 5, minAdvanced: 0, maxAdvanced: 0, minPasses: 1 },
  moyen: { n: 8, minAdvanced: 2, maxAdvanced: 99, minPasses: 3 },
  difficile: { n: 10, minAdvanced: 8, maxAdvanced: 99, minPasses: 4 },
  expert: { n: 12, minAdvanced: 20, maxAdvanced: 99, minPasses: 5 },
};

export interface Generated extends Puzzle {
  passes: number;
  advanced: number;
}

/** Blob-like noise, sometimes mirrored, with a density around half. */
export function randomPicture(n: number, rand: Rand): Uint8Array {
  const density = 0.5 + rand() * 0.14;
  let g = new Uint8Array(n * n);
  for (let i = 0; i < g.length; i++) g[i] = rand() < density ? 1 : 0;
  const smooth = 1 + randInt(rand, 2);
  for (let s = 0; s < smooth; s++) {
    const next = new Uint8Array(n * n);
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++) {
        let sum = 0;
        let cnt = 0;
        for (let dr = -1; dr <= 1; dr++)
          for (let dc = -1; dc <= 1; dc++) {
            const rr = r + dr;
            const cc = c + dc;
            if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
            sum += g[rr * n + cc] * (dr === 0 && dc === 0 ? 2 : 1);
            cnt += dr === 0 && dc === 0 ? 2 : 1;
          }
        next[r * n + c] = sum * 2 >= cnt ? 1 : 0;
      }
    g = next;
  }
  const mode = randInt(rand, 3);
  if (mode >= 1) for (let r = 0; r < n; r++) for (let c = 0; c < n / 2; c++) g[r * n + (n - 1 - c)] = g[r * n + c];
  if (mode === 2) for (let r = 0; r < n / 2; r++) for (let c = 0; c < n; c++) g[(n - 1 - r) * n + c] = g[r * n + c];
  return g;
}

function acceptable(g: Uint8Array, n: number): boolean {
  let total = 0;
  for (let k = 0; k < n; k++) {
    let r = 0;
    let c = 0;
    for (let i = 0; i < n; i++) {
      r += g[k * n + i];
      c += g[i * n + k];
    }
    if (r === 0 || c === 0) return false;
    total += r;
  }
  return total >= n * n * 0.42 && total <= n * n * 0.68;
}

export function generate(seed: string, difficulty: string): Generated {
  const spec = SPECS[difficulty] ?? SPECS.facile;
  const rand = makeRand(`picross|${seed}|${difficulty}`);
  const { n } = spec;
  let best: Generated | null = null;
  for (let attempt = 0; attempt < 400; attempt++) {
    const solution = randomPicture(n, rand);
    if (!acceptable(solution, n)) continue;
    const clues = cluesOf(solution, n);
    const res = solve(clues, n);
    if (!res.solved) continue;
    const cand: Generated = { n, solution, ...clues, passes: res.passes, advanced: res.advanced };
    const fits = res.advanced >= spec.minAdvanced && res.advanced <= spec.maxAdvanced && res.passes >= spec.minPasses;
    if (fits) return cand;
    if (!best || Math.abs(res.advanced - spec.minAdvanced) < Math.abs(best.advanced - spec.minAdvanced)) best = cand;
  }
  if (!best) throw new Error('picross: no solvable picture found');
  return best;
}
