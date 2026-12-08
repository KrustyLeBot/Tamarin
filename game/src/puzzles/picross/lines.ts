import type { Axis } from './types';

const cache = new Map<string, number[]>();

export function popcount(m: number): number {
  let c = 0;
  for (; m; m &= m - 1) c++;
  return c;
}

/** Every way to lay the blocks of a clue on a line, as bit masks (bit i = filled at i). */
export function arrangements(n: number, clue: number[]): number[] {
  const key = `${n}:${clue.join(',')}`;
  let list = cache.get(key);
  if (list) return list;
  list = [];
  const put = (j: number, from: number, mask: number): void => {
    if (j === clue.length) {
      list!.push(mask);
      return;
    }
    const rest = clue.slice(j + 1).reduce((a, b) => a + b + 1, 0);
    for (let s = from; s + clue[j] + rest <= n; s++) put(j + 1, s + clue[j] + 1, mask | (((1 << clue[j]) - 1) << s));
  };
  put(0, 0, 0);
  cache.set(key, list);
  return list;
}

/** The clue of a filled-cell mask: lengths of its runs. */
export function cluesOfMask(mask: number, n: number): number[] {
  const out: number[] = [];
  let run = 0;
  for (let i = 0; i < n; i++) {
    if ((mask >> i) & 1) run++;
    else if (run) {
      out.push(run);
      run = 0;
    }
  }
  if (run) out.push(run);
  return out;
}

export const sameClue = (a: number[], b: number[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);

export const cellIndex = (n: number, axis: Axis, k: number, i: number): number => (axis === 'row' ? k * n + i : i * n + k);

/** Leftmost and rightmost start of every block, when the blocks are pushed to either side. */
export function extremes(n: number, clue: number[]): { left: number[]; right: number[] } {
  const left: number[] = [];
  let at = 0;
  for (const b of clue) {
    left.push(at);
    at += b + 1;
  }
  const right: number[] = new Array(clue.length);
  at = n;
  for (let j = clue.length - 1; j >= 0; j--) {
    at -= clue[j];
    right[j] = at;
    at -= 1;
  }
  return { left, right };
}
