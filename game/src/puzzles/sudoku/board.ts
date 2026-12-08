// Geometry of the 9x9 grid: houses (27), peers and bit helpers shared by solver, generator and UI.

/** Houses 0-8 are rows, 9-17 columns, 18-26 boxes. */
export const HOUSES: number[][] = [];
for (let r = 0; r < 9; r++) HOUSES.push(Array.from({ length: 9 }, (_, c) => r * 9 + c));
for (let c = 0; c < 9; c++) HOUSES.push(Array.from({ length: 9 }, (_, r) => r * 9 + c));
for (let b = 0; b < 9; b++) {
  const r0 = Math.floor(b / 3) * 3;
  const c0 = (b % 3) * 3;
  HOUSES.push(Array.from({ length: 9 }, (_, i) => (r0 + Math.floor(i / 3)) * 9 + c0 + (i % 3)));
}

export const rowOf = (cell: number): number => Math.floor(cell / 9);
export const colOf = (cell: number): number => cell % 9;
export const boxOf = (cell: number): number => Math.floor(rowOf(cell) / 3) * 3 + Math.floor(colOf(cell) / 3);
/** The three houses (row, column, box) of a cell. */
export const housesOf = (cell: number): [number, number, number] => [rowOf(cell), 9 + colOf(cell), 18 + boxOf(cell)];

export const SEES: boolean[][] = Array.from({ length: 81 }, () => new Array<boolean>(81).fill(false));
export const PEERS: number[][] = Array.from({ length: 81 }, () => []);
for (const house of HOUSES) {
  for (const a of house) {
    for (const b of house) {
      if (a !== b && !SEES[a][b]) {
        SEES[a][b] = true;
        PEERS[a].push(b);
      }
    }
  }
}

export const ALL = 0x1ff;
export const bit = (digit: number): number => 1 << (digit - 1);
export const POP: number[] = Array.from({ length: 512 }, (_, m) => {
  let n = 0;
  for (let x = m; x; x &= x - 1) n++;
  return n;
});
export function digitsOf(mask: number): number[] {
  const out: number[] = [];
  for (let d = 1; d <= 9; d++) if (mask & bit(d)) out.push(d);
  return out;
}
/** The only digit of a one-bit mask. */
export const lone = (mask: number): number => 32 - Math.clz32(mask);
