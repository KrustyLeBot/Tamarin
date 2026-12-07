// What an achievement unlocks, and which achievement unlocks a given content: both read off the `unlock` fields.
import { REG } from '../../core/registry';

export interface UnlockRef {
  kind: 'totem' | 'troupe' | 'boss' | 'item' | 'upgrade';
  id: string;
  name: string;
  art: string;
}

type WithUnlock = { id: string; name: string; art: string; unlock?: string };

const maps: [UnlockRef['kind'], Map<string, WithUnlock>][] = [
  ['totem', REG.totems],
  ['troupe', REG.troupes],
  ['boss', REG.bosses],
  ['item', REG.items],
  ['upgrade', REG.upgrades],
];

export const KIND_LABEL: Record<UnlockRef['kind'], string> = {
  totem: 'Totem', troupe: 'Troupe', boss: 'Prédateur', item: 'Objet', upgrade: 'Aménagement',
};

export function unlocksOf(achievementId: string): UnlockRef[] {
  const out: UnlockRef[] = [];
  for (const [kind, map] of maps) {
    for (const d of map.values()) if (d.unlock === achievementId) out.push({ kind, id: d.id, name: d.name, art: d.art });
  }
  return out;
}

export function achievementName(id: string | undefined): string | null {
  return id ? (REG.achievements.get(id)?.name ?? null) : null;
}
