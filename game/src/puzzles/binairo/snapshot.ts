export interface Snapshot {
  v: 1;
  marks: number[];
  /** One entry per move: the [cell, previous mark] pairs it overwrote. */
  undo: [number, number][][];
  hints: number;
  elapsed: number;
}

export function makeSnapshot(marks: number[], undo: [number, number][][], hints: number, elapsed: number): Snapshot {
  return { v: 1, marks: [...marks], undo: undo.map((u) => u.map((e) => [...e] as [number, number])), hints, elapsed: Math.round(elapsed) };
}

/** The attempt stored in `saved` if it fits this grid, else null. Givens never carry a mark. */
export function readSnapshot(saved: unknown, givens: ArrayLike<number>): Snapshot | null {
  const s = saved as Snapshot | null;
  if (!s || s.v !== 1 || !Array.isArray(s.marks) || s.marks.length !== givens.length) return null;
  if (!s.marks.every((m) => m === 0 || m === 1 || m === 2)) return null;
  return {
    v: 1,
    marks: s.marks.map((m, i) => (givens[i] ? 0 : m)),
    undo: Array.isArray(s.undo) ? s.undo : [],
    hints: Number(s.hints) || 0,
    elapsed: Number(s.elapsed) || 0,
  };
}
