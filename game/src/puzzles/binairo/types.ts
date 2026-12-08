/** 0 empty, 1 sun, 2 moon. */
export type Mark = 0 | 1 | 2;
export type Technique = 'pair' | 'sandwich' | 'count' | 'force' | 'unique';
/** Order of difficulty: the solver always tries the cheapest technique first. */
export const TECHNIQUES: Technique[] = ['pair', 'sandwich', 'count', 'force', 'unique'];
export type Axis = 'row' | 'col';
export interface LineRef {
  axis: Axis;
  k: number;
}

export interface Step {
  technique: Technique;
  /** Cells this deduction fixes. */
  sets: { idx: number; v: 1 | 2 }[];
  /** Cells that justify it, for the hint highlight. */
  evidence: number[];
  line: LineRef;
  /** The completed line a `unique` step compares against. */
  twin?: LineRef;
}

export interface Puzzle {
  n: number;
  solution: Int8Array;
  givens: Int8Array;
}

export const other = (v: Mark): 1 | 2 => (v === 1 ? 2 : 1);
