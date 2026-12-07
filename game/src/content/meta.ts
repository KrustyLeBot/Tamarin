import { INTEREST_CAP } from '../core/balance';
import { REG } from '../core/registry';
import { pick, shuffle } from '../core/rng';
import { makeTotem } from '../core/shop';
import type { AltitudeDef, PackDef, RunState, TroupeDef, UpgradeDef } from '../core/types';
import { KINDS } from './kinds';

export const UPGRADES: UpgradeDef[] = [
  { id: 'hamac', name: 'Hamac', art: 'bed', cost: 12, desc: '**+1 jour** par branche.', apply: (run) => { run.base.days += 1; } },
  {
    id: 'hamac_double', name: 'Hamac double', art: 'couch_and_lamp', cost: 18, requires: 'hamac',
    desc: '**+1 jour** de plus par branche.', apply: (run) => { run.base.days += 1; },
  },
  { id: 'catapulte', name: 'Catapulte', art: 'bow_and_arrow', cost: 8, desc: '**+1 Balancer** par branche.', apply: (run) => { run.base.tosses += 1; } },
  { id: 'grand_panier', name: 'Grand panier', art: 'bucket', cost: 10, desc: '**+1 fruit** en main.', apply: (run) => { run.base.hand += 1; } },
  {
    id: 'perchoir', name: 'Perchoir', art: 'palm_tree', cost: 10, unlock: 'etage_3',
    desc: 'Les tamarins voient **1 case plus loin** (3 cases).', apply: (run) => { run.base.sight += 1; },
  },
  { id: 'autel', name: 'Autel', art: 'moai', cost: 14, desc: '**+1 emplacement** de totem.', apply: (run) => { run.totemSlots += 1; } },
  {
    id: 'grand_autel', name: 'Grand autel', art: 'classical_building', cost: 20, requires: 'autel',
    desc: '**+1 emplacement** de totem de plus.', apply: (run) => { run.totemSlots += 1; },
  },
  { id: 'besace', name: 'Grande besace', art: 'backpack', cost: 6, desc: '**+1 emplacement** d’objet.', apply: (run) => { run.itemSlots += 1; } },
  { id: 'etal', name: 'Étal élargi', art: 'shopping_cart', cost: 8, desc: 'La boutique propose **1 article de plus**.', apply: (run) => { run.eco.shopSlots += 1; } },
  {
    id: 'coffre_fort', name: 'Coffre-fort', art: 'locked', cost: 8,
    desc: `Plafond des intérêts **+5** (${INTEREST_CAP} au départ).`, apply: (run) => { run.eco.interestCap += 5; },
  },
  {
    id: 'bon_reduction', name: 'Bon de réduction', art: 'ticket', cost: 10, desc: 'Tout coûte **1 noix de moins**.',
    apply: (run) => {
      run.eco.discount -= 1;
      // Offers already on the shelf follow.
      const shop = run.shop;
      if (!shop) return;
      for (const o of [...shop.offers, ...shop.packs, ...(shop.upgrade ? [shop.upgrade] : [])]) if (!o.sold) o.cost = Math.max(1, o.cost - 1);
    },
  },
  {
    id: 'relance_offerte', name: 'Relance offerte', art: 'counterclockwise_arrows_button', cost: 6,
    desc: 'La **première relance** de chaque boutique est gratuite.',
    apply: (run) => {
      run.eco.freeRerolls += 1;
      if (run.shop) run.shop.freeRerolls += 1;
    },
  },
];

export const PACKS: PackDef[] = [
  { id: 'pack_totem', name: 'Coffre à totems', art: 'package', cost: 6, choices: 3, desc: 'Choisis **1 totem** parmi 3.' },
  { id: 'pack_engrais', name: 'Sac d’engrais', art: 'fallen_leaf', cost: 4, choices: 3, desc: 'Choisis **1 engrais** parmi 3, répandu aussitôt.' },
  { id: 'pack_fruit', name: 'Panier rare', art: 'basket', cost: 4, choices: 3, desc: 'Choisis **1 fruit spécial** parmi 3, ajouté au verger.' },
  { id: 'pack_greffe', name: 'Trousse de ruses', art: 'toolbox', cost: 4, choices: 3, desc: 'Choisis **1 objet** (greffe ou ruse) parmi 3.' },
];

/** Rebuilds the verger from scratch: the troupes that change the kinds or their count start here. */
function restock(run: RunState, kinds: string[], perKind: number): void {
  run.kinds = kinds;
  run.kindLevels = {};
  run.deck = [];
  for (const kind of kinds) {
    run.kindLevels[kind] = 1;
    for (let i = 0; i < perKind; i++) run.deck.push({ id: run.nextId++, kind });
  }
}

const kindIds = (n: number): string[] => KINDS.slice(0, n).map((k) => k.id);

export const TROUPES: TroupeDef[] = [
  {
    id: 'empereur', name: 'Tamarins empereurs', species: 'Saguinus imperator', art: 'troupe_empereur',
    desc: 'La troupe des débuts. Aucun avantage, aucune contrainte.',
    setup: () => {},
  },
  {
    id: 'lion_dore', name: 'Tamarins-lions dorés', species: 'Leontopithecus rosalia', art: 'troupe_lion_dore', unlock: 'first_climb',
    desc: '**+10 noix**, **3 fruits Dorés** au hasard dans le verger, plafond des intérêts **8**.',
    setup: (run, rand) => {
      run.noix += 10;
      run.eco.interestCap = 8;
      for (const tile of shuffle(rand, [...run.deck]).slice(0, 3)) tile.mod = 'dore';
    },
  },
  {
    id: 'pinche', name: 'Pinchés à crête blanche', species: 'Saguinus oedipus', art: 'troupe_pinche', unlock: 'etage_5',
    desc: '**4 tamarins** au lieu de 3, mais ils ne voient qu’à **1 case**.',
    setup: (run) => {
      run.base.troupe = 4;
      run.base.sight = 1;
    },
  },
  {
    id: 'mains_dorees', name: 'Tamarins à mains dorées', species: 'Saguinus midas', art: 'troupe_mains_dorees', unlock: 'balancer_100',
    desc: '**2 tamarins** seulement, mais **4 fruits** en main et **+2 Balancers**.',
    setup: (run) => {
      run.base.troupe = 2;
      run.base.hand = 4;
      run.base.tosses += 2;
    },
  },
  {
    id: 'bicolore', name: 'Tamarins bicolores', species: 'Saguinus bicolor', art: 'troupe_bicolore', unlock: 'alt_2',
    desc: '**6 types** de fruits × **8 fruits**, chaque type commence au **niveau 2**.',
    setup: (run) => {
      restock(run, kindIds(6), 8);
      for (const kind of run.kinds) run.kindLevels[kind] = 2;
    },
  },
  {
    id: 'goeldi', name: 'Tamarins de Goeldi', species: 'Callimico goeldii', art: 'troupe_goeldi', unlock: 'feast_4',
    desc: '**Grande clairière** (61 cases, 8 rochers), **5 tamarins**, de l’**ananas** au verger, quotas **+30 %**.',
    setup: (run) => {
      restock(run, [...kindIds(4), 'ananas'], 5);
      run.base.radius = 4;
      run.base.rocks = 8;
      run.base.troupe = 5;
      run.flags.quotaMult = (run.flags.quotaMult ?? 1) * 1.3;
    },
  },
  {
    id: 'moustaches', name: 'Tamarins à moustaches', species: 'Saguinus mystax', art: 'troupe_moustaches', unlock: 'five_totems',
    desc: '**7 emplacements** de totem et un totem **commun** au hasard au départ, mais tout coûte **1 noix de plus**.',
    setup: (run, rand) => {
      run.totemSlots = 7;
      run.eco.discount += 1;
      const pool = [...REG.totems.values()].filter(
        (d) => d.rarity === 'commun' && !run.locked.includes(d.id) && (!d.kind || run.kinds.includes(d.kind)),
      );
      const def = pick(rand, pool);
      const inst = makeTotem(run, def.id, rand);
      run.totems.push(inst);
      def.onBuy?.(run, inst);
    },
  },
];

// Each step stacks on the previous ones.
export const ALTITUDES: AltitudeDef[] = [
  { desc: 'Quotas **+10 %**.', quotaMult: 1.1 },
  { desc: 'Récompense de branche **−1 noix**.', apply: (run) => { run.flags.rewardBonus = (run.flags.rewardBonus ?? 0) - 1; } },
  { desc: 'Quotas des Prédateurs **+20 %**.', apply: (run) => { run.flags.bossQuotaMult = (run.flags.bossQuotaMult ?? 1) * 1.2; } },
  { desc: '**Un Balancer** de moins.', apply: (run) => { run.base.tosses -= 1; } },
  { desc: `Plafond des intérêts **−2** (${INTEREST_CAP - 2} au départ).`, apply: (run) => { run.eco.interestCap = Math.max(0, run.eco.interestCap - 2); } },
  { desc: 'La boutique propose **1 article de moins**.', apply: (run) => { run.eco.shopSlots = Math.max(1, run.eco.shopSlots - 1); } },
  { desc: '**Un jour** de moins par branche.', apply: (run) => { run.base.days -= 1; } },
  { desc: 'Les fruits mûrissent **1 jour plus tard**.', apply: (run) => { run.base.ripen += 1; } },
];

