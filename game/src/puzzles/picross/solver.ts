// Line solver: each row and column is solved on its own from its clue and what is known of it, and
// the rounds repeat to a fixpoint. A picture it finishes has exactly one solution.
import { arrangements, cellIndex, extremes, popcount } from './lines';
import type { Axis, Clues, Grade, LineRef, Step, Technique } from './types';

/** Board states of the solver. */
export const UNKNOWN = 0;
export const FILLED = 1;
export const EMPTY = 2;

const AXES: Axis[] = ['row', 'col'];
const clueOf = (c: Clues, axis: Axis, k: number): number[] => (axis === 'row' ? c.rows[k] : c.cols[k]);

function masks(board: ArrayLike<number>, n: number, axis: Axis, k: number): { fill: number; empty: number } {
  let fill = 0;
  let empty = 0;
  for (let i = 0; i < n; i++) {
    const s = board[cellIndex(n, axis, k, i)];
    if (s === FILLED) fill |= 1 << i;
    else if (s === EMPTY) empty |= 1 << i;
  }
  return { fill, empty };
}

interface Raw {
  technique: Technique;
  fill: number;
  empty: number;
}

/** Cheap reasoning: the clue alone (overlap of the extreme layouts), or a line already complete. */
function simple(n: number, clue: number[], fill: number, empty: number): Raw | null {
  const full = (1 << n) - 1;
  const known = fill | empty;
  const all = arrangements(n, clue);
  let and = full;
  let or = 0;
  for (const m of all) {
    and &= m;
    or |= m;
  }
  let newFill = and & ~known;
  let newEmpty = ~or & full & ~known;
  let technique: Technique = clue.length === 0 ? 'zero' : clue.reduce((a, b) => a + b + 1, -1) === n ? 'exact' : 'overlap';
  if (!newFill && !newEmpty && clue.length && popcount(fill) === clue.reduce((a, b) => a + b, 0)) {
    newEmpty = full & ~known & ~fill;
    technique = 'complete';
  }
  if (!newFill && !newEmpty) return null;
  return { technique, fill: newFill, empty: newEmpty };
}

/** Full reasoning: what every layout still compatible with the known cells agrees on. */
function advanced(n: number, clue: number[], fill: number, empty: number): Raw | null {
  const full = (1 << n) - 1;
  let and = full;
  let or = 0;
  let any = false;
  for (const m of arrangements(n, clue)) {
    if ((m & fill) !== fill || (m & empty) !== 0) continue;
    and &= m;
    or |= m;
    any = true;
  }
  if (!any) return null;
  const known = fill | empty;
  const newFill = and & ~known;
  const newEmpty = ~or & full & ~known;
  return newFill || newEmpty ? { technique: 'advanced', fill: newFill, empty: newEmpty } : null;
}

function toStep(n: number, line: LineRef, raw: Raw, clue: number[]): Step {
  const cells = (m: number): number[] => {
    const out: number[] = [];
    for (let i = 0; i < n; i++) if ((m >> i) & 1) out.push(cellIndex(n, line.axis, line.k, i));
    return out;
  };
  const step: Step = { technique: raw.technique, line, fill: cells(raw.fill), empty: cells(raw.empty) };
  if (raw.technique === 'overlap') {
    const { left, right } = extremes(n, clue);
    // The first block whose overlap carries a cell that was not known.
    for (let j = 0; j < clue.length; j++) {
      const from = right[j];
      const to = left[j] + clue[j] - 1;
      if (to >= from && step.fill.some((idx) => { const i = line.axis === 'row' ? idx % n : Math.floor(idx / n); return i >= from && i <= to; })) {
        step.block = j;
        break;
      }
    }
  }
  return step;
}

/** The next deduction on a board (0 unknown, 1 filled, 2 empty), richest line first, or null. */
export function nextStep(board: ArrayLike<number>, n: number, clues: Clues, maxLevel = 1): Step | null {
  for (let level = 0; level <= maxLevel; level++) {
    let best: Step | null = null;
    for (const axis of AXES)
      for (let k = 0; k < n; k++) {
        const { fill, empty } = masks(board, n, axis, k);
        const clue = clueOf(clues, axis, k);
        const raw = level === 0 ? simple(n, clue, fill, empty) : advanced(n, clue, fill, empty);
        if (!raw) continue;
        const step = toStep(n, { axis, k }, raw, clue);
        if (!best || step.fill.length + step.empty.length > best.fill.length + best.empty.length) best = step;
      }
    if (best) return best;
  }
  return null;
}

export interface SolveResult extends Grade {
  board: Int8Array;
  solved: boolean;
}

export function solve(clues: Clues, n: number, maxLevel = 1): SolveResult {
  const board = new Int8Array(n * n);
  let unknown = n * n;
  let passes = 0;
  let adv = 0;
  while (unknown > 0) {
    let progressed = false;
    for (let level = 0; level <= maxLevel && !progressed; level++) {
      for (const axis of AXES)
        for (let k = 0; k < n; k++) {
          const { fill, empty } = masks(board, n, axis, k);
          const clue = clueOf(clues, axis, k);
          const raw = level === 0 ? simple(n, clue, fill, empty) : advanced(n, clue, fill, empty);
          if (!raw) continue;
          progressed = true;
          if (level === 1) adv++;
          for (let i = 0; i < n; i++) {
            const bit = 1 << i;
            const idx = cellIndex(n, axis, k, i);
            if (raw.fill & bit) board[idx] = FILLED;
            else if (raw.empty & bit) board[idx] = EMPTY;
            else continue;
            unknown--;
          }
        }
    }
    if (!progressed) break;
    passes++;
  }
  return { board, solved: unknown === 0, passes, advanced: adv };
}
