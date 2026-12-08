// Seeded generation: full grid, symmetric digging while the grid stays solvable by the allowed
// techniques, then grading. Deterministic: only the seed feeds the random stream.
import { makeRand, shuffle } from '../../hub/rng';
import { countSolutions, randomFullGrid } from './solve';
import { solveLogic } from './logic';

export interface Puzzle {
  /** 81 digits, 0 for an empty cell. */
  givens: number[];
  solution: number[];
  /** 1 facile, 2 moyen, 3 difficile, 4 expert: the hardest technique level the grid needs. */
  level: number;
}

export const LEVEL_OF: Record<string, number> = { facile: 1, moyen: 2, difficile: 3, expert: 4 };
/** Facile grids keep many givens; the others dig as far as their techniques allow. */
const MIN_GIVENS: Record<number, number> = { 1: 38, 2: 0, 3: 0, 4: 0 };

function attempt(seed: string, level: number): Puzzle {
  const rand = makeRand(seed);
  const solution = randomFullGrid(rand);
  const grid = Int8Array.from(solution);
  const orbits = shuffle(rand, Array.from({ length: 41 }, (_, i) => i));
  let givens = 81;
  for (const a of orbits) {
    const b = 80 - a;
    const cells = a === b ? [a] : [a, b];
    if (givens <= MIN_GIVENS[level]) break;
    const saved = cells.map((c) => grid[c]);
    for (const c of cells) grid[c] = 0;
    // Cheap uniqueness test first; solving with sound techniques then proves it and grades the grid.
    if (countSolutions(grid) === 1 && solveLogic(grid, level).solved) givens -= cells.length;
    else cells.forEach((c, i) => (grid[c] = saved[i]));
  }
  return { givens: Array.from(grid), solution: Array.from(solution), level: solveLogic(grid, 4).level };
}

export const MAX_ATTEMPTS = 90;

/** The k-th candidate grid of a seed (k = 0 uses the seed itself). */
export function attemptAt(seed: string, difficulty: string, k: number): Puzzle {
  const target = LEVEL_OF[difficulty];
  if (!target) throw new Error(`Unknown difficulty ${difficulty}`);
  return attempt(k === 0 ? seed : `${seed}#${k}`, target);
}

/** Keep whichever grid grades nearest to the wanted level. */
export const nearer = (best: Puzzle | null, p: Puzzle, difficulty: string): Puzzle =>
  !best || Math.abs(p.level - LEVEL_OF[difficulty]) < Math.abs(best.level - LEVEL_OF[difficulty]) ? p : best;

/** The grid of a seed. Retries with derived seeds until the grade matches; falls back to the nearest. */
export function generate(seed: string, difficulty: string): Puzzle {
  let best: Puzzle | null = null;
  for (let k = 0; k < MAX_ATTEMPTS; k++) {
    const p = attemptAt(seed, difficulty, k);
    if (p.level === LEVEL_OF[difficulty]) return p;
    best = nearer(best, p, difficulty);
  }
  return best!;
}
