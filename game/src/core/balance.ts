// Every tuning number of the game in one place; the simulator (sim/) is what justifies them.
import type { Rarity, Rules } from './types';

export const SAVE_VERSION = 2;

export const BASE_RULES: Rules = {
  radius: 3,
  days: 10,
  tosses: 2,
  hand: 3,
  sight: 2,
  troupe: 3,
  rocks: 4,
  ripen: 0,
};

export const TILES_PER_KIND = 5;
export const START_NOIX = 4;
export const TOTEM_SLOTS = 5;
export const ITEM_SLOTS = 2;
export const ETAGES = 8;

/** Pulpe each kind level past the first adds to every fruit of that kind. */
export const LEVEL_PULPE = 6;

/** Zeste of a festin by number of eaters (index = eaters); past the table, +3 per extra eater. */
const FESTIN_ZESTE = [0, 1, 2, 4, 7, 10];
export const festinZeste = (eaters: number): number =>
  eaters < FESTIN_ZESTE.length ? FESTIN_ZESTE[eaters] : FESTIN_ZESTE[FESTIN_ZESTE.length - 1] + 3 * (eaters - FESTIN_ZESTE.length + 1);
/** Extra Zeste when every eater had the same kind (2 eaters or more). */
export const SAME_KIND_ZESTE = 1;

export function festinLabel(eaters: number): string {
  if (eaters >= 5) return 'Bombance';
  if (eaters >= 4) return 'Banquet';
  if (eaters >= 3) return 'Grand festin';
  if (eaters >= 2) return 'Festin';
  return 'Grignotage';
}

const ETAGE_QUOTA = [100, 220, 450, 900, 1700, 3200, 5800, 10000];
const BRANCH_MULT = [1, 1.2, 1.5];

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
export const NOIX_PER_DAY_LEFT = 1;
export const INTEREST_STEP = 5;
export const INTEREST_CAP = 5;
export const REROLL_BASE = 4;
export const SHOP_SLOTS = 3;

export const RARITY_WEIGHT: Record<Rarity, number> = { commun: 60, peu_commun: 28, rare: 10, legendaire: 2 };
/** Chance that a shop slot holds an item instead of a totem. */
export const SHOP_ITEM_CHANCE = 0.3;
