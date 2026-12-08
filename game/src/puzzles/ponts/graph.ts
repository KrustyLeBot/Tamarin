// Builds the candidate bridges of a set of islands.
import type { Edge, Island } from './types';

export function buildEdges(w: number, h: number, islands: Island[]): Edge[] {
  const at = new Map<number, number>();
  islands.forEach((s, i) => at.set(s.y * w + s.x, i));
  const edges: Edge[] = [];
  islands.forEach((s, a) => {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      for (let x = s.x + dx, y = s.y + dy; x < w && y < h; x += dx, y += dy) {
        const b = at.get(y * w + x);
        if (b === undefined) continue;
        if (x - s.x + y - s.y > 1) edges.push({ a, b, horizontal: dx === 1, crosses: [] });
        break;
      }
    }
  });
  const span = (e: Edge) => ({ ax: islands[e.a].x, ay: islands[e.a].y, bx: islands[e.b].x, by: islands[e.b].y });
  edges.forEach((e, i) => {
    if (!e.horizontal) return;
    const h1 = span(e);
    edges.forEach((f, j) => {
      if (f.horizontal) return;
      const v = span(f);
      if (h1.ax < v.ax && v.ax < h1.bx && v.ay < h1.ay && h1.ay < v.by) {
        e.crosses.push(j);
        f.crosses.push(i);
      }
    });
  });
  return edges;
}
