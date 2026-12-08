import { cluesOfMask } from './lines';
import type { Clues } from './types';

export function cluesOf(picture: ArrayLike<number>, n: number): Clues {
  const rows: number[][] = [];
  const cols: number[][] = [];
  for (let k = 0; k < n; k++) {
    let r = 0;
    let c = 0;
    for (let i = 0; i < n; i++) {
      if (picture[k * n + i]) r |= 1 << i;
      if (picture[i * n + k]) c |= 1 << i;
    }
    rows.push(cluesOfMask(r, n));
    cols.push(cluesOfMask(c, n));
  }
  return { rows, cols };
}
