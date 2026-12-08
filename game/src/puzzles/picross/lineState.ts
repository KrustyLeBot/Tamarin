import { arrangements, cluesOfMask, sameClue } from './lines';

export type LineStatus = 'open' | 'done' | 'bad';

/** Judges a line from its clue and the filled cells only (crosses are notes, never evidence). */
export function lineStatus(n: number, clue: number[], filled: number): LineStatus {
  if (sameClue(cluesOfMask(filled, n), clue)) return 'done';
  for (const m of arrangements(n, clue)) if ((m & filled) === filled) return 'open';
  return 'bad';
}
