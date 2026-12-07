import { hex } from '../core/hex';
import { isEmpty } from '../core/field';
import { removeFruit } from '../core/ops';
import { pick } from '../core/rng';
import type { BossDef, BranchState, GameEvent } from '../core/types';
import { centerDist } from './totem-kit';

const ROCKS_MAX = 6;

const distToCenter = (b: BranchState, cell: number): number => {
  const h = hex(b.rules.radius);
  return h.dist(h.center, cell);
};

const cellsWhere = (b: BranchState, keep: (cell: number) => boolean): number[] => b.fruits.map((_f, cell) => cell).filter(keep);

/** Distance from a cell to the nearest tamarin. */
function nearestTamarin(b: BranchState, cell: number): number {
  const h = hex(b.rules.radius);
  return Math.min(...b.tamarins.map((t) => h.dist(cell, t.cell)));
}

const ripe = (b: BranchState, cell: number): boolean => {
  const f = b.fruits[cell];
  return !!f && f.wait === 0 && !f.rotten;
};

/** Takes the ripe fruit left the farthest from the troupe. */
function steal(run: Parameters<NonNullable<BossDef['afterDay']>>[0], b: BranchState): GameEvent[] {
  const loot = cellsWhere(b, (cell) => ripe(b, cell)).sort((a, c) => nearestTamarin(b, c) - nearestTamarin(b, a) || a - c)[0];
  if (loot === undefined) return [];
  removeFruit(run, loot);
  return [{ t: 'bossAct', boss: 'perroquet', cells: [loot], what: 'steal' }];
}

/** A ripe fruit nobody ate by the next night goes bad: it stays on its cell, as an obstacle. */
function rot(b: BranchState): GameEvent[] {
  const before = String(b.bossData.ripe ?? '').split(',').filter(Boolean).map(Number);
  const spoiled = before.filter((cell) => ripe(b, cell));
  for (const cell of spoiled) b.fruits[cell]!.rotten = true;
  b.bossData.ripe = cellsWhere(b, (cell) => ripe(b, cell)).join(',');
  return spoiled.length ? [{ t: 'bossAct', boss: 'moustique', cells: spoiled, what: 'rot' }] : [];
}

/** The web holds one green fruit back by a day. */
function web(b: BranchState, rand: () => number): GameEvent[] {
  const green = cellsWhere(b, (cell) => !!b.fruits[cell] && b.fruits[cell]!.wait > 0);
  if (green.length === 0) return [];
  const cell = pick(rand, green);
  b.fruits[cell]!.wait++;
  return [{ t: 'bossAct', boss: 'araignee', cells: [cell], what: 'web' }];
}

/** A tree falls: a new rock on a free cell away from the center. */
function fell(b: BranchState, rand: () => number): GameEvent[] {
  const felled = (b.bossData.felled as number | undefined) ?? 0;
  if (felled >= ROCKS_MAX) return [];
  const free = cellsWhere(b, (cell) => isEmpty(b, cell) && distToCenter(b, cell) >= 2);
  if (free.length === 0) return [];
  const cell = pick(rand, free);
  b.rocks[cell] = true;
  b.bossData.felled = felled + 1;
  return [{ t: 'bossAct', boss: 'deforestation', cells: [cell], what: 'rock' }];
}

export const BOSSES: BossDef[] = [
  // Hunters
  {
    id: 'ocelot', name: 'Ocelot', art: 'leopard',
    desc: 'Un **chasseur** rôde : il gèle un tamarin **2 jours**.',
    hunters: 1,
  },
  {
    id: 'jaguar', name: 'Jaguar', art: 'tiger', minEtage: 4, unlock: 'boss_1',
    desc: '**2 chasseurs** rôdent, chacun gèle un tamarin **2 jours**.',
    hunters: 2,
  },
  {
    id: 'anaconda', name: 'Anaconda', art: 'snake', minEtage: 2,
    desc: 'Un **chasseur** dont la morsure gèle **3 jours**.',
    hunters: 1,
    scare: 3,
  },
  // Placement
  {
    id: 'crocodile', name: 'Crocodile', art: 'crocodile',
    desc: 'La **lisière** de la clairière est **interdite** : aucun fruit n’y pousse.',
    canPlace: (b, cell) => distToCenter(b, cell) < b.rules.radius,
  },
  {
    id: 'fourmis', name: 'Fourmis rouges', art: 'ant', minEtage: 2,
    desc: 'Les cases **voisines d’un rocher** sont **interdites**.',
    canPlace: (b, cell) => !hex(b.rules.radius).nb[cell].some((n) => b.rocks[n]),
  },
  // Sight and ripening
  {
    id: 'harpie', name: 'Harpie', art: 'eagle', minEtage: 2,
    desc: 'Les tamarins ne voient qu’à **1 case**.',
    rules: (r) => { r.sight = 1; },
  },
  {
    id: 'paresseux', name: 'Paresseux', art: 'sloth',
    desc: 'Tout mûrit **1 jour plus tard**.',
    rules: (r) => { r.ripen += 1; },
  },
  // Thieves and rot
  {
    id: 'perroquet', name: 'Perroquet voleur', art: 'parrot', minEtage: 2,
    desc: 'Chaque nuit, il **emporte** le fruit mûr resté le **plus loin** des tamarins.',
    afterDay: (run, b) => steal(run, b),
  },
  {
    id: 'moustique', name: 'Moustiques', art: 'mosquito', minEtage: 3,
    desc: 'Un fruit mûr **resté une journée entière** sans être mangé **pourrit** : il reste, immangeable.',
    quotaMult: 0.85,
    afterDay: (_run, b) => rot(b),
  },
  {
    id: 'araignee', name: 'Araignée', art: 'spider', minEtage: 3,
    desc: 'Chaque nuit, sa toile **retarde d’un jour** un fruit encore vert.',
    afterDay: (_run, b, _day, rand) => web(b, rand),
  },
  // Scoring
  {
    id: 'chauve_souris', name: 'Chauve-souris', art: 'bat', minEtage: 2,
    desc: 'Les **mods** des fruits sont **sans effet**.',
    quotaMult: 0.85,
    noMods: true,
  },
  {
    id: 'iguane', name: 'Iguane', art: 'lizard', minEtage: 3,
    desc: 'Les **niveaux** des fruits sont **annulés** (tout compte au niveau 1).',
    flatLevels: true,
  },
  {
    id: 'grenouille', name: 'Grenouille', art: 'frog', minEtage: 2,
    desc: 'Un fruit mangé à **1 case du centre** ou moins ne donne **rien** (il compte comme mangeur).',
    fruitScores: (c, e) => centerDist(c, e.cell) > 1,
  },
  {
    id: 'hibou', name: 'Hibou', art: 'owl',
    desc: 'Chaque jour, **un totem** reste **muet**, à tour de rôle.',
    totemMuted: (c, slot) => c.run.totems.length > 1 && slot === c.day % c.run.totems.length,
  },

  // Étage 8
  {
    id: 'braconnier', name: 'Le Braconnier', art: 'ninja', final: true, minEtage: 8, quotaMult: 1.1,
    desc: '**2 chasseurs** dont les pièges gèlent **3 jours**.',
    hunters: 2,
    scare: 3,
  },
  {
    id: 'deforestation', name: 'La Déforestation', art: 'axe', final: true, minEtage: 8, quotaMult: 1.1,
    desc: 'Chaque jour, un **arbre tombe** : un nouveau **rocher** barre la clairière (6 au plus).',
    rules: (r) => { r.rocks += 2; },
    afterDay: (_run, b, _day, rand) => fell(b, rand),
  },
  {
    id: 'secheresse', name: 'La Grande Sécheresse', art: 'cactus', final: true, minEtage: 8, quotaMult: 1.1,
    desc: 'Tout mûrit **1 jour plus tard** et chaque festin perd **20 %** de son **Zeste**.',
    rules: (r) => { r.ripen += 1; },
    onScore: () => ({ xZeste: 0.8 }),
  },
];
