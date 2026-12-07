// How the bots decide which kind to build on and where to put items.
import { neighbours } from '../src/core/board';
import { REG, itemDef, totemDef } from '../src/core/registry';
import type { ItemUse, RunState } from '../src/core/types';

export function deckKindCounts(run: RunState): Record<string, number> {
  const out: Record<string, number> = {};
  for (const k of run.kinds) out[k] = 0;
  for (const t of run.deck) out[t.kind] = (out[t.kind] ?? 0) + 1;
  return out;
}

/** What a kind is worth to the run: its tiles, its level, what has been played, and the totems that like it. */
export function kindStrength(run: RunState): Record<string, number> {
  const counts = deckKindCounts(run);
  const out: Record<string, number> = {};
  for (const k of run.kinds) {
    let s = counts[k] * (1 + 0.4 * ((run.kindLevels[k] ?? 1) - 1)) + 0.04 * (run.stats.kindCounts[k] ?? 0);
    for (const inst of run.totems) {
      const def = totemDef(inst.id);
      if (def.kind === k) s += 5;
      if (inst.id === 'greffon' && (inst.data.a === k || inst.data.b === k)) s += 3;
      if (inst.id === 'fruit_defendu' && inst.data.k === k) s -= 4;
    }
    out[k] = s;
  }
  return out;
}

export function rankedKinds(run: RunState): string[] {
  const s = kindStrength(run);
  return [...run.kinds].sort((a, b) => s[b] - s[a]);
}

export const mainKind = (run: RunState): string => rankedKinds(run)[0];

/** Connected groups (8 directions) of board cells of one kind, biggest first. */
export function clusters(run: RunState, kind: string): number[][] {
  const b = run.b!;
  const seen = new Set<number>();
  const out: number[][] = [];
  for (let cell = 0; cell < b.board.length; cell++) {
    const t = b.board[cell];
    if (!t || t.kind !== kind || t.rotten || seen.has(cell)) continue;
    const group: number[] = [];
    const stack = [cell];
    seen.add(cell);
    while (stack.length) {
      const c = stack.pop()!;
      group.push(c);
      for (const n of neighbours(c, b.rules)) {
        const tn = b.board[n];
        if (tn && tn.kind === kind && !tn.rotten && !seen.has(n)) {
          seen.add(n);
          stack.push(n);
        }
      }
    }
    out.push(group);
  }
  return out.sort((x, y) => y.length - x.length);
}

const MOD_OF: Record<string, string> = {
  dorure: 'dore', arrosoir: 'juteux', piment: 'epice', glacon: 'givre', jumelage: 'jumeau', petard: 'explosif', mue: 'cameleon', graine: 'murissant',
};
export const modOfItem = (id: string): string | undefined => MOD_OF[id];

/** Where to put a board-targeting item (null: nothing sensible to do with it). */
export function planBoardItem(run: RunState, id: string): ItemUse | null {
  const b = run.b;
  if (!b) return null;
  const def = itemDef(id);
  const main = mainKind(run);
  const group = clusters(run, main)[0] ?? [];
  const plain = (cells: number[]): number[] => cells.filter((c) => !b.board[c]!.mod);
  if (MOD_OF[id]) {
    const n = def.maxTiles ?? 1;
    if (id === 'mue') {
      // A Caméléon bridges a gap: a tile of another kind touching the main cluster.
      const near = new Set<number>();
      for (const c of group) for (const nb of neighbours(c, b.rules)) if (b.board[nb] && b.board[nb]!.kind !== main && !b.board[nb]!.mod) near.add(nb);
      const cell = [...near][0];
      return cell === undefined ? null : { cells: [cell] };
    }
    const pool = plain(group);
    if (pool.length === 0) return null;
    if (id === 'petard') {
      // The most surrounded tile of the cluster blows up the most neighbours.
      pool.sort((x, y) => neighbours(y, b.rules).length - neighbours(x, b.rules).length);
    }
    return { cells: pool.slice(0, n) };
  }
  if (id === 'pinceau') {
    if (group.length === 0) return null;
    const near = new Set<number>();
    for (const c of group) for (const nb of neighbours(c, b.rules)) if (b.board[nb] && b.board[nb]!.kind !== main && !b.board[nb]!.locked) near.add(nb);
    const picks = [...near].slice(0, 2);
    return picks.length ? { cells: [group[0], ...picks] } : null;
  }
  if (id === 'elagage') {
    const weak = rankedKinds(run).slice(-1)[0];
    const cells = b.board.flatMap((t, c) => (t && t.kind === weak && !t.mod && !t.locked ? [c] : [])).slice(0, 3);
    return cells.length ? { cells } : null;
  }
  if (id === 'clonage') {
    const best = group.slice().sort((x, y) => (b.board[y]!.bonus ?? 0) + (b.board[y]!.mod ? 30 : 0) - (b.board[x]!.bonus ?? 0) - (b.board[x]!.mod ? 30 : 0))[0];
    return best === undefined ? null : { cells: [best] };
  }
  return null;
}

/** Target for an item that picks a kind. */
export function planKindItem(run: RunState, id: string): ItemUse | null {
  if (id === 'machette') {
    const weak = rankedKinds(run).slice(-1)[0];
    return { kind: weak };
  }
  return { kind: mainKind(run) };
}

/** Whether an Engrais is worth spreading now: only on one of the two best kinds. */
export function engraisKind(id: string): string | null {
  return id.startsWith('engrais_') ? id.slice('engrais_'.length) : null;
}

export const knownItem = (id: string): boolean => REG.items.has(id);
