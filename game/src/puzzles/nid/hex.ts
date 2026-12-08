// Geometry of the hexagonal clearing. Cells are numbered row by row (r from −R to R, then q
// ascending), so index order is reading order on screen. Pointy-top axial coordinates.

export interface HexCell {
  q: number;
  r: number;
}

export interface Hex {
  radius: number;
  cells: HexCell[];
  /** Neighbours of each cell, in a fixed direction order (E, NE, NW, W, SW, SE). */
  nb: number[][];
  dist: (a: number, b: number) => number;
  index: (q: number, r: number) => number | undefined;
  center: number;
  /** Cells at exactly distance d from the center. */
  ring: (d: number) => number[];
}

const DIRS: [number, number][] = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const cache = new Map<number, Hex>();

export function hex(radius: number): Hex {
  const hit = cache.get(radius);
  if (hit) return hit;
  const cells: HexCell[] = [];
  for (let r = -radius; r <= radius; r++) {
    for (let q = -radius; q <= radius; q++) if (Math.abs(q + r) <= radius) cells.push({ q, r });
  }
  const ids = new Map(cells.map((c, i) => [`${c.q},${c.r}`, i]));
  const index = (q: number, r: number) => ids.get(`${q},${r}`);
  const nb = cells.map(({ q, r }) => DIRS.map(([dq, dr]) => index(q + dq, r + dr)).filter((x): x is number => x !== undefined));
  const table = cells.map((a) => cells.map((b) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2));
  const center = index(0, 0)!;
  const h: Hex = {
    radius,
    cells,
    nb,
    dist: (a, b) => table[a][b],
    index,
    center,
    ring: (d) => cells.map((_, i) => i).filter((i) => table[center][i] === d),
  };
  cache.set(radius, h);
  return h;
}

/** Screen position of a cell, in units of the hex size (center of the clearing at 0,0). */
export function hexToPixel(c: HexCell): { x: number; y: number } {
  return { x: Math.sqrt(3) * (c.q + c.r / 2), y: 1.5 * c.r };
}
