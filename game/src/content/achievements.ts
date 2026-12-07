import { analyseShape } from '../core/board';
import { totemDef } from '../core/registry';
import type { GameEvent } from '../core/types';
import type { AchievementCheck, AchievementDef } from '../meta/types';
import { KINDS } from './kinds';
import { TROUPES } from './meta';

type Total = Extract<GameEvent, { t: 'total' }>;

const totals = (c: AchievementCheck): Total[] => c.events.filter((e): e is Total => e.t === 'total');
const wonBranch = (c: AchievementCheck): boolean => c.events.some((e) => e.t === 'branchWon');
/** A predator branch was cleared by this very action. */
const wonBoss = (c: AchievementCheck, id?: string): boolean =>
  wonBranch(c) && c.run?.branch === 2 && (!id || c.run.b?.boss === id);

const longest = (c: AchievementCheck): number => Math.max(c.profile.stats.longestChain, ...totals(c).map((t) => t.count));
const bestScore = (c: AchievementCheck): number => Math.max(c.profile.stats.bestChain, ...totals(c).map((t) => t.score));
const bestAltitude = (c: AchievementCheck): number => Math.max(-1, ...Object.values(c.profile.stats.troupeWins));

/** Cells of the chain just played, in order, rebuilt from the scoring events. */
const pathOf = (c: AchievementCheck): number[] =>
  c.events.flatMap((e) => (e.t === 'tile' && e.src.by === 'tile' && !e.again ? [e.cell] : []));

const shapeOf = (c: AchievementCheck) => {
  const rules = c.run?.b?.rules;
  const path = pathOf(c);
  return rules && path.length ? analyseShape(path, rules) : null;
};

interface Goal { id: string; name: string; n: number; art: string; wit: string }

const chain = ({ id, name, n, art, wit }: Goal): AchievementDef => ({
  id, name, art, desc: `Relie **${n} fruits** ou plus en une seule chaîne. ${wit}`.trim(), test: (c) => longest(c) >= n,
});

const thousands = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f');

const score = ({ id, name, n, art, wit }: Goal): AchievementDef => ({
  id, name, art, desc: `Une seule chaîne qui vaut **${thousands(n)} nectar**. ${wit}`.trim(), test: (c) => bestScore(c) >= n,
});

export const ACHIEVEMENTS: AchievementDef[] = [
  // Early
  { id: 'first_branch', name: 'Premier pas', art: 'footprints', desc: 'Franchis ta première branche.', test: wonBranch },
  chain({ id: 'chain_6', name: 'Première brassée', n: 6, art: 'basket', wit: 'Le panier déborde.' }),
  { id: 'boss_1', name: 'Prédateur repoussé', art: 'shield', desc: 'Repousse ton premier Prédateur.', test: (c) => c.profile.stats.bossesBeaten >= 1 || wonBoss(c) },
  { id: 'etage_3', name: 'Prendre de la hauteur', art: 'leaf_fluttering_in_wind', desc: 'Atteins l’**étage 3**.', test: (c) => c.profile.stats.highestEtage >= 3 },
  { id: 'perfect_first', name: 'Coup de maître', art: 'bullseye', desc: 'Franchis une branche en **une seule Cueillette**.', test: (c) => wonBranch(c) && c.run?.b?.moveIndex === 1 },
  { id: 'last_gasp', name: 'In extremis', art: 'face_with_peeking_eye', desc: 'Franchis une branche à ta **dernière Cueillette**. Les doigts croisés comptent.', test: (c) => wonBranch(c) && c.run?.b?.movesLeft === 0 },

  // Chains and scores
  chain({ id: 'chain_9', name: 'Panier garni', n: 9, art: 'handbag', wit: '' }),
  chain({ id: 'chain_12', name: 'Festin de roi', n: 12, art: 'crown', wit: 'On a vu plus grand que le ventre.' }),
  chain({ id: 'chain_16', name: 'Banquet royal', n: 16, art: 'trophy', wit: '' }),
  chain({ id: 'chain_20', name: 'Bombance', n: 20, art: 'party_popper', wit: 'Même le Prédateur a faim.' }),
  score({ id: 'score_1k', name: 'Quatre chiffres', n: 1000, art: 'hundred_points', wit: '' }),
  score({ id: 'score_10k', name: 'Pluie de nectar', n: 10000, art: 'cloud_with_rain', wit: '' }),
  score({ id: 'score_100k', name: 'Rivière de nectar', n: 100000, art: 'water_wave', wit: 'Ça coule de source.' }),
  score({ id: 'score_1m', name: 'Le million', n: 1000000, art: 'gem_stone', wit: 'Les tamarins ne comptent plus, ils pèsent.' }),
  { id: 'loop', name: 'Boucle bouclée', art: 'curly_loop', desc: 'Réussis une **boucle** : 6 fruits ou plus, le dernier touche le premier.', test: (c) => !!shapeOf(c)?.loop },
  { id: 'straight_6', name: 'Droit comme un I', art: 'straight_ruler', desc: 'Relie **6 fruits** en ligne droite.', test: (c) => { const s = shapeOf(c); return !!s?.straight && pathOf(c).length >= 6; } },
  { id: 'overkill', name: 'Surpuissant', art: 'rocket', desc: 'Termine une branche avec **5 fois** le quota.', test: (c) => wonBranch(c) && !!c.run?.b && c.run.b.score >= 5 * c.run.b.quota },

  // Climbing
  { id: 'etage_5', name: 'Mi-canopée', art: 'tent', desc: 'Atteins l’**étage 5**.', test: (c) => c.profile.stats.highestEtage >= 5 },
  { id: 'etage_8', name: 'Sous la lune', art: 'full_moon', desc: 'Atteins l’**étage 8**, celui du dernier Prédateur.', test: (c) => c.profile.stats.highestEtage >= 8 },
  { id: 'first_climb', name: 'Au sommet !', art: 'mountain', desc: 'Gagne une **ascension**.', test: (c) => c.profile.stats.wins >= 1 },
  { id: 'win_3', name: 'Grimpeur confirmé', art: 'sports_medal', desc: 'Gagne **3 ascensions**.', test: (c) => c.profile.stats.wins >= 3 },
  { id: 'win_10', name: 'Seigneur de la canopée', art: 'military_medal', desc: 'Gagne **10 ascensions**.', test: (c) => c.profile.stats.wins >= 10 },
  { id: 'beyond', name: 'Plus haut que les nuages', art: 'sun_behind_cloud', desc: 'Atteins l’**étage 12** en continuant la montée.', test: (c) => c.profile.stats.endlessEtage >= 12 },
  { id: 'runs_10', name: 'Habitué de la forêt', art: 'deciduous_tree', desc: 'Termine **10 expéditions**.', test: (c) => c.profile.stats.runs >= 10 },
  { id: 'boss_5', name: 'Chasseur de chasseurs', art: 'crossed_swords', desc: 'Repousse **5 Prédateurs** au total.', test: (c) => c.profile.stats.bossesBeaten >= 5 },
  { id: 'boss_25', name: 'Terreur de la jungle', art: 'skull', desc: 'Repousse **25 Prédateurs** au total.', test: (c) => c.profile.stats.bossesBeaten >= 25 },
  { id: 'final_braconnier', name: 'Braconnier braconné', art: 'ninja', desc: 'Repousse **Le Braconnier**.', test: (c) => wonBoss(c, 'braconnier') },
  { id: 'final_deforestation', name: 'Forêt sauvée', art: 'herb', desc: 'Repousse **La Déforestation**.', test: (c) => wonBoss(c, 'deforestation') },
  { id: 'final_secheresse', name: 'Il pleut enfin', art: 'umbrella_with_rain_drops', desc: 'Repousse **La Grande Sécheresse**.', test: (c) => wonBoss(c, 'secheresse') },

  // Altitudes and troupes
  { id: 'alt_2', name: 'Un peu d’altitude', art: 'hiking_boot', desc: 'Gagne une ascension à l’**altitude 2**.', test: (c) => bestAltitude(c) >= 2 },
  { id: 'alt_4', name: 'Air raréfié', art: 'wind_face', desc: 'Gagne une ascension à l’**altitude 4**.', test: (c) => bestAltitude(c) >= 4 },
  { id: 'alt_6', name: 'Mal des montagnes', art: 'nauseated_face', desc: 'Gagne une ascension à l’**altitude 6**.', test: (c) => bestAltitude(c) >= 6 },
  { id: 'alt_8', name: 'Le toit du monde', art: 'snowflake', desc: 'Gagne une ascension à l’**altitude 8**.', test: (c) => bestAltitude(c) >= 8 },
  {
    id: 'all_troupes', name: 'Toute la tribu', art: 'monkey_face', desc: 'Gagne une ascension avec **chacune des 7 troupes**.',
    test: (c) => TROUPES.every((t) => (c.profile.stats.troupeWins[t.id] ?? -1) >= 0),
  },

  // Economy and building
  { id: 'balancer_30', name: 'Lanceur de fruits', art: 'baseball', desc: 'Utilise **30 Balancers** au total.', test: (c) => c.profile.stats.tosses >= 30 },
  { id: 'balancer_100', name: 'Jongleur', art: 'circus_tent', desc: 'Utilise **100 Balancers** au total.', test: (c) => c.profile.stats.tosses >= 100 },
  { id: 'noix_500', name: 'Petit pécule', art: 'chestnut', desc: 'Gagne **500 noix** au total.', test: (c) => c.profile.stats.noixEarned >= 500 },
  { id: 'noix_5000', name: 'Pactole', art: 'money_bag', desc: 'Gagne **5 000 noix** au total.', test: (c) => c.profile.stats.noixEarned >= 5000 },
  { id: 'rich_30', name: 'Écureuil prévoyant', art: 'coin', desc: 'Possède **30 noix** en même temps.', test: (c) => (c.run?.noix ?? 0) >= 30 },
  { id: 'five_totems', name: 'Le cercle complet', art: 'moai', desc: 'Possède **5 totems** en même temps.', test: (c) => (c.run?.totems.length ?? 0) >= 5 },
  { id: 'legend', name: 'Trouvaille légendaire', art: 'glowing_star', desc: 'Possède un totem **légendaire**.', test: (c) => !!c.run?.totems.some((t) => totemDef(t.id).rarity === 'legendaire') },
  { id: 'kind_level_5', name: 'Fruit surdoué', art: 'sparkles', desc: 'Amène un type de fruit au **niveau 5**.', test: (c) => Object.values(c.run?.kindLevels ?? {}).some((l) => l >= 5) },
  { id: 'deck_small', name: 'Taille de bonsaï', art: 'scissors', desc: 'Réduis ton verger à **35 fruits** ou moins.', test: (c) => !!c.run && c.run.deck.length > 0 && c.run.deck.length <= 35 },
  { id: 'deck_big', name: 'Verger tentaculaire', art: 'evergreen_tree', desc: 'Fais grandir ton verger jusqu’à **80 fruits**.', test: (c) => (c.run?.deck.length ?? 0) >= 80 },
  {
    id: 'fruit_salad', name: 'Salade de fruits', art: 'green_salad', desc: 'Cueille **100 fruits** de chacun des 8 types, toutes expéditions confondues.',
    test: (c) => KINDS.every((k) => (c.profile.stats.kindCounts[k.id] ?? 0) >= 100),
  },

  // Secret
  { id: 's_bad_start', name: 'Chute libre', art: 'face_with_spiral_eyes', secret: true, desc: 'Perds ton expédition à l’**étage 1**. On ne glisse qu’une fois.', test: (c) => c.ended === 'lost' && c.run?.etage === 1 },
  { id: 's_777', name: 'Trois sept', art: 'slot_machine', secret: true, desc: 'Marque **777 nectar** d’un seul coup.', test: (c) => totals(c).some((t) => t.score === 777) },
  { id: 's_banane', name: 'Banana split', art: 'banana', secret: true, desc: 'Relie **8 bananes** ou plus en une seule chaîne.', test: (c) => totals(c).some((t) => t.kind === 'banane' && t.count >= 8) },
  { id: 's_tiny', name: 'Dernier carré', art: 'mouse_face', secret: true, desc: 'Réduis ton verger à **25 fruits** ou moins.', test: (c) => !!c.run && c.run.deck.length > 0 && c.run.deck.length <= 25 },
  { id: 's_dead_board', name: 'Mauvaise donne', art: 'tornado', secret: true, desc: 'Vois le plateau **redistribué** parce qu’aucune chaîne n’était possible.', test: (c) => c.events.some((e) => e.t === 'reshuffle') },
];
