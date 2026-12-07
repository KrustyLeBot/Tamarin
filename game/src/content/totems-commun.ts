import { boardCells, editTile } from '../core/ops';
import { pick } from '../core/rng';
import type { TotemDef } from '../core/types';
import { num } from './totem-kit';

export const COMMUNS: TotemDef[] = [
  {
    id: 'gourmand', name: 'Gourmand', rarity: 'commun', cost: 4, art: 'face_savoring_food',
    desc: '**+4 Zeste**.',
    onScore: () => ({ zeste: 4 }),
  },
  {
    id: 'pressoir', name: 'Pressoir', rarity: 'commun', cost: 4, art: 'cup_with_straw',
    desc: '**+40 Pulpe**.',
    onScore: () => ({ pulpe: 40 }),
  },
  {
    id: 'regime', name: 'Régime doré', rarity: 'commun', cost: 5, art: 'banana', kind: 'banane',
    desc: 'Chaque **banane** cueillie : **+1 Zeste**.',
    onTile: (_c, tile) => (tile.kind === 'banane' ? { zeste: 1 } : undefined),
  },
  {
    id: 'confiture', name: 'Confiture', rarity: 'commun', cost: 5, art: 'jar', kind: 'fraise',
    desc: 'Chaque **fraise** cueillie : **+12 Pulpe**.',
    onTile: (_c, tile) => (tile.kind === 'fraise' ? { pulpe: 12 } : undefined),
  },
  {
    id: 'vendange', name: 'Vendange', rarity: 'commun', cost: 5, art: 'wine_glass', kind: 'raisin',
    desc: 'Chaque **raisin** cueilli : **+1 Zeste**.',
    onTile: (_c, tile) => (tile.kind === 'raisin' ? { zeste: 1 } : undefined),
  },
  {
    id: 'duvet', name: 'Duvet', rarity: 'commun', cost: 5, art: 'teddy_bear', kind: 'kiwi',
    desc: 'Chaque **kiwi** cueilli : **+12 Pulpe**.',
    onTile: (_c, tile) => (tile.kind === 'kiwi' ? { pulpe: 12 } : undefined),
  },
  {
    id: 'tarte', name: 'Tarte', rarity: 'commun', cost: 5, art: 'pie', kind: 'myrtille',
    desc: 'Chaque **myrtille** cueillie : **+1 Zeste**.',
    onTile: (_c, tile) => (tile.kind === 'myrtille' ? { zeste: 1 } : undefined),
  },
  {
    id: 'petit_creux', name: 'Petit creux', rarity: 'commun', cost: 4, art: 'pinching_hand',
    desc: 'Chaîne de **3 fruits exactement** : **+10 Zeste**.',
    onScore: (c) => (c.length === 3 ? { zeste: 10 } : undefined),
  },
  {
    id: 'grande_faim', name: 'Grande faim', rarity: 'commun', cost: 4, art: 'fork_and_knife_with_plate',
    desc: 'Chaîne de **6 fruits ou plus** : **+8 Zeste**.',
    onScore: (c) => (c.length >= 6 ? { zeste: 8 } : undefined),
  },
  {
    id: 'zigzag', name: 'Zigzag', rarity: 'commun', cost: 4, art: 'high_voltage',
    desc: '**+2 Zeste** par **virage** de la chaîne.',
    onScore: (c) => ({ zeste: 2 * c.shape.turns }),
  },
  {
    id: 'diagonale', name: 'Diagonale du fou', rarity: 'commun', cost: 4, art: 'chess_pawn',
    desc: '**+15 Pulpe** par lien **en diagonale**.',
    onScore: (c) => ({ pulpe: 15 * c.shape.diagSteps }),
  },
  {
    id: 'equerre', name: 'Équerre', rarity: 'commun', cost: 4, art: 'triangular_ruler',
    desc: 'Aucun lien en diagonale dans la chaîne : **+7 Zeste**.',
    onScore: (c) => (c.shape.diagSteps === 0 ? { zeste: 7 } : undefined),
  },
  {
    id: 'vertige', name: 'Vertige', rarity: 'commun', cost: 4, art: 'dizzy',
    desc: 'Chaque fruit de la **rangée du haut** : **+25 Pulpe**.',
    onTile: (c, _tile, index) => (c.path[index] < c.rules.cols ? { pulpe: 25 } : undefined),
  },
  {
    id: 'racines', name: 'Racines', rarity: 'commun', cost: 4, art: 'carrot',
    desc: 'Chaque fruit de la **rangée du bas** : **+2 Zeste**.',
    onTile: (c, _tile, index) => (c.path[index] >= (c.rules.rows - 1) * c.rules.cols ? { zeste: 2 } : undefined),
  },
  {
    id: 'leve_tot', name: 'Lève-tôt', rarity: 'commun', cost: 4, art: 'sunrise',
    desc: '**Première Cueillette** de la branche : **+15 Zeste**.',
    onScore: (c) => (c.isFirst ? { zeste: 15 } : undefined),
  },
  {
    id: 'econome', name: 'Économe', rarity: 'commun', cost: 4, art: 'abacus',
    desc: '**+3 Zeste** par **Balancer** restant.',
    onScore: (c) => ({ zeste: 3 * c.tossesLeft }),
  },
  {
    id: 'nerveux', name: 'Nerveux', rarity: 'commun', cost: 4, art: 'anxious_face_with_sweat',
    desc: '**+30 Pulpe** par **Balancer** utilisé dans cette branche.',
    onScore: (c) => ({ pulpe: 30 * c.tossesUsed }),
  },
  {
    id: 'tirelire', name: 'Tirelire', rarity: 'commun', cost: 5, art: 'peanuts',
    desc: '**+1 Zeste** par **3 noix** possédées. (Actuellement **+{n}**.)',
    vars: (_inst, run) => ({ n: Math.floor(run.noix / 3) }),
    badge: (_inst, run) => `+${Math.floor(run.noix / 3)}`,
    onScore: (c) => ({ zeste: Math.floor(c.run.noix / 3) }),
  },
  {
    id: 'glaneur', name: 'Glaneur', rarity: 'commun', cost: 5, art: 'sheaf_of_rice',
    desc: 'Chaîne de **5 fruits ou plus** : **+1 noix**.',
    onScore: (c) => (c.length >= 5 ? { noix: 1 } : undefined),
  },
  {
    id: 'radin', name: 'Radin', rarity: 'commun', cost: 5, art: 'money_bag',
    desc: '**+3 noix** à la fin de chaque branche.',
    onBranchEnd: () => ({ noix: 3 }),
  },
  {
    id: 'balancoire', name: 'Balançoire', rarity: 'commun', cost: 5, art: 'playground_slide',
    desc: '**+1 Balancer** par branche.',
    rules: (r) => { r.tosses += 1; },
  },
  {
    id: 'parasite', name: 'Parasite', rarity: 'commun', cost: 4, art: 'mosquito',
    desc: '**+{z} Zeste**. Perd **2 Zeste** à la fin de chaque branche et **disparaît** à 0.',
    init: () => ({ z: 14 }),
    vars: (inst) => ({ z: num(inst, 'z') }),
    badge: (inst) => `+${num(inst, 'z')}`,
    onScore: (_c, inst) => ({ zeste: num(inst, 'z') }),
    onBranchEnd: (_run, inst) => {
      inst.data.z = num(inst, 'z') - 2;
      return num(inst, 'z') <= 0 ? { destroy: true } : { changed: true };
    },
  },
  {
    id: 'jardinier', name: 'Jardinier', rarity: 'commun', cost: 5, art: 'tulip',
    desc: 'Au début de chaque branche, un fruit du plateau devient **Juteux** pour toujours.',
    onBranchStart: (run, _inst, rand) => {
      const b = run.b!;
      const plain = boardCells(b, (t) => !t.mod);
      if (plain.length === 0) return;
      editTile(run, b.board[pick(rand, plain)]!.id, (t) => { t.mod = 'juteux'; });
    },
  },
  {
    id: 'sprint', name: 'Sprint', rarity: 'commun', cost: 4, art: 'rocket',
    desc: '**+3 Zeste** par **Cueillette restante** après celle-ci.',
    onScore: (c) => ({ zeste: 3 * (c.movesLeft - 1) }),
  },
  {
    id: 'grand_ecart', name: 'Grand écart', rarity: 'commun', cost: 4, art: 'butterfly',
    desc: 'Chaîne qui touche le bord **gauche** et le bord **droit** : **+12 Zeste**.',
    onScore: (c) => (c.shape.touchesLeft && c.shape.touchesRight ? { zeste: 12 } : undefined),
  },
  {
    id: 'collier', name: 'Collier', rarity: 'commun', cost: 5, art: 'prayer_beads',
    desc: 'Chaque **fruit spécial** de la chaîne : **+20 Pulpe**.',
    onTile: (_c, tile) => (tile.mod ? { pulpe: 20 } : undefined),
  },
];
