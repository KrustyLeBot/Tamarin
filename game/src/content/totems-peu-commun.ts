import { levelUp } from '../core/ops';
import type { RunState, TotemDef } from '../core/types';
import { fr, modsActive, num, permanent, streakOf } from './totem-kit';

const paletteN = (run: RunState): number => (run.b ? new Set(run.b.kindsPlayed).size : 0);
const streak = (run: RunState): number => (run.b ? streakOf(run.b.kindsPlayed) : 0);

export const PEU_COMMUNS: TotemDef[] = [
  {
    id: 'glouton', name: 'Glouton', rarity: 'peu_commun', cost: 6, art: 'hippopotamus',
    desc: 'Gagne **+1 Zeste** pour toujours à chaque chaîne de **6 fruits ou plus**. (Actuellement **+{n}**.)',
    unlock: 'score_1k',
    init: () => ({ n: 0 }),
    vars: (inst) => ({ n: num(inst, 'n') }),
    badge: (inst) => `+${num(inst, 'n')}`,
    onScore: (_c, inst) => ({ zeste: num(inst, 'n') }),
    afterChain: (_run, c, inst) => {
      if (c.length < 6) return;
      inst.data.n = num(inst, 'n') + 1;
      return { changed: true };
    },
  },
  {
    id: 'rafle', name: 'Rafle', rarity: 'peu_commun', cost: 7, art: 'broom',
    desc: 'La chaîne emporte **tous les fruits de son type** du plateau : **×3 Zeste**.',
    unlock: 'perfect_first',
    onScore: (c) => (c.sweep ? { xZeste: 3 } : undefined),
  },
  {
    id: 'petite_main', name: 'Petite main', rarity: 'peu_commun', cost: 6, art: 'baby',
    desc: 'Les chaînes de **2 fruits** sont autorisées.',
    rules: (r) => { r.minChain = Math.min(r.minChain, 2); },
  },
  {
    id: 'roulette', name: 'Coup de chance', rarity: 'peu_commun', cost: 6, art: 'game_die',
    desc: '**1 chance sur 3** : **×3 Zeste**.',
    onScore: (c) => (c.rand && c.rand() < 1 / 3 ? { xZeste: 3 } : undefined),
  },
  {
    id: 'metronome', name: 'Métronome', rarity: 'peu_commun', cost: 6, art: 'drum',
    desc: 'Autant de fruits que la **chaîne précédente** de la branche : **×2 Zeste**.',
    onScore: (c) => (c.prev && c.prev.length === c.length ? { xZeste: 2 } : undefined),
  },
  {
    id: 'escalier', name: 'Escalier', rarity: 'peu_commun', cost: 6, art: 'chart_increasing',
    desc: 'Plus de fruits que la **chaîne précédente** de la branche : **×1,5 Zeste**.',
    onScore: (c) => (c.prev && c.length > c.prev.length ? { xZeste: 1.5 } : undefined),
  },
  {
    id: 'fil_a_plomb', name: 'Fil à plomb', rarity: 'peu_commun', cost: 7, art: 'straight_ruler',
    desc: '**Ligne droite** de 4 fruits ou plus : **×2,5 Zeste**.',
    onScore: (c) => (c.shape.straight && c.count >= 4 ? { xZeste: 2.5 } : undefined),
  },
  {
    id: 'liane', name: 'Liane', rarity: 'peu_commun', cost: 7, art: 'link',
    desc: '**Boucle** (6 fruits ou plus, le dernier touche le premier) : **×2,5 Zeste**.',
    unlock: 'loop',
    onScore: (c) => (c.shape.loop ? { xZeste: 2.5 } : undefined),
  },
  {
    id: 'quatre_coins', name: 'Quatre coins', rarity: 'peu_commun', cost: 7, art: 'four_leaf_clover',
    desc: 'Chaîne qui touche **un coin** du plateau : **×1,5 Zeste**. **Deux coins ou plus** : **×3 Zeste**.',
    unlock: 'score_10k',
    onScore: (c) => (c.shape.corners > 0 ? { xZeste: c.shape.corners === 1 ? 1.5 : 3 } : undefined),
  },
  {
    id: 'funambule', name: 'Funambule', rarity: 'peu_commun', cost: 7, art: 'circus_tent',
    desc: 'Chaîne **entièrement sur les bords** du plateau : **×2,5 Zeste**.',
    onScore: (c) => (c.shape.allEdge ? { xZeste: 2.5 } : undefined),
  },
  {
    id: 'dernier_souffle', name: 'Dernier souffle', rarity: 'peu_commun', cost: 7, art: 'wind_face',
    desc: '**Dernière Cueillette** de la branche : **×3 Zeste**.',
    unlock: 'last_gasp',
    onScore: (c) => (c.isLast ? { xZeste: 3 } : undefined),
  },
  {
    id: 'premier_de_cordee', name: 'Premier de cordée', rarity: 'peu_commun', cost: 6, art: 'mountain',
    desc: 'Le **premier fruit** de la chaîne compte **2 fois de plus**.',
    retrigger: (_c, _tile, index) => (index === 0 ? 2 : 0),
  },
  {
    id: 'chercheur_dor', name: 'Chercheur d’or', rarity: 'peu_commun', cost: 6, art: 'pick',
    desc: 'Chaque fruit **Doré** : **+2 noix** de plus et **+20 Pulpe**.',
    onTile: (_c, tile) => (tile.mod === 'dore' ? { noix: 2, pulpe: 20 } : undefined),
  },
  {
    id: 'sommelier', name: 'Sommelier', rarity: 'peu_commun', cost: 6, art: 'bottle_with_popping_cork',
    desc: 'Les fruits **Épicés** et **Givrés** comptent **une fois de plus**.',
    retrigger: (c, tile) => (modsActive(c) && (tile.mod === 'epice' || tile.mod === 'givre') ? 1 : 0),
  },
  {
    id: 'bonsai', name: 'Bonsaï', rarity: 'peu_commun', cost: 6, art: 'deciduous_tree',
    desc: '**+1 Zeste** par fruit **en dessous de 60** dans le verger. (Actuellement **+{n}**.)',
    vars: (_inst, run) => ({ n: Math.max(0, 60 - run.deck.length) }),
    badge: (_inst, run) => `+${Math.max(0, 60 - run.deck.length)}`,
    onScore: (c) => ({ zeste: Math.max(0, 60 - c.run.deck.length) }),
  },
  {
    id: 'verger_geant', name: 'Forêt primaire', rarity: 'peu_commun', cost: 6, art: 'palm_tree',
    desc: '**+2 Pulpe** par fruit du verger. (Actuellement **+{n}**.)',
    vars: (_inst, run) => ({ n: 2 * run.deck.length }),
    badge: (_inst, run) => `+${2 * run.deck.length}`,
    onScore: (c) => ({ pulpe: 2 * c.run.deck.length }),
  },
  {
    id: 'botaniste', name: 'Botaniste', rarity: 'peu_commun', cost: 7, art: 'magnifying_glass_tilted_left',
    desc: 'Après chaque Prédateur, le fruit **le plus cueilli** de l’expédition gagne **1 niveau**.',
    onBranchEnd: (run, _inst, wasBoss) => {
      if (!wasBoss) return;
      let best = '';
      let most = 0;
      for (const kind of run.kinds) {
        const n = run.stats.kindCounts[kind] ?? 0;
        if (n > most) {
          most = n;
          best = kind;
        }
      }
      if (best) levelUp(run, best);
      return { changed: true };
    },
  },
  {
    id: 'recycleur', name: 'Recycleur', rarity: 'peu_commun', cost: 6, art: 'recycling_symbol',
    desc: 'Chaque fruit jeté par un Balancer ajoute **+6 Pulpe** à la **prochaine chaîne**. (Actuellement **+{n}**.)',
    init: () => ({ n: 0 }),
    vars: (inst) => ({ n: 6 * num(inst, 'n') }),
    badge: (inst) => `+${6 * num(inst, 'n')}`,
    onScore: (_c, inst) => ({ pulpe: 6 * num(inst, 'n') }),
    onToss: (_run, tiles, inst) => {
      inst.data.n = num(inst, 'n') + tiles.length;
      return { changed: true };
    },
    afterChain: (_run, _c, inst) => {
      if (num(inst, 'n') === 0) return;
      inst.data.n = 0;
      return { changed: true };
    },
    onBranchStart: (_run, inst) => { inst.data.n = 0; },
  },
  {
    id: 'acrobate', name: 'Acrobate', rarity: 'peu_commun', cost: 6, art: 'performing_arts',
    desc: '**+1 Cueillette** et **−1 Balancer** par branche.',
    rules: (r) => { r.moves += 1; r.tosses -= 1; },
  },
  {
    id: 'rentier', name: 'Rentier', rarity: 'peu_commun', cost: 7, art: 'bank',
    desc: 'Plafond des intérêts **+5**.',
    unlock: 'noix_500',
    ...permanent((run) => { run.eco.interestCap += 5; }, (run) => { run.eco.interestCap -= 5; }),
  },
  {
    id: 'marchand', name: 'Marchand', rarity: 'peu_commun', cost: 6, art: 'shopping_bags',
    desc: 'Les relances coûtent **2 noix de moins**.',
    ...permanent(
      (run) => {
        run.eco.rerollBase -= 2;
        if (run.shop) run.shop.rerollCost = Math.max(0, run.shop.rerollCost - 2);
      },
      (run) => {
        run.eco.rerollBase += 2;
        if (run.shop) run.shop.rerollCost += 2;
      },
    ),
  },
  {
    id: 'collectionneur', name: 'Lanceur', rarity: 'peu_commun', cost: 6, art: 'baseball',
    desc: 'Gagne **+5 Pulpe** pour toujours à chaque **Balancer** utilisé. (Actuellement **+{n}**.)',
    unlock: 'balancer_30',
    init: () => ({ n: 0 }),
    vars: (inst) => ({ n: 5 * num(inst, 'n') }),
    badge: (inst) => `+${5 * num(inst, 'n')}`,
    onScore: (_c, inst) => ({ pulpe: 5 * num(inst, 'n') }),
    onToss: (_run, _tiles, inst) => {
      inst.data.n = num(inst, 'n') + 1;
      return { changed: true };
    },
  },
  {
    id: 'arc_en_ciel', name: 'Palette', rarity: 'peu_commun', cost: 7, art: 'artist_palette',
    desc: '**×0,5 Zeste** de plus par **type de fruit différent** déjà cueilli dans cette branche (départ ×1). (Actuellement **×{x}**.)',
    unlock: 'fruit_salad',
    vars: (_inst, run) => ({ x: fr(1 + 0.5 * paletteN(run)) }),
    badge: (_inst, run) => `×${fr(1 + 0.5 * paletteN(run))}`,
    onScore: (c) => {
      const n = new Set(c.branch.kindsPlayed).size;
      return n > 0 ? { xZeste: 1 + 0.5 * n } : undefined;
    },
  },
  {
    id: 'idee_fixe', name: 'Idée fixe', rarity: 'peu_commun', cost: 7, art: 'pushpin',
    desc: '**×0,4 Zeste** de plus par Cueillette **consécutive du même type** (retour à ×1 quand le type change). (Série en cours : **{n}**.)',
    vars: (_inst, run) => ({ n: streak(run) }),
    badge: (_inst, run) => `×${fr(1 + 0.4 * streak(run))}`,
    onScore: (c) => {
      const kinds = c.branch.kindsPlayed;
      let n = 0;
      for (let i = kinds.length - 1; i >= 0 && kinds[i] === c.kind; i--) n++;
      return n > 0 ? { xZeste: 1 + 0.4 * n } : undefined;
    },
  },
  {
    id: 'artificier', name: 'Artificier', rarity: 'peu_commun', cost: 6, art: 'firecracker',
    desc: 'Chaque fruit cueilli par une **explosion** : **+2 Zeste**.',
    onScore: (c) => ({ zeste: 2 * c.blasted.length }),
  },
  {
    id: 'jumelles', name: 'Jumelles', rarity: 'peu_commun', cost: 6, art: 'dna',
    desc: 'Chaque fruit **Jumeau** : **×1,3 Zeste**.',
    onTile: (_c, tile) => (tile.mod === 'jumeau' ? { xZeste: 1.3 } : undefined),
  },
  {
    id: 'pique_nique', name: 'Pique-nique', rarity: 'peu_commun', cost: 6, art: 'sandwich',
    desc: 'Chaîne de **5 fruits exactement** : **+60 Pulpe** et **+5 Zeste**.',
    onScore: (c) => (c.length === 5 ? { pulpe: 60, zeste: 5 } : undefined),
  },
];

