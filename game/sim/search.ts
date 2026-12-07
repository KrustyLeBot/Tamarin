// Chain search for the bots: every legal chain of the board is enumerated by a bounded depth-first
// search and judged by `scoreChain` (pure), so no `act` (and no structuredClone) is needed per candidate.
import { cellOf, canExtend, colOf, isWild, kindsLink, rowOf, tileUsable } from '../src/core/board';
import { bossDef } from '../src/core/registry';
import { scoreChain } from '../src/core/scoring';
import type { RunState } from '../src/core/types';

export interface Cand {
  path: number[];
  score: number;
  noix: number;
}

const adjCache = new Map<string, number[][]>();

/** Neighbour table of a board geometry, cached: 8 (or 4) directions, plus the 2-cell hops when a totem allows jumps. */
function adjacency(cols: number, rows: number, diagonals: boolean, reach: number): number[][] {
  const key = `${cols}x${rows}:${diagonals ? 1 : 0}:${reach}`;
  let table = adjCache.get(key);
  if (table) return table;
  table = [];
  for (let cell = 0; cell < cols * rows; cell++) {
    const c = colOf(cell, cols);
    const r = rowOf(cell, cols);
    const out: number[] = [];
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nc = c + dx;
        const nr = r + dy;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        out.push(cellOf(nc, nr, cols));
      }
    }
    table.push(out);
  }
  adjCache.set(key, table);
  return table;
}

export interface SearchOpts {
  /** Maximum number of scored chains. */
  budget: number;
  /** How many of the best chains to return. */
  keep?: number;
  /** Stop as soon as a chain reaches this score (the caller only wants a winner). */
  enough?: number;
}

/** Best chains of the board, best first. */
export function searchChains(run: RunState, opts: SearchOpts): Cand[] {
  const b = run.b!;
  const { cols, rows, minChain, jumps, diagonals } = b.rules;
  const reach = jumps > 0 ? 2 : 1;
  const adj = adjacency(cols, rows, diagonals, reach);
  const keep = opts.keep ?? 1;
  const found: Cand[] = [];
  let floor = -1;
  let left = opts.budget;
  let done = false;

  const record = (path: number[]): void => {
    left--;
    const res = scoreChain(run, path, null);
    if (found.length >= keep && res.score <= floor) return;
    found.push({ path: [...path], score: res.score, noix: res.noix });
    if (found.length > keep * 2) {
      found.sort((x, y) => y.score - x.score);
      found.length = keep;
    }
    if (found.length >= keep) floor = found.reduce((m, f) => Math.min(m, f.score), Infinity);
    if (opts.enough !== undefined && res.score >= opts.enough) done = true;
  };

  // Totems can bridge kinds (Greffon), so the generic test is cached per pair.
  const linkTable = new Map<string, boolean>();
  const link = (a: string, c: string): boolean => {
    const key = a < c ? `${a}|${c}` : `${c}|${a}`;
    let v = linkTable.get(key);
    if (v === undefined) {
      v = kindsLink(run, a, c);
      linkTable.set(key, v);
    }
    return v;
  };

  const boss = b.boss ? bossDef(b.boss) : null;
  const pathUsable = !!boss?.usable;
  const visited = new Uint8Array(b.board.length);
  const path: number[] = [];
  const kindsInPath: string[] = [];

  const usable = (cell: number): boolean => {
    const t = b.board[cell];
    if (!t || t.locked || t.rotten) return false;
    return pathUsable ? tileUsable(run, b, cell, path) : true;
  };

  const grow = (): void => {
    if (done || left <= 0) return;
    if (path.length >= minChain) record(path);
    if (done || left <= 0) return;
    const last = path[path.length - 1];
    for (const cell of adj[last]) {
      if (visited[cell]) continue;
      if (reach === 2) {
        if (!canExtend(run, path, cell)) continue;
      } else {
        if (!usable(cell)) continue;
        const t = b.board[cell]!;
        if (!isWild(t)) {
          let ok = true;
          for (const k of kindsInPath) if (!link(k, t.kind)) { ok = false; break; }
          if (!ok) continue;
        }
      }
      const t = b.board[cell]!;
      const wild = isWild(t);
      visited[cell] = 1;
      path.push(cell);
      if (!wild) kindsInPath.push(t.kind);
      grow();
      if (!wild) kindsInPath.pop();
      path.pop();
      visited[cell] = 0;
      if (done || left <= 0) return;
    }
  };

  const starts: number[] = [];
  for (let cell = 0; cell < b.board.length; cell++) if (usable(cell)) starts.push(cell);
  for (const cell of starts) {
    if (done || left <= 0) break;
    const t = b.board[cell]!;
    visited[cell] = 1;
    path.push(cell);
    if (!isWild(t)) kindsInPath.push(t.kind);
    grow();
    kindsInPath.length = 0;
    path.length = 0;
    visited[cell] = 0;
  }

  // Long chains: a plain DFS can spend its whole budget on short variants of a big cluster, so also walk
  // greedily (fewest free neighbours first) from a few cells to reach the long chains.
  if (!done && jumps === 0) {
    const degree = (cell: number): number => {
      let n = 0;
      for (const o of adj[cell]) if (!visited[o] && b.board[o] && !b.board[o]!.locked && !b.board[o]!.rotten) n++;
      return n;
    };
    const tried = starts
      .map((cell) => ({ cell, deg: adj[cell].filter((o) => b.board[o] && b.board[o]!.kind === b.board[cell]!.kind).length }))
      .filter((s) => s.deg >= 2)
      .sort((x, y) => x.deg - y.deg)
      .slice(0, 6);
    for (const s of tried) {
      if (done) break;
      path.length = 0;
      kindsInPath.length = 0;
      visited.fill(0);
      let cell = s.cell;
      while (true) {
        const t = b.board[cell]!;
        visited[cell] = 1;
        path.push(cell);
        if (!isWild(t)) kindsInPath.push(t.kind);
        if (path.length >= minChain && path.length >= 5) {
          if (left <= 0) break;
          record(path);
        }
        let bestCell = -1;
        let bestDeg = 99;
        for (const o of adj[cell]) {
          if (visited[o] || !usable(o)) continue;
          const to = b.board[o]!;
          if (!isWild(to) && kindsInPath.some((k) => !link(k, to.kind))) continue;
          const d = degree(o);
          if (d < bestDeg) {
            bestDeg = d;
            bestCell = o;
          }
        }
        if (bestCell < 0) break;
        cell = bestCell;
      }
    }
    visited.fill(0);
  }

  found.sort((x, y) => y.score - x.score);
  return found.slice(0, keep);
}

export function bestScore(run: RunState, budget: number): number {
  return searchChains(run, { budget })[0]?.score ?? 0;
}
