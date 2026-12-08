// Candidate state, applying steps, and the logical solver that grades a grid.
import { ALL, PEERS, bit } from './board';
import { findStep, type State, type Step } from './techniques';

/** Candidates of every empty cell from the digits on the board alone. */
export function candidatesOf(vals: ArrayLike<number>): Uint16Array {
  const cand = new Uint16Array(81);
  for (let i = 0; i < 81; i++) {
    if (vals[i]) continue;
    let m = ALL;
    for (const p of PEERS[i]) if (vals[p]) m &= ~bit(vals[p]);
    cand[i] = m;
  }
  return cand;
}

export function stateOf(vals: ArrayLike<number>, removed?: ArrayLike<number>): State {
  const v = Int8Array.from(vals);
  const cand = candidatesOf(v);
  if (removed) for (let i = 0; i < 81; i++) cand[i] &= ~removed[i];
  return { vals: v, cand };
}

export function place(s: State, cell: number, digit: number): void {
  s.vals[cell] = digit;
  s.cand[cell] = 0;
  for (const p of PEERS[cell]) s.cand[p] &= ~bit(digit);
}

export function applyStep(s: State, step: Step): void {
  for (const e of step.elim) s.cand[e.cell] &= ~e.mask;
  if (step.place) place(s, step.place.cell, step.place.digit);
}

export interface Grade {
  solved: boolean;
  /** Hardest technique level used (0 when the grid was already full). */
  level: number;
  steps: number;
}

/** Solve with techniques up to `maxLevel` only, always taking the easiest step available. */
export function solveLogic(vals: ArrayLike<number>, maxLevel: number): Grade {
  const s = stateOf(vals);
  let level = 0;
  let steps = 0;
  for (;;) {
    if (s.vals.every((v) => v)) return { solved: true, level, steps };
    // A contradiction (an empty cell with no candidate) means the grid is invalid, not stuck.
    for (let i = 0; i < 81; i++) if (!s.vals[i] && !s.cand[i]) return { solved: false, level, steps };
    const step = findStep(s, maxLevel);
    if (!step) return { solved: false, level, steps };
    level = Math.max(level, step.level);
    steps++;
    applyStep(s, step);
  }
}
