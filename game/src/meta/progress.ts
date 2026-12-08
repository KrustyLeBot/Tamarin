// Results per grid and the rule that opens them: inside a difficulty, grid n needs grid n − 1.
import type { Profile, SolveRecord } from './types';

const solvedOf = (profile: Profile, puzzle: string, difficulty: string): Record<number, SolveRecord> =>
  profile.progress[puzzle]?.[difficulty]?.solved ?? {};

export const solveOf = (profile: Profile, puzzle: string, difficulty: string, n: number): SolveRecord | null =>
  solvedOf(profile, puzzle, difficulty)[n] ?? null;

export const solvedCount = (profile: Profile, puzzle: string, difficulty: string): number =>
  Object.keys(solvedOf(profile, puzzle, difficulty)).length;

export const isUnlocked = (profile: Profile, puzzle: string, difficulty: string, n: number): boolean =>
  n === 0 || solveOf(profile, puzzle, difficulty, n - 1) !== null;

/** Grids listed for a difficulty: all of them when it has a `count`, else the solved ones plus the next. */
export function visibleCount(profile: Profile, puzzle: string, difficulty: string, count?: number): number {
  if (count !== undefined) return count;
  const solved = Object.keys(solvedOf(profile, puzzle, difficulty)).map(Number);
  return solved.length ? Math.max(...solved) + 2 : 1;
}

/** The grid to play next in a difficulty: the first unsolved one (null when a counted difficulty is complete). */
export function nextGrid(profile: Profile, puzzle: string, difficulty: string, count?: number): number | null {
  let n = 0;
  while (solveOf(profile, puzzle, difficulty, n)) n++;
  return count !== undefined && n >= count ? null : n;
}

/** Keeps the best: more stars, then less time. Returns whether `rec` became the best. */
export function recordSolve(profile: Profile, puzzle: string, difficulty: string, n: number, rec: SolveRecord): boolean {
  const byDifficulty = (profile.progress[puzzle] ??= {});
  const solved = (byDifficulty[difficulty] ??= { solved: {} }).solved;
  const old = solved[n];
  if (old && (old.stars > rec.stars || (old.stars === rec.stars && old.timeMs <= rec.timeMs))) return false;
  solved[n] = rec;
  return true;
}

export const MAX_SAVES = 30;

export function putSave(profile: Profile, seed: string, snapshot: unknown): void {
  delete profile.saves[seed];
  profile.saves[seed] = snapshot;
  for (const old of Object.keys(profile.saves).slice(0, -MAX_SAVES)) delete profile.saves[old];
}

export function dropSave(profile: Profile, seed: string): void {
  delete profile.saves[seed];
}

export const solvedTotal = (profile: Profile, puzzle: string): number =>
  Object.values(profile.progress[puzzle] ?? {}).reduce((n, d) => n + Object.keys(d.solved).length, 0);
