// What the shop screens say about an offer: names, rules text, why a purchase is blocked.
import { INTEREST_STEP, itemDef, packDef, totemDef, upgradeDef, type ItemDef, type Offer, type PackChoice, type RunState, type TotemDef } from '../../core';

export const FAMILY = { engrais: 'Engrais', greffe: 'Greffe', ruse: 'Ruse' } as const;
export const RARITY = { commun: 'Commun', peu_commun: 'Peu commun', rare: 'Rare', legendaire: 'Légendaire' } as const;
export const RARITY_COLOR = { commun: 'var(--r-commun)', peu_commun: 'var(--r-peu-commun)', rare: 'var(--r-rare)', legendaire: 'var(--r-legendaire)' } as const;

export interface OfferInfo {
  kind: 'totem' | 'item' | 'pack' | 'upgrade';
  name: string;
  art: string;
  desc: string;
  vars: Record<string, string | number>;
  tag: string;
}

export function offerInfo(o: Offer, run: RunState): OfferInfo {
  if (o.type === 'item') {
    const d = itemDef(o.item);
    return { kind: 'item', name: d.name, art: d.art, desc: d.desc, vars: {}, tag: FAMILY[d.family] };
  }
  if (o.type === 'pack') {
    const d = packDef(o.pack);
    return { kind: 'pack', name: d.name, art: d.art, desc: d.desc, vars: {}, tag: 'Paquet' };
  }
  if (o.type === 'upgrade') {
    const d = upgradeDef(o.upgrade);
    return { kind: 'upgrade', name: d.name, art: d.art, desc: d.desc, vars: {}, tag: 'Aménagement' };
  }
  const d = totemDef(o.totem.id);
  return { kind: 'totem', name: d.name, art: d.art, desc: d.desc, vars: d.vars?.(o.totem, run) ?? {}, tag: RARITY[d.rarity] };
}

/** Why the player cannot buy this offer right now; '' when they can. */
export function whyBlocked(run: RunState, o: Offer): string {
  if (o.sold) return 'Déjà vendu';
  if (run.noix < o.cost) return 'Pas assez de noix';
  if (o.type === 'totem' && run.totems.length >= run.totemSlots) return 'Plus de place pour un totem';
  if (o.type === 'item' && run.items.length >= run.itemSlots) return 'Besace pleine';
  return '';
}

/** One or two short sentences on when a totem acts, from the hooks it defines. */
export function totemWhen(def: TotemDef): string {
  const out: string[] = [];
  if (def.copyRight) out.push('Joue comme le totem posé à sa droite.');
  if (def.onFruit || def.retrigger) out.push('Agit sur les fruits du festin, un par un, dans l’ordre des tamarins.');
  if (def.onFeast) out.push('Joue une fois par festin, après les fruits, de gauche à droite.');
  if (def.rules || def.ripen) out.push('Change les règles de la clairière tant qu’il est en place.');
  if (def.afterDay) out.push('Réagit à la fin de chaque jour.');
  if (def.onToss) out.push('Réagit à chaque Balancer.');
  if (def.onBranchStart) out.push('Agit au début de chaque branche.');
  if (def.onBranchEnd) out.push('Agit à la fin de chaque branche.');
  return out.slice(0, 2).join(' ');
}

export function interestOf(run: RunState): { gain: number; cap: number } {
  return { gain: Math.min(run.eco.interestCap, Math.floor(run.noix / INTEREST_STEP)), cap: run.eco.interestCap };
}

export interface PackChoiceInfo {
  name: string;
  desc: string;
  tag: string;
  /** Engrais of a pack: the level is applied at once. */
  instantKind: string | null;
  item: ItemDef | null;
}

export function choiceBlocked(run: RunState, c: PackChoice): string {
  if (c.type === 'totem' && run.totems.length >= run.totemSlots) return 'Plus de place pour un totem';
  if (c.type === 'item') {
    const d = itemDef(c.item);
    const instant = d.family === 'engrais' && d.target === 'none';
    if (!instant && run.items.length >= run.itemSlots) return 'Besace pleine';
  }
  return '';
}

/** Kinds whose level went up between two runs, with their new level. */
export function levelUps(before: RunState, after: RunState): { kind: string; level: number }[] {
  return Object.keys(after.kindLevels)
    .filter((k) => after.kindLevels[k] > (before.kindLevels[k] ?? 1))
    .map((k) => ({ kind: k, level: after.kindLevels[k] }));
}
