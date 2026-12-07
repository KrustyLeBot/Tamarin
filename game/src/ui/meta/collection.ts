// The collection screen's data: every registered content as an entry that is seen, not yet met, or locked.
import { REG } from '../../core/registry';
import type { Profile } from '../../meta/types';

export interface Entry {
  id: string;
  name: string;
  art: string;
  /** CSS colour of the frame. */
  tone: string;
  /** Rarity or family, shown in the detail sheet. */
  tag: string;
  desc: string;
  state: 'seen' | 'unseen' | 'locked';
  need: { name: string; desc: string } | null;
  cost?: number;
}

export interface Section {
  title: string;
  entries: Entry[];
}

const RARITIES = ['commun', 'peu_commun', 'rare', 'legendaire'] as const;
const RARITY_NAME = { commun: 'Commun', peu_commun: 'Peu commun', rare: 'Rare', legendaire: 'Légendaire' };
const RARITY_PLURAL = { commun: 'Communs', peu_commun: 'Peu communs', rare: 'Rares', legendaire: 'Légendaires' };
const RARITY_TONE = { commun: 'var(--r-commun)', peu_commun: 'var(--r-peu-commun)', rare: 'var(--r-rare)', legendaire: 'var(--r-legendaire)' };

/** The rules text without the live values only a run can fill in. */
export function staticRules(id: string, desc: string): { text: string; vars: Record<string, string | number> } {
  const text = desc.replace(/\s*\((?:Actuellement|Série en cours|Compteur)[^)]*\)/, '');
  if (id === 'greffon') return { text: 'Deux **types de fruits** tirés au sort quand le totem apparaît se relient entre eux.', vars: {} };
  return { text, vars: { z: 14, k: 'un type tiré au sort' } };
}

const need = (profile: Profile, unlock: string | undefined): Entry['need'] => {
  if (!unlock || profile.achievements.includes(unlock)) return null;
  const a = REG.achievements.get(unlock);
  return { name: a?.name ?? unlock, desc: a?.desc ?? '' };
};

function state(profile: Profile, id: string, locked: Entry['need']): Entry['state'] {
  if (locked) return 'locked';
  return profile.seen.includes(id) ? 'seen' : 'unseen';
}

export function totemSections(profile: Profile): Section[] {
  return RARITIES.map((r) => ({
    title: RARITY_PLURAL[r],
    entries: [...REG.totems.values()]
      .filter((d) => d.rarity === r)
      .sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'fr'))
      .map((d): Entry => {
        const n = need(profile, d.unlock);
        const rules = staticRules(d.id, d.desc);
        return { id: d.id, name: d.name, art: d.art, tone: RARITY_TONE[r], tag: RARITY_NAME[r], desc: rules.text, state: state(profile, d.id, n), need: n, cost: d.cost };
      }),
  })).filter((s) => s.entries.length);
}

export function bossSections(profile: Profile): Section[] {
  const mk = (final: boolean): Section => ({
    title: final ? 'Prédateurs finaux' : 'Prédateurs',
    entries: [...REG.bosses.values()]
      .filter((d) => !!d.final === final)
      .map((d): Entry => {
        const n = need(profile, d.unlock);
        return { id: d.id, name: d.name, art: d.art, tone: 'var(--danger)', tag: final ? 'Prédateur final' : 'Prédateur', desc: d.desc, state: state(profile, d.id, n), need: n };
      }),
  });
  return [mk(false), mk(true)].filter((s) => s.entries.length);
}

export function itemSections(profile: Profile): Section[] {
  const family = { engrais: 'Engrais', greffe: 'Greffes', ruse: 'Ruses' } as const;
  const out: Section[] = (Object.keys(family) as (keyof typeof family)[]).map((f) => ({
    title: family[f],
    entries: [...REG.items.values()]
      .filter((d) => d.family === f)
      .map((d): Entry => {
        const n = need(profile, d.unlock);
        return { id: d.id, name: d.name, art: d.art, tone: 'var(--leaf)', tag: family[f].replace(/s$/, ''), desc: d.desc, state: state(profile, d.id, n), need: n, cost: d.cost };
      }),
  }));
  out.push({
    title: 'Fruits spéciaux',
    entries: [...REG.mods.values()].map((d): Entry => ({ id: d.id, name: d.name, art: d.art, tone: 'var(--gold)', tag: 'Fruit spécial', desc: d.desc, state: state(profile, d.id, null), need: null })),
  });
  return out.filter((s) => s.entries.length);
}

export const seenCount = (sections: Section[]): [number, number] => {
  const all = sections.flatMap((s) => s.entries);
  return [all.filter((e) => e.state === 'seen').length, all.length];
};
