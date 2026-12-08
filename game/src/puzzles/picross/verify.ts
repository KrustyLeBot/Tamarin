// Independent checks used by the tests: count pictures matching the clues (capped) by search.
import { arrangements } from './lines';
import { FILLED, EMPTY } from './solver';
import type { Clues } from './types';

/** Can a column whose first `len` cells are `bits` still end up matching `clue`? */
function prefixOk(clue: number[], bits: number, len: number, n: number): boolean {
  const done: number[] = [];
  let run = 0;
  for (let i = 0; i < len; i++) {
    if ((bits >> i) & 1) run++;
    else if (run) {
      done.push(run);
      run = 0;
    }
  }
  if (done.length > clue.length) return false;
  for (let i = 0; i < done.length; i++) if (done[i] !== clue[i]) return false;
  let need = 0;
  if (run) {
    if (done.length >= clue.length || run > clue[done.length]) return false;
    need = clue[done.length] - run;
    for (let j = done.length + 1; j < clue.length; j++) need += clue[j] + 1;
  } else {
    for (let j = done.length; j < clue.length; j++) need += clue[j] + (j > done.length ? 1 : 0);
  }
  return need <= n - len;
}

/** Plain row-by-row backtracking with column pruning: no line-solver involved. */
export function countSolutions(clues: Clues, n: number, cap = 2): number {
  const rowsOf = clues.rows.map((c) => arrangements(n, c));
  const bits = new Array(n).fill(0);
  let count = 0;
  const run = (r: number): void => {
    if (count >= cap) return;
    if (r === n) {
      if (bits.every((b, c) => prefixOk(clues.cols[c], b, n, n) && sumOf(clues.cols[c]) === pop(b))) count++;
      return;
    }
    for (const m of rowsOf[r]) {
      let ok = true;
      for (let c = 0; c < n && ok; c++) {
        const next = bits[c] | (((m >> c) & 1) << r);
        if (!prefixOk(clues.cols[c], next, r + 1, n)) ok = false;
      }
      if (!ok) continue;
      const saved = bits.slice();
      for (let c = 0; c < n; c++) bits[c] |= ((m >> c) & 1) << r;
      run(r + 1);
      for (let c = 0; c < n; c++) bits[c] = saved[c];
    }
  };
  run(0);
  return count;
}

const sumOf = (c: number[]): number => c.reduce((a, b) => a + b, 0);
const pop = (m: number): number => {
  let c = 0;
  for (; m; m &= m - 1) c++;
  return c;
};

/** Branching over the line solver's board: complete, whatever the picture. */
export function countSolutionsFast(clues: Clues, n: number, cap = 2): number {
  let count = 0;
  const run = (start: Int8Array): void => {
    if (count >= cap) return;
    const { board, contradiction } = propagate(start, clues, n);
    if (contradiction) return;
    const free = board.indexOf(0);
    if (free < 0) {
      count++;
      return;
    }
    for (const s of [FILLED, EMPTY]) {
      const next = Int8Array.from(board);
      next[free] = s;
      run(next);
    }
  };
  run(new Int8Array(n * n));
  return count;
}

function propagate(start: Int8Array, clues: Clues, n: number): { board: Int8Array; contradiction: boolean } {
  const board = Int8Array.from(start);
  let changed = true;
  while (changed) {
    changed = false;
    for (const axis of ['row', 'col'] as const)
      for (let k = 0; k < n; k++) {
        const clue = axis === 'row' ? clues.rows[k] : clues.cols[k];
        let fill = 0;
        let empty = 0;
        for (let i = 0; i < n; i++) {
          const s = board[axis === 'row' ? k * n + i : i * n + k];
          if (s === FILLED) fill |= 1 << i;
          else if (s === EMPTY) empty |= 1 << i;
        }
        let and = (1 << n) - 1;
        let or = 0;
        let any = false;
        for (const m of arrangements(n, clue)) {
          if ((m & fill) !== fill || (m & empty) !== 0) continue;
          and &= m;
          or |= m;
          any = true;
        }
        if (!any) return { board, contradiction: true };
        for (let i = 0; i < n; i++) {
          const idx = axis === 'row' ? k * n + i : i * n + k;
          if (board[idx] !== 0) continue;
          if ((and >> i) & 1) board[idx] = FILLED;
          else if (!((or >> i) & 1)) board[idx] = EMPTY;
          else continue;
          changed = true;
        }
      }
  }
  return { board, contradiction: false };
}

