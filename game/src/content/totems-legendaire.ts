import type { TotemDef } from '../core/types';

export const LEGENDAIRES: TotemDef[] = [
  {
    id: 'miroir', name: 'Miroir d’eau', rarity: 'legendaire', cost: 12, art: 'mirror',
    desc: 'Copie le totem **à sa droite** : effets de score et règles.',
    unlock: 'win_3',
    copyRight: true,
  },
  {
    id: 'reine', name: 'Reine des festins', rarity: 'legendaire', cost: 12, art: 'crown',
    desc: 'Festin de **3 mangeurs ou plus** : Zeste **×(1 + 0,5 par mangeur)**, soit ×2,5 à 3 mangeurs et ×3 à 4.',
    unlock: 'score_10k',
    onFeast: (c) => (c.eaters >= 3 ? { xZeste: 1 + c.eaters / 2 } : undefined),
  },
  {
    id: 'petit_dernier', name: 'Petit dernier', rarity: 'legendaire', cost: 12, art: 'baby',
    desc: '**+1 tamarin** dans la troupe.',
    unlock: 'beyond',
    rules: (r) => { r.troupe += 1; },
  },
  {
    id: 'eternel_retour', name: 'Éternel retour', rarity: 'legendaire', cost: 12, art: 'counterclockwise_arrows_button',
    desc: 'Chaque fruit mangé **compte deux fois**.',
    unlock: 'score_100k',
    retrigger: () => 1,
  },
  {
    id: 'arbre_monde', name: 'Arbre-monde', rarity: 'legendaire', cost: 12, art: 'deciduous_tree',
    desc: 'Tous les fruits sont **mûrs dès qu’ils sont posés**.',
    unlock: 'alt_4',
    ripen: () => 0,
  },
];
