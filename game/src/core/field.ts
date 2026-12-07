// The clearing: where fruits may go, how tamarins and hunters move. Planning functions are pure,
// so the UI can draw intent arrows and the preview can run the same rules.
import { hex } from './hex';
import { bossDef, kindDef, modDef, totemDef } from './registry';
import { shuffle, type Rand } from './rng';
import type { BranchState, Intent, Placed, RunState, Tile } from './types';

export const SCARE_DAYS = 2;

/** Starting cells of the troupe: evenly spread around the center. */
export function troupeCells(radius: number, count: number): number[] {
  const h = hex(radius);
  if (count <= 1) return [h.center];
  const ring = h.ring(count > 6 ? 2 : 1);
  // Ring cells are in reading order; sort them by angle so "evenly spread" means around the circle.
  const byAngle = [...ring].sort((a, b) => angle(radius, a) - angle(radius, b));
  const out: number[] = [];
  for (let i = 0; i < count && i < byAngle.length; i++) out.push(byAngle[Math.floor((i * byAngle.length) / count)]);
  return out;
}

function angle(radius: number, cell: number): number {
  const { q, r } = hex(radius).cells[cell];
  return Math.atan2(1.5 * r, Math.sqrt(3) * (q + r / 2));
}

/** Rocks on cells at distance 2 or more from the center, never cutting the troupe in. */
export function dealRocks(b: BranchState, count: number, rand: Rand): number[] {
  const h = hex(b.rules.radius);
  const free = shuffle(rand, h.cells.map((_, i) => i).filter((i) => h.dist(h.center, i) >= 2 && isEmpty(b, i)));
  const out = free.slice(0, Math.max(0, count));
  for (const c of out) b.rocks[c] = true;
  return out;
}

/** No fruit, rock, tamarin or hunter. */
export function isEmpty(b: BranchState, cell: number): boolean {
  return !b.fruits[cell] && !b.rocks[cell] && !b.tamarins.some((t) => t.cell === cell) && !b.hunters.some((h) => h.cell === cell);
}

export function placeError(b: BranchState, cell: number, tile: Tile): string | null {
  if (cell < 0 || cell >= b.fruits.length) return 'Case hors de la clairière';
  if (!isEmpty(b, cell)) return 'Case occupée';
  if (b.boss && bossDef(b.boss).canPlace && !bossDef(b.boss).canPlace!(b, cell, tile)) return 'Le Prédateur interdit cette case';
  return null;
}

/** Days before a fruit just placed is ripe. */
export function ripenOf(run: RunState, tile: Tile): number {
  const b = run.b!;
  const mods = !(b.boss && bossDef(b.boss).noMods);
  let days = kindDef(tile.kind).ripen + (mods && tile.mod ? modDef(tile.mod).ripen ?? 0 : 0) + b.rules.ripen;
  for (const inst of run.totems) {
    const def = totemDef(inst.id);
    if (def.ripen) days = def.ripen(days, tile, inst, run);
  }
  return Math.max(0, Math.round(days));
}

export function attracts(b: BranchState, cell: number, f: Placed | null): f is Placed {
  if (!f || f.wait > 0 || f.rotten) return false;
  return !(b.boss && bossDef(b.boss).attracts && !bossDef(b.boss).attracts!(b, cell, f));
}

/**
 * What every tamarin does at the end of the day, in id order. Each one goes for the nearest ripe
 * fruit it sees (ties: more Pulpe, then reading order); next to it, it jumps on it and eats it;
 * further away, it steps one cell closer. A fruit already eaten by an earlier tamarin is gone.
 */
export function planMoves(b: BranchState, pulpeOf: (tile: Tile) => number): Intent[] {
  const h = hex(b.rules.radius);
  const pos = b.tamarins.map((t) => t.cell);
  const eaten = new Set<number>();
  const out: Intent[] = [];
  for (let i = 0; i < b.tamarins.length; i++) {
    const tam = b.tamarins[i];
    const from = tam.cell;
    if (tam.scared > 0) {
      out.push({ tamarin: tam.id, from, to: from, target: null, eats: false });
      continue;
    }
    let target = -1;
    let bestD = Infinity;
    let bestP = -1;
    for (let cell = 0; cell < b.fruits.length; cell++) {
      const f = b.fruits[cell];
      if (eaten.has(cell) || !attracts(b, cell, f)) continue;
      const d = h.dist(from, cell);
      if (d > b.rules.sight) continue;
      const p = pulpeOf(f.tile);
      if (d < bestD || (d === bestD && p > bestP)) {
        target = cell;
        bestD = d;
        bestP = p;
      }
    }
    if (target < 0) {
      out.push({ tamarin: tam.id, from, to: from, target: null, eats: false });
      continue;
    }
    if (bestD === 1) {
      eaten.add(target);
      pos[i] = target;
      out.push({ tamarin: tam.id, from, to: target, target, eats: true });
      continue;
    }
    const step = h.nb[from]
      .filter((n) => h.dist(n, target) < bestD && !b.rocks[n] && !b.fruits[n] && !pos.includes(n) && !b.hunters.some((x) => x.cell === n))
      .sort((a, c) => h.dist(a, target) - h.dist(c, target) || a - c)[0];
    if (step !== undefined) pos[i] = step;
    out.push({ tamarin: tam.id, from, to: step ?? from, target, eats: false });
  }
  return out;
}

export interface HuntIntent {
  hunter: number;
  from: number;
  to: number;
  /** Tamarin it pounces on (it stays on its cell), or null. */
  pounce: number | null;
}

/** Hunters stalk the nearest tamarin that is not already frozen; next to it, they pounce. */
export function planHunts(b: BranchState): HuntIntent[] {
  const h = hex(b.rules.radius);
  const pos = b.hunters.map((x) => x.cell);
  const out: HuntIntent[] = [];
  b.hunters.forEach((hunter, i) => {
    const from = hunter.cell;
    const prey = b.tamarins
      .filter((t) => t.scared === 0)
      .sort((a, c) => h.dist(from, a.cell) - h.dist(from, c.cell) || a.id - c.id)[0];
    if (hunter.rest > 0 || !prey) {
      out.push({ hunter: hunter.id, from, to: from, pounce: null });
      return;
    }
    const d = h.dist(from, prey.cell);
    if (d === 1) {
      out.push({ hunter: hunter.id, from, to: from, pounce: prey.id });
      return;
    }
    const step = h.nb[from]
      .filter((n) => h.dist(n, prey.cell) < d && !b.rocks[n] && !b.fruits[n] && !b.tamarins.some((t) => t.cell === n) && !pos.includes(n))
      .sort((a, c) => a - c)[0];
    if (step !== undefined) pos[i] = step;
    out.push({ hunter: hunter.id, from, to: step ?? from, pounce: null });
  });
  return out;
}

/** A cell on the rim, as far as possible from the troupe, for a hunter to enter from. */
export function hunterSpawn(b: BranchState): number | null {
  const h = hex(b.rules.radius);
  const rim = h.ring(b.rules.radius).filter((c) => isEmpty(b, c));
  if (rim.length === 0) return null;
  const score = (c: number) => Math.min(...b.tamarins.map((t) => h.dist(c, t.cell)));
  return rim.sort((a, c) => score(c) - score(a) || a - c)[0];
}
