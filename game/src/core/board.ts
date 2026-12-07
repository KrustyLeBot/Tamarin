// Board geometry and chain legality. Pure helpers: nothing here changes the run.
import { modDef, totemDef, bossDef } from './registry';
import type { BranchState, ChainShape, KindId, Rules, RunState, Tile } from './types';

export const cellOf = (col: number, row: number, cols: number): number => row * cols + col;
export const colOf = (cell: number, cols: number): number => cell % cols;
export const rowOf = (cell: number, cols: number): number => Math.floor(cell / cols);

export function step(a: number, b: number, cols: number): { dx: number; dy: number } {
  return { dx: colOf(b, cols) - colOf(a, cols), dy: rowOf(b, cols) - rowOf(a, cols) };
}

export function neighbours(cell: number, rules: Rules, diagonals = true): number[] {
  const c = colOf(cell, rules.cols);
  const r = rowOf(cell, rules.cols);
  const out: number[] = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if ((dx === 0 && dy === 0) || (!diagonals && dx !== 0 && dy !== 0)) continue;
      const nc = c + dx;
      const nr = r + dy;
      if (nc >= 0 && nc < rules.cols && nr >= 0 && nr < rules.rows) out.push(cellOf(nc, nr, rules.cols));
    }
  }
  return out;
}

export const isWild = (tile: Tile): boolean => !!tile.mod && !!modDef(tile.mod).wild;

/** Whether two kinds may sit in the same chain: the same kind, or bridged by a totem. */
export function kindsLink(run: RunState, a: KindId, b: KindId): boolean {
  if (a === b) return true;
  for (const inst of run.totems) {
    const link = totemDef(inst.id).link;
    if (link && (link(a, b, inst) || link(b, a, inst))) return true;
  }
  return false;
}

/** The kind a chain scores as: its first tile that is not wild. */
export function chainKind(tiles: Tile[]): KindId {
  return (tiles.find((t) => !isWild(t)) ?? tiles[0]).kind;
}

export function tileUsable(run: RunState, b: BranchState, cell: number, path: number[]): boolean {
  const tile = b.board[cell];
  if (!tile || tile.locked || tile.rotten) return false;
  const usable = b.boss ? bossDef(b.boss).usable : undefined;
  return usable ? usable(tile, cell, b, path) : true;
}

function isJump(a: number, b: number, cols: number): boolean {
  const { dx, dy } = step(a, b, cols);
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  return Math.max(ax, ay) === 2 && (ax === 0 || ax === 2) && (ay === 0 || ay === 2);
}

/** Whether `cell` may be appended to `path` (an empty path accepts any usable tile). */
export function canExtend(run: RunState, path: number[], cell: number): boolean {
  const b = run.b;
  if (!b || cell < 0 || cell >= b.board.length || path.includes(cell)) return false;
  if (!tileUsable(run, b, cell, path)) return false;
  if (path.length === 0) return true;
  const rules = b.rules;
  const last = path[path.length - 1];
  const { dx, dy } = step(last, cell, rules.cols);
  const adjacent = Math.max(Math.abs(dx), Math.abs(dy)) === 1;
  if (adjacent) {
    if (!rules.diagonals && dx !== 0 && dy !== 0) return false;
  } else {
    if (!isJump(last, cell, rules.cols)) return false;
    if (!rules.diagonals && dx !== 0 && dy !== 0) return false;
    let used = 0;
    for (let i = 1; i < path.length; i++) if (isJump(path[i - 1], path[i], rules.cols)) used++;
    if (used >= rules.jumps) return false;
  }
  const tile = b.board[cell]!;
  if (isWild(tile)) return true;
  // Every non-wild tile of the chain must link with every other one.
  for (const p of path) {
    const other = b.board[p]!;
    if (!isWild(other) && !kindsLink(run, other.kind, tile.kind)) return false;
  }
  return true;
}

export function validatePath(run: RunState, path: number[]): string | null {
  const b = run.b;
  if (!b) return 'Aucune branche en cours';
  if (path.length < b.rules.minChain) return `Il faut relier au moins ${b.rules.minChain} fruits`;
  const partial: number[] = [];
  for (const cell of path) {
    if (!canExtend(run, partial, cell)) return 'Chaîne invalide';
    partial.push(cell);
  }
  return null;
}

export function analyseShape(path: number[], rules: Rules): ChainShape {
  const { cols, rows } = rules;
  let turns = 0;
  let diagSteps = 0;
  let orthoSteps = 0;
  let jumpSteps = 0;
  let straight = path.length >= 3;
  let prev: { dx: number; dy: number } | null = null;
  for (let i = 1; i < path.length; i++) {
    const raw = step(path[i - 1], path[i], cols);
    if (Math.max(Math.abs(raw.dx), Math.abs(raw.dy)) === 2) jumpSteps++;
    const d = { dx: Math.sign(raw.dx), dy: Math.sign(raw.dy) };
    if (d.dx !== 0 && d.dy !== 0) diagSteps++;
    else orthoSteps++;
    if (prev && (prev.dx !== d.dx || prev.dy !== d.dy)) {
      turns++;
      straight = false;
    }
    prev = d;
  }
  const rowSet = new Set<number>();
  const colSet = new Set<number>();
  let corners = 0;
  let edgeTiles = 0;
  let top = 0;
  let bottom = 0;
  for (const cell of path) {
    const c = colOf(cell, cols);
    const r = rowOf(cell, cols);
    rowSet.add(r);
    colSet.add(c);
    const edgeC = c === 0 || c === cols - 1;
    const edgeR = r === 0 || r === rows - 1;
    if (edgeC && edgeR) corners++;
    if (edgeC || edgeR) edgeTiles++;
    if (r === 0) top++;
    if (r === rows - 1) bottom++;
  }
  const first = path[0];
  const last = path[path.length - 1];
  const gap = step(first, last, cols);
  const loop = path.length >= 6 && Math.max(Math.abs(gap.dx), Math.abs(gap.dy)) === 1;
  return {
    straight,
    loop,
    turns,
    diagSteps,
    orthoSteps,
    jumpSteps,
    rows: [...rowSet].sort((a, b) => a - b),
    cols: [...colSet].sort((a, b) => a - b),
    corners,
    edgeTiles,
    allEdge: edgeTiles === path.length,
    top,
    bottom,
    touchesLeft: colSet.has(0),
    touchesRight: colSet.has(cols - 1),
  };
}

/** Whether at least one legal chain exists; used to reshuffle a dead board. */
export function hasAnyChain(run: RunState): boolean {
  const b = run.b;
  if (!b) return false;
  const need = b.rules.minChain;
  const reach = b.rules.jumps > 0 ? 2 : 1;
  const grow = (path: number[]): boolean => {
    if (path.length >= need) return true;
    const last = path[path.length - 1];
    const c = colOf(last, b.rules.cols);
    const r = rowOf(last, b.rules.cols);
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const nc = c + dx;
        const nr = r + dy;
        if (nc < 0 || nc >= b.rules.cols || nr < 0 || nr >= b.rules.rows) continue;
        const cell = cellOf(nc, nr, b.rules.cols);
        if (!canExtend(run, path, cell)) continue;
        path.push(cell);
        const found = grow(path);
        path.pop();
        if (found) return true;
      }
    }
    return false;
  };
  for (let cell = 0; cell < b.board.length; cell++) {
    if (canExtend(run, [], cell) && grow([cell])) return true;
  }
  return false;
}

/** Board-only states never follow a tile back into the bag. */
export function cleanTile(tile: Tile): Tile {
  delete tile.locked;
  delete tile.rotten;
  return tile;
}
