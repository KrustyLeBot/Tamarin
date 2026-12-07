import { hex } from '../core/hex';
import { kindDef, totemDef } from '../core/registry';
import type { GameEvent } from '../core/types';
import type { AchievementCheck, AchievementDef } from '../meta/types';
import { SLOW_RIPEN } from './totem-kit';
import { KINDS } from './kinds';
import { TROUPES } from './meta';

type Of<T extends GameEvent['t']> = Extract<GameEvent, { t: T }>;

const of = <T extends GameEvent['t']>(c: AchievementCheck, t: T): Of<T>[] => c.events.filter((e): e is Of<T> => e.t === t);
const totals = (c: AchievementCheck): Of<'total'>[] => of(c, 'total');
const wonBranch = (c: AchievementCheck): boolean => c.events.some((e) => e.t === 'branchWon');
/** A predator branch was cleared by this very action. */
const wonBoss = (c: AchievementCheck): boolean => wonBranch(c) && c.run?.branch === 2;

const mostEaters = (c: AchievementCheck): number => Math.max(c.profile.stats.mostEaters, ...totals(c).map((t) => t.eaters));
const bestFeast = (c: AchievementCheck): number => Math.max(c.profile.stats.bestFeast, ...totals(c).map((t) => t.score));
const bestAltitude = (c: AchievementCheck): number => Math.max(-1, ...Object.values(c.profile.stats.troupeWins));

/** Kind of a fruit eaten during this action: the card is still in the verger. */
const kindOf = (c: AchievementCheck, tileId: number): string | undefined => c.run?.deck.find((t) => t.id === tileId)?.kind;
const eatenKinds = (c: AchievementCheck): string[] => of(c, 'eat').flatMap((e) => kindOf(c, e.tileId) ?? []);

const thousands = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');

interface Goal { id: string; name: string; n: number; art: string; wit: string }

const feast = ({ id, name, n, art, wit }: Goal): AchievementDef => ({
  id, name, art, desc: `Un festin de **${n} mangeurs** ou plus. ${wit}`.trim(), test: (c) => mostEaters(c) >= n,
});

const score = ({ id, name, n, art, wit }: Goal): AchievementDef => ({
  id, name, art, desc: `Un seul festin qui vaut **${thousands(n)} nectar**. ${wit}`.trim(), test: (c) => bestFeast(c) >= n,
});

export const ACHIEVEMENTS: AchievementDef[] = [
  // First steps
  { id: 'first_branch', name: 'Premier pas', art: 'footprints', desc: 'Franchis ta première branche.', test: wonBranch },
  feast({ id: 'feast_2', name: 'À deux, c’est mieux', n: 2, art: 'people_hugging', wit: 'Personne ne mange seul.' }),
  feast({ id: 'feast_3', name: 'Grand festin', n: 3, art: 'fork_and_knife_with_plate', wit: 'Toute la troupe à table.' }),
  { id: 'boss_1', name: 'Prédateur repoussé', art: 'shield', desc: 'Repousse ton premier Prédateur.', test: (c) => c.profile.stats.bossesBeaten >= 1 || wonBoss(c) },
  { id: 'etage_3', name: 'Prendre de la hauteur', art: 'leaf_fluttering_in_wind', desc: 'Atteins l’**étage 3**.', test: (c) => c.profile.stats.highestEtage >= 3 },
  { id: 'perfect_first', name: 'Coup de maître', art: 'bullseye', desc: 'Franchis une branche en **un seul jour**.', test: (c) => wonBranch(c) && c.run?.b?.day === 1 },
  { id: 'last_gasp', name: 'In extremis', art: 'face_with_peeking_eye', desc: 'Franchis une branche au **dernier jour**. Les doigts croisés comptent.', test: (c) => wonBranch(c) && c.run?.b?.daysLeft === 0 },

  // The festin
  feast({ id: 'feast_4', name: 'Banquet', n: 4, art: 'bottle_with_popping_cork', wit: 'Il faut des jumeaux ou un tamarin de plus.' }),
  feast({ id: 'feast_5', name: 'Bombance', n: 5, art: 'party_popper', wit: 'Même le Prédateur a faim.' }),
  score({ id: 'score_1k', name: 'Quatre chiffres', n: 1000, art: 'hundred_points', wit: '' }),
  score({ id: 'score_10k', name: 'Pluie de nectar', n: 10000, art: 'cloud_with_rain', wit: '' }),
  score({ id: 'score_100k', name: 'Rivière de nectar', n: 100000, art: 'water_wave', wit: 'Ça coule de source.' }),
  score({ id: 'score_1m', name: 'Le million', n: 1000000, art: 'gem_stone', wit: 'Les tamarins ne comptent plus, ils pèsent.' }),
  {
    id: 'rainbow_feast', name: 'Salade composée', art: 'green_salad', desc: 'Un festin de **3 types de fruits** différents.',
    test: (c) => new Set(eatenKinds(c)).size >= 3,
  },
  {
    id: 'mono_feast', name: 'Spécialité maison', art: 'sheaf_of_rice', desc: 'Un festin de **3 fruits du même type**.',
    test: (c) => {
      const kinds = eatenKinds(c);
      return kinds.length >= 3 && new Set(kinds).size === 1;
    },
  },
  {
    id: 'slow_fruit', name: 'Bon à cueillir', art: 'hourglass_not_done',
    desc: `Fais manger un fruit **lent** (${SLOW_RIPEN} jours de mûrissement ou plus) posé un jour plus tôt.`,
    test: (c) => {
      const placed = new Set(of(c, 'place').map((e) => e.tileId));
      return of(c, 'eat').some((e) => !placed.has(e.tileId) && kindDef(kindOf(c, e.tileId) ?? 'banane').ripen >= SLOW_RIPEN);
    },
  },
  {
    id: 'rest_feast', name: 'Digestion', art: 'bed', desc: 'Fais un festin un **jour de repos**, sans poser de fruit.',
    test: (c) => c.events.some((e) => e.t === 'rest') && totals(c).length > 0,
  },
  {
    id: 'rim_feast', name: 'Aux frontières', art: 'evergreen_tree', desc: 'Un festin de **2 mangeurs** ou plus, tous sur la **lisière**.',
    test: (c) => {
      const b = c.run?.b;
      const eats = of(c, 'eat');
      if (!b || eats.length < 2) return false;
      const h = hex(b.rules.radius);
      return eats.every((e) => h.dist(h.center, e.cell) === b.rules.radius);
    },
  },
  {
    id: 'overkill', name: 'Surpuissant', art: 'rocket', desc: 'Termine une branche avec **5 fois** le quota.',
    test: (c) => wonBranch(c) && !!c.run?.b && c.run.b.score >= 5 * c.run.b.quota,
  },

  // Predators
  { id: 'first_scare', name: 'Premier frisson', art: 'anxious_face_with_sweat', desc: 'Vois un tamarin **gelé** par un chasseur.', test: (c) => c.profile.stats.scares >= 1 },
  {
    id: 'win_frozen', name: 'Tête froide', art: 'snowflake', desc: 'Franchis une branche alors qu’un tamarin est **encore gelé**.',
    test: (c) => wonBranch(c) && !!c.run?.b?.tamarins.some((t) => t.scared > 0),
  },
  {
    id: 'no_toss', name: 'Sans filet', art: 'ninja', desc: 'Repousse un Prédateur **sans utiliser de Balancer**.',
    test: (c) => wonBoss(c) && c.run?.b?.tossesUsed === 0,
  },
  { id: 'boss_5', name: 'Chasseur de chasseurs', art: 'crossed_swords', desc: 'Repousse **5 Prédateurs** au total.', test: (c) => c.profile.stats.bossesBeaten >= 5 },
  { id: 'boss_25', name: 'Terreur de la jungle', art: 'skull', desc: 'Repousse **25 Prédateurs** au total.', test: (c) => c.profile.stats.bossesBeaten >= 25 },

  // Climbing
  { id: 'etage_5', name: 'Mi-canopée', art: 'tent', desc: 'Atteins l’**étage 5**.', test: (c) => c.profile.stats.highestEtage >= 5 },
  { id: 'etage_8', name: 'Sous la lune', art: 'full_moon', desc: 'Atteins l’**étage 8**, celui du dernier Prédateur.', test: (c) => c.profile.stats.highestEtage >= 8 },
  { id: 'first_climb', name: 'Au sommet !', art: 'mountain', desc: 'Gagne une **ascension**.', test: (c) => c.profile.stats.wins >= 1 },
  { id: 'win_3', name: 'Grimpeur confirmé', art: 'sports_medal', desc: 'Gagne **3 ascensions**.', test: (c) => c.profile.stats.wins >= 3 },
  { id: 'win_10', name: 'Seigneur de la canopée', art: 'military_medal', desc: 'Gagne **10 ascensions**.', test: (c) => c.profile.stats.wins >= 10 },
  { id: 'beyond', name: 'Plus haut que les nuages', art: 'sun_behind_cloud', desc: 'Atteins l’**étage 12** en continuant la montée.', test: (c) => c.profile.stats.endlessEtage >= 12 },
  { id: 'runs_10', name: 'Habitué de la forêt', art: 'deciduous_tree', desc: 'Termine **10 expéditions**.', test: (c) => c.profile.stats.runs >= 10 },

  // Altitudes and troupes
  { id: 'alt_2', name: 'Un peu d’altitude', art: 'hiking_boot', desc: 'Gagne une ascension à l’**altitude 2**.', test: (c) => bestAltitude(c) >= 2 },
  { id: 'alt_4', name: 'Air raréfié', art: 'wind_face', desc: 'Gagne une ascension à l’**altitude 4**.', test: (c) => bestAltitude(c) >= 4 },
  { id: 'alt_6', name: 'Mal des montagnes', art: 'nauseated_face', desc: 'Gagne une ascension à l’**altitude 6**.', test: (c) => bestAltitude(c) >= 6 },
  { id: 'alt_8', name: 'Le toit du monde', art: 'sparkles', desc: 'Gagne une ascension à l’**altitude 8**.', test: (c) => bestAltitude(c) >= 8 },
  {
    id: 'all_troupes', name: 'Toute la tribu', art: 'monkey_face', desc: `Gagne une ascension avec **chacune des ${TROUPES.length} troupes**.`,
    test: (c) => TROUPES.every((t) => (c.profile.stats.troupeWins[t.id] ?? -1) >= 0),
  },

  // Economy and building
  { id: 'balancer_30', name: 'Lanceur de fruits', art: 'baseball', desc: 'Utilise **30 Balancers** au total.', test: (c) => c.profile.stats.tosses >= 30 },
  { id: 'balancer_100', name: 'Jongleur', art: 'circus_tent', desc: 'Utilise **100 Balancers** au total.', test: (c) => c.profile.stats.tosses >= 100 },
  { id: 'noix_500', name: 'Petit pécule', art: 'chestnut', desc: 'Gagne **500 noix** au total.', test: (c) => c.profile.stats.noixEarned >= 500 },
  { id: 'noix_5000', name: 'Pactole', art: 'money_bag', desc: 'Gagne **5 000 noix** au total.', test: (c) => c.profile.stats.noixEarned >= 5000 },
  { id: 'rich_30', name: 'Écureuil prévoyant', art: 'coin', desc: 'Possède **30 noix** en même temps.', test: (c) => (c.run?.noix ?? 0) >= 30 },
  { id: 'five_totems', name: 'Le cercle complet', art: 'moai', desc: 'Possède **5 totems** en même temps.', test: (c) => (c.run?.totems.length ?? 0) >= 5 },
  { id: 'bought_10', name: 'Bon client', art: 'shopping_bags', desc: 'Achète **10 totems** en boutique.', test: (c) => c.profile.stats.totemsBought >= 10 },
  { id: 'sold_3', name: 'Brocanteur', art: 'money_with_wings', desc: 'Revends **3 totems**.', test: (c) => c.profile.stats.totemsSold >= 3 },
  { id: 'items_20', name: 'Bricoleur', art: 'toolbox', desc: 'Utilise **20 objets** au total.', test: (c) => c.profile.stats.itemsUsed >= 20 },
  { id: 'legend', name: 'Trouvaille légendaire', art: 'glowing_star', desc: 'Possède un totem **légendaire**.', test: (c) => !!c.run?.totems.some((t) => totemDef(t.id).rarity === 'legendaire') },
  { id: 'kind_level_5', name: 'Fruit surdoué', art: 'chart_increasing', desc: 'Amène un type de fruit au **niveau 5**.', test: (c) => Object.values(c.run?.kindLevels ?? {}).some((l) => l >= 5) },
  { id: 'deck_small', name: 'Taille de bonsaï', art: 'scissors', desc: 'Réduis ton verger à **14 fruits** ou moins.', test: (c) => !!c.run && c.run.deck.length > 0 && c.run.deck.length <= 14 },
  { id: 'deck_big', name: 'Verger tentaculaire', art: 'evergreen_tree', desc: 'Fais grandir ton verger jusqu’à **40 fruits**.', test: (c) => (c.run?.deck.length ?? 0) >= 40 },
  {
    id: 'fruit_salad', name: 'Salade de fruits', art: 'basket', desc: `Fais manger **100 fruits** de chacun des ${KINDS.length} types, toutes expéditions confondues.`,
    test: (c) => KINDS.every((k) => (c.profile.stats.kindCounts[k.id] ?? 0) >= 100),
  },

  // Daily climb
  { id: 'daily_1', name: 'Rendez-vous du jour', art: 'sunrise', desc: 'Termine un **défi du jour**.', test: (c) => c.profile.stats.dailyPlayed >= 1 },
  { id: 'daily_streak_3', name: 'Fidèle au poste', art: 'alarm_clock', desc: 'Joue le défi du jour **3 jours de suite**.', test: (c) => c.profile.daily.bestStreak >= 3 },
  { id: 'daily_streak_7', name: 'Semaine dans les arbres', art: 'palm_tree', desc: 'Joue le défi du jour **7 jours de suite**.', test: (c) => c.profile.daily.bestStreak >= 7 },

  // Secret
  { id: 's_bad_start', name: 'Chute libre', art: 'face_with_spiral_eyes', secret: true, desc: 'Perds ton expédition à l’**étage 1**. On ne glisse qu’une fois.', test: (c) => c.ended === 'lost' && c.run?.etage === 1 },
  { id: 's_777', name: 'Trois sept', art: 'slot_machine', secret: true, desc: 'Marque **777 nectar** d’un seul festin.', test: (c) => totals(c).some((t) => t.score === 777) },
  { id: 's_nibble', name: 'Petit mais costaud', art: 'mouse_face', secret: true, desc: 'Un **Grignotage** (un seul mangeur) qui vaut **500 nectar** ou plus.', test: (c) => totals(c).some((t) => t.eaters === 1 && t.score >= 500) },
  {
    id: 's_boom', name: 'Réaction en chaîne', art: 'collision', secret: true, desc: 'Fais **mûrir 2 fruits** ou plus d’un coup grâce à un fruit **Explosif**.',
    test: (c) => {
      const base = c.events.findIndex((e) => e.t === 'base');
      return base > 0 && c.events.slice(0, base).some((e) => e.t === 'ripen' && e.cells.length >= 2);
    },
  },
];
