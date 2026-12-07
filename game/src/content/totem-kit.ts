import { hex } from '../core/hex';
import { bossDef, kindDef } from '../core/registry';
import type { Eaten, FeastCtx, RunState, TotemDef, TotemInst } from '../core/types';

export const num = (inst: TotemInst, key: string): number => (inst.data[key] as number | undefined) ?? 0;

/** French number: decimal comma, no trailing zeros. */
export const fr = (n: number): string => String(Math.round(n * 100) / 100).replace('.', ',');

export const modsActive = (c: FeastCtx): boolean => !(c.branch.boss && bossDef(c.branch.boss).noMods);

/** Distance of a cell from the center of the clearing. */
export function centerDist(c: FeastCtx, cell: number): number {
  const h = hex(c.rules.radius);
  return h.dist(h.center, cell);
}

export const onRim = (c: FeastCtx, cell: number): boolean => centerDist(c, cell) === c.rules.radius;

/** Rocks touching a cell. */
export const rocksAround = (c: FeastCtx, cell: number): number => hex(c.rules.radius).nb[cell].filter((n) => c.branch.rocks[n]).length;

/** Kinds that take this many days or more to ripen are "slow" (kiwi, ananas). */
export const SLOW_RIPEN = 3;
export const isSlow = (e: Eaten): boolean => kindDef(e.tile.kind).ripen >= SLOW_RIPEN;

/** Effects applied once on purchase and undone on sale; `on` keeps a totem put in the row by other means from undoing what it never did. */
export function permanent(apply: (run: RunState) => void, undo: (run: RunState) => void): Pick<TotemDef, 'onBuy' | 'onSell'> {
  return {
    onBuy: (run, inst) => {
      if (inst.data.on === 1) return;
      inst.data.on = 1;
      apply(run);
    },
    onSell: (run, inst) => {
      if (inst.data.on !== 1) return;
      inst.data.on = 0;
      undo(run);
    },
  };
}
