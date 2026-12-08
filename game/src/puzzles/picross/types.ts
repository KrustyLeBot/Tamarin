/** Cell state: unknown / empty in the solver, blank / filled / crossed for the player. */
export type Axis = 'row' | 'col';
export interface LineRef {
  axis: Axis;
  k: number;
}
export type Technique = 'zero' | 'exact' | 'overlap' | 'complete' | 'advanced';

export interface Clues {
  rows: number[][];
  cols: number[][];
}

export interface Puzzle extends Clues {
  n: number;
  /** 1 filled, 0 empty. */
  solution: Uint8Array;
}

export interface Grade {
  /** Deduction rounds the line solver needed. */
  passes: number;
  /** Line deductions that needed the full, state-aware reasoning. */
  advanced: number;
}

/** One line deduction: what a line forces, given what is already known. */
export interface Step {
  technique: Technique;
  line: LineRef;
  /** Cell indices that must be filled / empty. */
  fill: number[];
  empty: number[];
  /** Block (0-based) the explanation is about, for the overlap technique. */
  block?: number;
}
