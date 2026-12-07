import type { TotemDef } from '../core/types';
import { permanent } from './totem-kit';

export const LEGENDAIRES: TotemDef[] = [
  {
    id: 'miroir', name: 'Miroir d’eau', rarity: 'legendaire', cost: 12, art: 'mirror',
    desc: 'Copie l’effet du totem **à sa droite**.',
    unlock: 'win_3',
    copyRight: true,
  },
  {
    id: 'arbre_monde', name: 'Arbre-monde', rarity: 'legendaire', cost: 12, art: 'evergreen_tree',
    desc: 'Chaque fruit cueilli : **+3 Zeste**.',
    unlock: 'chain_20',
    onTile: () => ({ zeste: 3 }),
  },
  {
    id: 'eclipse', name: 'Éclipse', rarity: 'legendaire', cost: 12, art: 'new_moon',
    desc: 'Chaque chaîne compte **3 fruits de plus**.',
    unlock: 'score_100k',
    rules: (r) => { r.extraLength += 3; },
  },
  {
    id: 'roi_jungle', name: 'Roi de la jungle', rarity: 'legendaire', cost: 12, art: 'crown',
    desc: '**×1,25 Zeste** par totem **à sa gauche**.',
    unlock: 'boss_25',
    onScore: (c, inst) => {
      const left = c.run.totems.indexOf(inst);
      return left > 0 ? { xZeste: 1.25 ** left } : undefined;
    },
  },
  {
    id: 'corne', name: 'Corne d’abondance', rarity: 'legendaire', cost: 12, art: 'wrapped_gift',
    desc: '**+1 Cueillette**, **+1 Balancer** et **+1 emplacement d’objet**.',
    unlock: 'alt_4',
    rules: (r) => { r.moves += 1; r.tosses += 1; },
    ...permanent((run) => { run.itemSlots += 1; }, (run) => { run.itemSlots -= 1; }),
  },
];
