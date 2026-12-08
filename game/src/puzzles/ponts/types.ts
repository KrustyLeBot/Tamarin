// A bridges puzzle: numbered islands on a grid, and the candidate bridges between neighbouring islands.

export interface Island {
  x: number;
  y: number;
  /** Bridges the island must end up with. */
  n: number;
}

/** A possible bridge between two islands that see each other along a row or a column. */
export interface Edge {
  a: number;
  b: number;
  horizontal: boolean;
  /** Edges that would cross this one. */
  crosses: number[];
}

export interface Puzzle {
  w: number;
  h: number;
  /** Sorted by row then column. */
  islands: Island[];
  edges: Edge[];
  /** Bridges per edge (0 to 2) in the unique solution. */
  solution: number[];
}

export type Grade = 1 | 2 | 3 | 4;
