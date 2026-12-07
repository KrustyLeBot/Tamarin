import type { AltitudeDef, PackDef, TroupeDef, UpgradeDef } from '../core/types';

export const UPGRADES: UpgradeDef[] = [
  { id: 'hamac', name: 'Hamac', art: 'bed', cost: 10, desc: '**+1 Cueillette** par branche.', apply: (run) => { run.base.moves += 1; } },
  { id: 'catapulte', name: 'Catapulte', art: 'bow_and_arrow', cost: 10, desc: '**+1 Balancer** par branche.', apply: (run) => { run.base.tosses += 1; } },
  { id: 'autel', name: 'Autel', art: 'moai', cost: 12, desc: '**+1 emplacement** de totem.', apply: (run) => { run.totemSlots += 1; } },
  { id: 'besace', name: 'Grande besace', art: 'backpack', cost: 8, desc: '**+1 emplacement** d’objet.', apply: (run) => { run.itemSlots += 1; } },
  { id: 'etal', name: 'Étal élargi', art: 'shopping_cart', cost: 10, desc: 'La boutique propose **1 article de plus**.', apply: (run) => { run.eco.shopSlots += 1; } },
];

export const PACKS: PackDef[] = [
  { id: 'pack_totem', name: 'Coffre à totems', art: 'package', cost: 6, choices: 3, desc: 'Choisis **1 totem** parmi 3.' },
  { id: 'pack_engrais', name: 'Sac d’engrais', art: 'fallen_leaf', cost: 4, choices: 3, desc: 'Choisis **1 engrais** parmi 3, répandu aussitôt.' },
  { id: 'pack_fruit', name: 'Panier rare', art: 'basket', cost: 4, choices: 3, desc: 'Choisis **1 fruit spécial** parmi 3, ajouté au verger.' },
  { id: 'pack_greffe', name: 'Trousse de ruses', art: 'toolbox', cost: 4, choices: 3, desc: 'Choisis **1 objet** parmi 3.' },
];

export const TROUPES: TroupeDef[] = [
  {
    id: 'empereur', name: 'Tamarins empereurs', species: 'Saguinus imperator', art: 'troupe_empereur',
    desc: 'La troupe des débuts. Aucun avantage, aucune contrainte.',
    setup: () => {},
  },
];

export const ALTITUDES: AltitudeDef[] = [
  { desc: 'Quotas **+15 %**.', quotaMult: 1.15 },
];
