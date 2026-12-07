import type { TotemDef } from '../core/types';
import { kindDef } from '../core/registry';

// One entry per totem. Scoring hooks are pure; state lives in `inst.data`.
export const TOTEMS: TotemDef[] = [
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
    desc: 'Chaque **banane** cueillie donne **+1 Zeste**.',
    onTile: (_c, tile) => (tile.kind === 'banane' ? { zeste: 1 } : undefined),
  },
  {
    id: 'petit_creux', name: 'Petit creux', rarity: 'commun', cost: 4, art: 'pinching_hand',
    desc: 'Les chaînes de **3 fruits exactement** donnent **+10 Zeste**.',
    onScore: (c) => (c.count === 3 ? { zeste: 10 } : undefined),
  },
  {
    id: 'glouton', name: 'Glouton', rarity: 'peu_commun', cost: 6, art: 'hippopotamus',
    desc: 'Gagne **+1 Zeste** pour toujours à chaque chaîne de **6 fruits ou plus**. (Actuellement **+{n}**)',
    init: () => ({ n: 0 }),
    vars: (inst) => ({ n: inst.data.n }),
    badge: (inst) => `+${inst.data.n}`,
    onScore: (_c, inst) => ({ zeste: inst.data.n as number }),
    afterChain: (_run, c, inst) => {
      if (c.count < 6) return;
      inst.data.n = (inst.data.n as number) + 1;
      return { changed: true };
    },
  },
  {
    id: 'rafle', name: 'Rafle', rarity: 'peu_commun', cost: 7, art: 'broom',
    desc: 'Si la chaîne emporte **tous les fruits de son type** présents sur le plateau : **×3 Zeste**.',
    onScore: (c) => (c.sweep ? { xZeste: 3 } : undefined),
  },
  {
    id: 'radin', name: 'Radin', rarity: 'commun', cost: 5, art: 'money_bag',
    desc: 'Rapporte **3 noix** à la fin de chaque branche.',
    onBranchEnd: () => ({ noix: 3 }),
  },
  {
    id: 'echo', name: 'Écho', rarity: 'rare', cost: 8, art: 'bell',
    desc: 'Le **dernier fruit** de la chaîne est compté **2 fois de plus**.',
    retrigger: (c, _tile, index) => (index === c.count - 1 ? 2 : 0),
  },
  {
    id: 'greffon', name: 'Greffon', rarity: 'rare', cost: 8, art: 'herb',
    desc: 'Les **{a}** et les **{b}** se relient entre eux.',
    init: (run, rand) => {
      const a = run.kinds[Math.floor(rand() * run.kinds.length)];
      const others = run.kinds.filter((k) => k !== a);
      return { a, b: others[Math.floor(rand() * others.length)] };
    },
    vars: (inst) => ({ a: kindDef(inst.data.a as string).plural, b: kindDef(inst.data.b as string).plural }),
    link: (a, b, inst) => a === inst.data.a && b === inst.data.b,
  },
  {
    id: 'petite_main', name: 'Petite main', rarity: 'peu_commun', cost: 6, art: 'baby',
    desc: 'Les chaînes de **2 fruits** sont autorisées.',
    rules: (r) => { r.minChain = Math.min(r.minChain, 2); },
  },
  {
    id: 'miroir', name: 'Miroir d’eau', rarity: 'legendaire', cost: 12, art: 'mirror',
    desc: 'Copie l’effet du totem **à sa droite**.',
    copyRight: true,
  },
  {
    id: 'roulette', name: 'Coup de chance', rarity: 'peu_commun', cost: 6, art: 'game_die',
    desc: '**1 chance sur 3** de donner **×3 Zeste**.',
    onScore: (c) => (c.rand && c.rand() < 1 / 3 ? { xZeste: 3 } : undefined),
  },
];
