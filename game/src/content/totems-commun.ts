import type { TotemDef } from '../core/types';
import { centerDist, num, onRim, rocksAround } from './totem-kit';

export const COMMUNS: TotemDef[] = [
  // Flat
  {
    id: 'gourmand', name: 'Gourmand', rarity: 'commun', cost: 4, art: 'face_savoring_food',
    desc: '**+2 Zeste** à chaque festin.',
    onFeast: () => ({ zeste: 2 }),
  },
  {
    id: 'pressoir', name: 'Pressoir', rarity: 'commun', cost: 4, art: 'cup_with_straw',
    desc: '**+20 Pulpe** à chaque festin.',
    onFeast: () => ({ pulpe: 20 }),
  },
  // One kind
  {
    id: 'regime', name: 'Régime doré', rarity: 'commun', cost: 4, art: 'banana', kind: 'banane',
    desc: 'Chaque **banane** mangée : **+2 Zeste**.',
    onFruit: (_c, e) => (e.tile.kind === 'banane' ? { zeste: 2 } : undefined),
  },
  {
    id: 'confiture', name: 'Confiture', rarity: 'commun', cost: 4, art: 'jar', kind: 'fraise',
    desc: 'Chaque **fraise** mangée : **+10 Pulpe**.',
    onFruit: (_c, e) => (e.tile.kind === 'fraise' ? { pulpe: 10 } : undefined),
  },
  {
    id: 'vendange', name: 'Vendange', rarity: 'commun', cost: 4, art: 'wine_glass', kind: 'raisin',
    desc: 'Chaque **raisin** mangé : **+2 Zeste**.',
    onFruit: (_c, e) => (e.tile.kind === 'raisin' ? { zeste: 2 } : undefined),
  },
  {
    id: 'duvet', name: 'Duvet', rarity: 'commun', cost: 4, art: 'teddy_bear', kind: 'kiwi',
    desc: 'Chaque **kiwi** mangé : **+12 Pulpe**.',
    onFruit: (_c, e) => (e.tile.kind === 'kiwi' ? { pulpe: 12 } : undefined),
  },
  // Size of the festin
  {
    id: 'appetit', name: 'Appétit d’oiseau', rarity: 'commun', cost: 3, art: 'pinching_hand',
    desc: 'Festin de **2 mangeurs exactement** : **+3 Zeste**.',
    onFeast: (c) => (c.eaters === 2 ? { zeste: 3 } : undefined),
  },
  {
    id: 'grande_faim', name: 'Grande faim', rarity: 'commun', cost: 4, art: 'fork_and_knife_with_plate',
    desc: 'Festin de **3 mangeurs ou plus** : **+4 Zeste**.',
    unlock: 'feast_3',
    onFeast: (c) => (c.eaters >= 3 ? { zeste: 4 } : undefined),
  },
  // Timing
  {
    id: 'leve_tot', name: 'Lève-tôt', rarity: 'commun', cost: 4, art: 'sunrise',
    desc: 'Pendant les **3 premiers jours** de la branche : **+3 Zeste**.',
    onFeast: (c) => (c.day < 3 ? { zeste: 3 } : undefined),
  },
  {
    id: 'sablier', name: 'Sablier', rarity: 'commun', cost: 4, art: 'hourglass_not_done',
    desc: '**Dernier jour** de la branche : **+6 Zeste**.',
    unlock: 'last_gasp',
    onFeast: (c) => (c.isLast ? { zeste: 6 } : undefined),
  },
  {
    id: 'sieste', name: 'Sieste', rarity: 'commun', cost: 4, art: 'bed',
    desc: 'Festin d’un jour de **repos** : **+25 Pulpe** et **+3 Zeste**.',
    unlock: 'rest_feast',
    onFeast: (c) => (c.placed === null ? { pulpe: 25, zeste: 3 } : undefined),
  },
  // Space
  {
    id: 'cailloux', name: 'Cailloux', rarity: 'commun', cost: 4, art: 'rock',
    desc: 'Chaque fruit mangé : **+10 Pulpe** par **rocher** voisin.',
    onFruit: (c, e) => {
      const n = rocksAround(c, e.cell);
      return n ? { pulpe: 10 * n } : undefined;
    },
  },
  {
    id: 'lisiere', name: 'Lisière', rarity: 'commun', cost: 4, art: 'evergreen_tree',
    desc: 'Chaque fruit mangé sur la **lisière** de la clairière : **+2 Zeste**.',
    unlock: 'rim_feast',
    onFruit: (c, e) => (onRim(c, e.cell) ? { zeste: 2 } : undefined),
  },
  {
    id: 'coeur', name: 'Cœur de clairière', rarity: 'commun', cost: 4, art: 'bullseye',
    desc: 'Chaque fruit mangé à **1 case du centre** ou moins : **+15 Pulpe**.',
    onFruit: (c, e) => (centerDist(c, e.cell) <= 1 ? { pulpe: 15 } : undefined),
  },
  // Economy
  {
    id: 'tirelire', name: 'Tirelire', rarity: 'commun', cost: 4, art: 'money_bag',
    desc: 'Chaque branche franchie : **+1 noix**, et **2 noix** de plus mises de côté : vendue, la tirelire les rend. (Compteur : **{n}** noix.)',
    init: () => ({ n: 0 }),
    vars: (inst) => ({ n: num(inst, 'n') }),
    badge: (inst) => `${num(inst, 'n')}`,
    onBranchEnd: (_run, inst) => {
      inst.data.n = num(inst, 'n') + 2;
      return { noix: 1, changed: true };
    },
    sellValue: (inst) => 2 + num(inst, 'n'),
  },
  {
    id: 'recycleur', name: 'Recycleur', rarity: 'commun', cost: 3, art: 'recycling_symbol',
    desc: 'Chaque **Balancer** utilisé : **+1 noix**.',
    unlock: 'balancer_30',
    onToss: () => ({ noix: 1 }),
  },
  {
    id: 'cueilleur', name: 'Cueilleur', rarity: 'commun', cost: 4, art: 'chestnut',
    desc: 'Chaque festin de **3 mangeurs ou plus** rapporte **1 noix**.',
    onFeast: (c) => (c.eaters >= 3 ? { noix: 1 } : undefined),
  },
];
