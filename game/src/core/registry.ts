// Content lives in src/content and registers itself here, so the engine never imports content
// modules (no import cycle) and tests can register stubs.
import type { AchievementDef } from '../meta/types';
import type { AltitudeDef, BossDef, ItemDef, KindDef, ModDef, PackDef, TotemDef, TroupeDef, UpgradeDef } from './types';

export const REG = {
  kinds: new Map<string, KindDef>(),
  mods: new Map<string, ModDef>(),
  totems: new Map<string, TotemDef>(),
  bosses: new Map<string, BossDef>(),
  items: new Map<string, ItemDef>(),
  upgrades: new Map<string, UpgradeDef>(),
  packs: new Map<string, PackDef>(),
  troupes: new Map<string, TroupeDef>(),
  achievements: new Map<string, AchievementDef>(),
  /** Index 0 is altitude 1; altitude N applies entries 0..N-1. */
  altitudes: [] as AltitudeDef[],
};

function add<T extends { id: string }>(map: Map<string, T>, defs: readonly T[]): void {
  for (const d of defs) {
    if (map.has(d.id)) throw new Error(`Duplicate content id: ${d.id}`);
    map.set(d.id, d);
  }
}

export const register = {
  kinds: (d: readonly KindDef[]) => add(REG.kinds, d),
  mods: (d: readonly ModDef[]) => add(REG.mods, d),
  totems: (d: readonly TotemDef[]) => add(REG.totems, d),
  bosses: (d: readonly BossDef[]) => add(REG.bosses, d),
  items: (d: readonly ItemDef[]) => add(REG.items, d),
  upgrades: (d: readonly UpgradeDef[]) => add(REG.upgrades, d),
  packs: (d: readonly PackDef[]) => add(REG.packs, d),
  troupes: (d: readonly TroupeDef[]) => add(REG.troupes, d),
  achievements: (d: readonly AchievementDef[]) => add(REG.achievements, d),
  altitudes: (d: readonly AltitudeDef[]) => void REG.altitudes.push(...d),
};

function get<T>(map: Map<string, T>, id: string, what: string): T {
  const d = map.get(id);
  if (!d) throw new Error(`Unknown ${what}: ${id}`);
  return d;
}

export const kindDef = (id: string) => get(REG.kinds, id, 'kind');
export const modDef = (id: string) => get(REG.mods, id, 'mod');
export const totemDef = (id: string) => get(REG.totems, id, 'totem');
export const bossDef = (id: string) => get(REG.bosses, id, 'boss');
export const itemDef = (id: string) => get(REG.items, id, 'item');
export const upgradeDef = (id: string) => get(REG.upgrades, id, 'upgrade');
export const packDef = (id: string) => get(REG.packs, id, 'pack');
export const troupeDef = (id: string) => get(REG.troupes, id, 'troupe');
export const achievementDef = (id: string) => get(REG.achievements, id, 'achievement');
