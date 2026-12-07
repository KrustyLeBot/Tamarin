// Every tuning number of the game in one place; the simulator (sim/) is what justifies them.
import type { Rarity, Rules } from './types';

export const SAVE_VERSION = 1;

export const BASE_RULES: Rules = {
  cols: 6,
  rows: 6,
  moves: 5,
  tosses: 3,
  tossSize: 5,
  minChain: 3,
  diagonals: true,
  jumps: 0,
  extraLength: 0,
};

export const TILES_PER_KIND = 10;
export const START_NOIX = 4;
export const TOTEM_SLOTS = 5;
export const ITEM_SLOTS = 2;
export const ETAGES = 8;

/** Pulpe of one tile at kind level 1, and what each further level adds. */
export const TILE_PULPE = 5;
export const LEVEL_TILE_PULPE = 4;
export const LEVEL_ZESTE = 1;

/** Base of a chain from its scoring length. */
export const lengthPulpe = (length: number): number => 10 * (length - 2);
export const lengthZeste = (length: number): number => length - 2;

export function chainLabel(length: number): string {
  if (length >= 20) return 'Bombance';
  if (length >= 14) return 'Banquet';
  if (length >= 10) return 'Festin';
  if (length >= 7) return 'Panier';
  if (length >= 5) return 'Brassée';
  if (length >= 4) return 'Poignée';
  return 'Bouchée';
}

const ETAGE_QUOTA = [300, 800, 2000, 5000, 11000, 20000, 35000, 50000];
const BRANCH_MULT = [1, 1.5, 2];

export function quotaFor(etage: number, branch: number, mult: number): number {
  const base =
    etage <= ETAGE_QUOTA.length
      ? ETAGE_QUOTA[etage - 1]
      : // Endless: the climb past the canopy grows faster and faster.
        ETAGE_QUOTA[ETAGE_QUOTA.length - 1] * Math.pow(1.6 + 0.15 * (etage - ETAGE_QUOTA.length), etage - ETAGE_QUOTA.length);
  return roundNice(base * BRANCH_MULT[branch] * mult);
}

/** Rounds to 2 significant digits so quotas read well. */
export function roundNice(n: number): number {
  if (n < 100) return Math.round(n);
  const mag = Math.pow(10, Math.floor(Math.log10(n)) - 1);
  return Math.round(n / mag) * mag;
}

export const BRANCH_REWARD = [3, 4, 6];
export const NOIX_PER_MOVE_LEFT = 1;
export const INTEREST_STEP = 5;
export const INTEREST_CAP = 5;
export const REROLL_BASE = 4;
export const SHOP_SLOTS = 3;

export const RARITY_WEIGHT: Record<Rarity, number> = { commun: 60, peu_commun: 28, rare: 10, legendaire: 2 };
/** Chance that a shop slot holds an item instead of a totem. */
export const SHOP_ITEM_CHANCE = 0.3;
