// Pure rules of one attempt: bridge counts per edge, satisfaction, groups, win test.
import type { Puzzle } from './types';

export const MAX_BRIDGES = 2;

export const blockedBy = (p: Puzzle, counts: number[], edge: number): number[] => p.edges[edge].crosses.filter((c) => counts[c] > 0);

/** Next count of the 0 -> 1 -> 2 -> 0 cycle, or null when a crossing bridge forbids adding one. */
export function cycle(p: Puzzle, counts: number[], edge: number): number | null {
  const next = (counts[edge] + 1) % (MAX_BRIDGES + 1);
  return next > 0 && counts[edge] === 0 && blockedBy(p, counts, edge).length ? null : next;
}

export function islandSums(p: Puzzle, counts: number[]): number[] {
  const sums = p.islands.map(() => 0);
  p.edges.forEach((e, i) => { sums[e.a] += counts[i]; sums[e.b] += counts[i]; });
  return sums;
}

/** Group id (smallest island index) of every island, following the bridges placed. */
export function groupsOf(p: Puzzle, counts: number[]): number[] {
  const root = p.islands.map((_, i) => i);
  const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])));
  p.edges.forEach((e, i) => {
    if (counts[i] > 0) {
      const a = find(e.a);
      const b = find(e.b);
      root[Math.max(a, b)] = Math.min(a, b);
    }
  });
  return p.islands.map((_, i) => find(i));
}

export interface Status {
  sums: number[];
  done: boolean[];
  over: boolean[];
  allSatisfied: boolean;
  groups: number[];
  connected: boolean;
  won: boolean;
}

export function status(p: Puzzle, counts: number[]): Status {
  const sums = islandSums(p, counts);
  const done = p.islands.map((s, i) => sums[i] === s.n);
  const over = p.islands.map((s, i) => sums[i] > s.n);
  const groups = groupsOf(p, counts);
  const allSatisfied = done.every(Boolean);
  const connected = groups.every((g) => g === groups[0]);
  return { sums, done, over, allSatisfied, groups, connected, won: allSatisfied && connected };
}
