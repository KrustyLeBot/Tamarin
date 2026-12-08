// Next logical step for the player, taken from the solver's own deduction chain.
import { solve, type Step } from './solver';
import type { Puzzle } from './types';

const chains = new WeakMap<Puzzle, Step[]>();

/** First deduction the current bridges do not respect yet, or null when they match the solution. */
export function nextHint(p: Puzzle, counts: number[]): Step | null {
  let steps = chains.get(p);
  if (!steps) chains.set(p, (steps = solve(p).steps));
  return steps.find((s) => (s.kind === 'raise' ? counts[s.edge] < s.value : counts[s.edge] > s.value)) ?? null;
}
