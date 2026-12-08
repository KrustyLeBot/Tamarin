export type Tool = 'fill' | 'cross';
export type Action = 'set' | 'clear';

const MARK: Record<Tool, number> = { fill: 1, cross: 2 };

/** What the first cell of a drag does, for every cell of the drag: clear its own mark, else set it. */
export const actionFor = (tool: Tool, first: number): Action => (first === MARK[tool] ? 'clear' : 'set');

/** New mark of a cell under the tool. A cross never erases a fill; a fill replaces a cross. */
export function paint(prev: number, tool: Tool, action: Action): number {
  if (action === 'clear') return prev === MARK[tool] ? 0 : prev;
  if (tool === 'fill') return 1;
  return prev === 0 ? 2 : prev;
}

export type DragAxis = 'row' | 'col';

/** The axis a drag locks to once it leaves its first cell: the larger movement wins, rows on a tie. */
export const axisOf = (n: number, start: number, cur: number): DragAxis =>
  Math.abs((cur % n) - (start % n)) >= Math.abs(Math.floor(cur / n) - Math.floor(start / n)) ? 'row' : 'col';

/** Cells covered by a drag from `start` to `cur`, kept on the row or column of the start. */
export function dragCells(n: number, start: number, cur: number, axis: DragAxis): number[] {
  const r0 = Math.floor(start / n);
  const c0 = start % n;
  const out: number[] = [];
  if (axis === 'row') {
    const c1 = cur % n;
    for (let c = Math.min(c0, c1); c <= Math.max(c0, c1); c++) out.push(r0 * n + c);
  } else {
    const r1 = Math.floor(cur / n);
    for (let r = Math.min(r0, r1); r <= Math.max(r0, r1); r++) out.push(r * n + c0);
  }
  return out;
}
