import type { Axis } from './types';

const cache = new Map<number, number[]>();

/** Every balanced line without three equal neighbours, as a bit mask (bit i set = sun at i). */
export function validLines(n: number): number[] {
  let list = cache.get(n);
  if (list) return list;
  list = [];
  for (let m = 0; m < 1 << n; m++) {
    if (popcount(m) !== n / 2) continue;
    let ok = true;
    for (let i = 0; i + 2 < n && ok; i++) {
      const t = (m >> i) & 7;
      if (t === 0 || t === 7) ok = false;
    }
    if (ok) list.push(m);
  }
  cache.set(n, list);
  return list;
}

export function popcount(m: number): number {
  let c = 0;
  for (; m; m &= m - 1) c++;
  return c;
}

export const cellIndex = (n: number, axis: Axis, k: number, i: number): number => (axis === 'row' ? k * n + i : i * n + k);

export function lineCells(n: number, axis: Axis, k: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(cellIndex(n, axis, k, i));
  return out;
}
