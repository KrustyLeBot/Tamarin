import { bossDef } from '../core/registry';
import type { RunState, ScoreCtx, TotemDef, TotemInst } from '../core/types';

export const num = (inst: TotemInst, key: string): number => (inst.data[key] as number | undefined) ?? 0;

/** French number: decimal comma, no trailing zeros. */
export const fr = (n: number): string => String(Math.round(n * 100) / 100).replace('.', ',');

export const modsActive = (c: ScoreCtx): boolean => !(c.branch.boss && bossDef(c.branch.boss).noMods);

export const rowOfTile = (c: ScoreCtx, index: number): number => Math.floor(c.path[index] / c.rules.cols);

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

/** Kinds of the last chains, newest last, as the Palette and Idée fixe read them. */
export const streakOf = (kinds: readonly string[]): number => {
  let n = 0;
  for (let i = kinds.length - 1; i >= 0 && kinds[i] === kinds[kinds.length - 1]; i--) n++;
  return n;
};
