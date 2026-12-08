export interface Snapshot {
  v: 1;
  /** 0 blank, 1 filled, 2 crossed. */
  marks: number[];
  /** One entry per move (a whole drag counts as one): the [cell, previous mark] pairs it changed. */
  undo: [number, number][][];
  hints: number;
  elapsed: number;
}

export function makeSnapshot(marks: number[], undo: [number, number][][], hints: number, elapsed: number): Snapshot {
  return { v: 1, marks: [...marks], undo: undo.map((u) => u.map((e) => [...e] as [number, number])), hints, elapsed: Math.round(elapsed) };
}

/** The attempt stored in `saved` if it fits a grid of `cells` cells, else null. */
export function readSnapshot(saved: unknown, cells: number): Snapshot | null {
  const s = saved as Snapshot | null;
  if (!s || s.v !== 1 || !Array.isArray(s.marks) || s.marks.length !== cells) return null;
  if (!s.marks.every((m) => m === 0 || m === 1 || m === 2)) return null;
  return { v: 1, marks: [...s.marks], undo: Array.isArray(s.undo) ? s.undo : [], hints: Number(s.hints) || 0, elapsed: Number(s.elapsed) || 0 };
}
