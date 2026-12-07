import { isEmpty } from '../core/field';
import { pick } from '../core/rng';
import type { TotemDef } from '../core/types';
import { centerDist, isSlow, modsActive, num } from './totem-kit';

export const PEU_COMMUNS: TotemDef[] = [
  // One kind (offered only when the verger grows it)
  {
    id: 'couronne', name: 'Couronne d’ananas', rarity: 'peu_commun', cost: 7, art: 'pineapple', kind: 'ananas',
    desc: 'Chaque **ananas** mangé : **×1,5 Zeste**.',
    unlock: 'slow_fruit',
    onFruit: (_c, e) => (e.tile.kind === 'ananas' ? { xZeste: 1.5 } : undefined),
  },
  {
    id: 'bouquet', name: 'Bouquet', rarity: 'peu_commun', cost: 6, art: 'cherries', kind: 'cerise',
    desc: 'Chaque **cerise** mangée : **+3 Zeste**.',
    onFruit: (_c, e) => (e.tile.kind === 'cerise' ? { zeste: 3 } : undefined),
  },
  {
    id: 'muffin', name: 'Muffin', rarity: 'peu_commun', cost: 6, art: 'pie', kind: 'myrtille',
    desc: 'Chaque **myrtille** mangée : **+18 Pulpe**.',
    onFruit: (_c, e) => (e.tile.kind === 'myrtille' ? { pulpe: 18 } : undefined),
  },
  {
    id: 'zesteur', name: 'Zesteur', rarity: 'peu_commun', cost: 6, art: 'tangerine', kind: 'orange',
    desc: 'Chaque **orange** mangée : **+3 Zeste**.',
    onFruit: (_c, e) => (e.tile.kind === 'orange' ? { zeste: 3 } : undefined),
  },
  // Same fruit, one mouth, a crowd
  {
    id: 'monoculture', name: 'Monoculture', rarity: 'peu_commun', cost: 6, art: 'sheaf_of_rice',
    desc: 'Festin d’**un seul type** de fruit (2 mangeurs ou plus) : **×2 Zeste**.',
    unlock: 'mono_feast',
    onFeast: (c) => (c.sameKind ? { xZeste: 2 } : undefined),
  },
  {
    id: 'loup', name: 'Loup solitaire', rarity: 'peu_commun', cost: 6, art: 'face_with_peeking_eye',
    desc: '**Grignotage** (un seul mangeur) : **×4 Zeste**.',
    onFeast: (c) => (c.eaters === 1 ? { xZeste: 4 } : undefined),
  },
  {
    id: 'banquet', name: 'Banquet', rarity: 'peu_commun', cost: 7, art: 'bottle_with_popping_cork',
    desc: 'Festin de **4 mangeurs ou plus** : **×2 Zeste**.',
    unlock: 'feast_4',
    onFeast: (c) => (c.eaters >= 4 ? { xZeste: 2 } : undefined),
  },
  // Timing
  {
    id: 'patience', name: 'Patience', rarity: 'peu_commun', cost: 6, art: 'prayer_beads',
    desc: 'Chaque **fruit lent** mangé (kiwi, ananas) : **×1,3 Zeste**.',
    onFruit: (_c, e) => (isSlow(e) ? { xZeste: 1.3 } : undefined),
  },
  {
    id: 'va_tout', name: 'Va-tout', rarity: 'peu_commun', cost: 6, art: 'slot_machine',
    desc: '**Dernier jour** de la branche : **×3 Zeste**.',
    onFeast: (c) => (c.isLast ? { xZeste: 3 } : undefined),
  },
  {
    id: 'cadence', name: 'Cadence', rarity: 'peu_commun', cost: 7, art: 'drum',
    desc: 'Festin le **lendemain d’un festin** : **+5 Zeste**.',
    unlock: 'score_1k',
    onFeast: (c) => (c.prev && c.prev.day === c.day - 1 ? { zeste: 5 } : undefined),
  },
  {
    id: 'entree', name: 'Entrée', rarity: 'peu_commun', cost: 6, art: 'sandwich',
    desc: 'Le **premier festin** de chaque branche : **×2 Zeste**.',
    onFeast: (c) => (c.prev === null ? { xZeste: 2 } : undefined),
  },
  // Space
  {
    id: 'explorateur', name: 'Explorateur', rarity: 'peu_commun', cost: 6, art: 'hiking_boot',
    desc: 'Chaque fruit mangé : **+8 Pulpe par case** de distance au centre.',
    unlock: 'etage_5',
    onFruit: (c, e) => {
      const d = centerDist(c, e.cell);
      return d ? { pulpe: 8 * d } : undefined;
    },
  },
  // Scaling and counters
  {
    id: 'ruche', name: 'Ruche', rarity: 'peu_commun', cost: 6, art: 'honeybee',
    desc: '**+1 Pulpe** à chaque festin pour **chaque fruit mangé** depuis l’achat. (Compteur : **{n}**.)',
    init: () => ({ n: 0 }),
    vars: (inst) => ({ n: num(inst, 'n') }),
    badge: (inst) => `+${num(inst, 'n')}`,
    onFeast: (_c, inst) => (num(inst, 'n') ? { pulpe: num(inst, 'n') } : undefined),
    afterDay: (_run, day, inst) => {
      if (!day.eaten.length) return;
      inst.data.n = num(inst, 'n') + day.eaten.length;
      return { changed: true };
    },
  },
  // Retrigger
  {
    id: 'rappel', name: 'Rappel', rarity: 'peu_commun', cost: 7, art: 'curly_loop',
    desc: 'Les fruits **spéciaux** (avec un mod) comptent **deux fois**.',
    unlock: 'five_totems',
    retrigger: (c, e) => (e.tile.mod && modsActive(c) ? 1 : 0),
  },
  // Balancer
  {
    id: 'jongleur', name: 'Jongleur', rarity: 'peu_commun', cost: 6, art: 'circus_tent',
    desc: '**+15 Pulpe** par **Balancer** utilisé dans la branche.',
    onFeast: (c) => (c.tossesUsed ? { pulpe: 15 * c.tossesUsed } : undefined),
  },
  {
    id: 'fronde', name: 'Fronde', rarity: 'peu_commun', cost: 6, art: 'bow_and_arrow',
    desc: '**+1 Balancer** par branche.',
    rules: (r) => { r.tosses += 1; },
  },
  // Chance
  {
    id: 'de_du_singe', name: 'Dé du singe', rarity: 'peu_commun', cost: 6, art: 'game_die',
    desc: '**2 chances sur 5**, à chaque festin : **×2 Zeste**.',
    onFeast: (c) => (c.rand && c.rand() < 0.4 ? { xZeste: 2 } : undefined),
  },
  // Predators
  {
    id: 'amulette', name: 'Amulette', rarity: 'peu_commun', cost: 6, art: 'four_leaf_clover',
    desc: 'Un tamarin gelé **dégèle un jour plus tôt**.',
    unlock: 'first_scare',
    afterDay: (run) => {
      for (const t of run.b!.tamarins) if (t.scared > 0) t.scared--;
    },
  },
  // Rules of the clearing
  {
    id: 'defricheur', name: 'Défricheur', rarity: 'peu_commun', cost: 6, art: 'axe',
    desc: '**2 rochers de moins** sur la clairière.',
    rules: (r) => { r.rocks = Math.max(0, r.rocks - 2); },
  },
  {
    id: 'fruit_tombe', name: 'Fruit tombé', rarity: 'peu_commun', cost: 6, art: 'fallen_leaf',
    desc: 'Au début de chaque branche, **un fruit tombe, déjà mûr**, sur la clairière.',
    unlock: 'perfect_first',
    onBranchStart: (run, _inst, rand) => {
      const b = run.b!;
      const free = b.fruits.map((_f, cell) => cell).filter((cell) => isEmpty(b, cell));
      const tile = b.bag.pop();
      if (!tile) return;
      if (free.length === 0) b.bag.push(tile);
      else b.fruits[pick(rand, free)] = { tile, wait: 0 };
    },
  },
  // Economy
  {
    id: 'rentier', name: 'Rentier', rarity: 'peu_commun', cost: 6, art: 'bank',
    desc: 'À chaque branche franchie : **+1 noix** par **4 noix** possédées (4 au plus).',
    onBranchEnd: (run) => {
      const noix = Math.min(4, Math.floor(run.noix / 4));
      return noix ? { noix } : undefined;
    },
  },
];
