import type { BossDef, BranchState, GameEvent, RunState } from '../core/types';
import { boardCells, deckCounts, destroyTile } from '../core/ops';
import { shuffle } from '../core/rng';
import type { Rand } from '../core/rng';

const WEB_SIZE = 5;
const RAZE_MAX = 3;

const lockCells = (b: BranchState, cells: number[]): void => {
  for (const cell of cells) if (b.board[cell]) b.board[cell]!.locked = true;
};

const bottomRow = (b: BranchState): number[] => Array.from({ length: b.rules.cols }, (_, c) => (b.rules.rows - 1) * b.rules.cols + c);

/** The web moves: the old fruits are freed, five others are caught. */
function spin(b: BranchState, rand: Rand): GameEvent[] {
  for (const t of b.board) if (t) delete t.locked;
  const cells = shuffle(rand, boardCells(b, (t) => !t.rotten)).slice(0, WEB_SIZE);
  lockCells(b, cells);
  return [{ t: 'bossAct', boss: 'mygale', cells, what: 'web' }];
}

/** `bossData.mute` holds the uid of the silent totem, -1 when there is none. */
function pickMute(run: RunState, b: BranchState, rand: Rand): GameEvent[] {
  if (run.totems.length === 0) {
    b.bossData.mute = -1;
    return [];
  }
  const slot = Math.floor(rand() * run.totems.length);
  b.bossData.mute = run.totems[slot].uid;
  return [{ t: 'bossAct', boss: 'hurleur', cells: [slot], what: 'mute' }];
}

function raze(b: BranchState): GameEvent[] {
  const razed = (b.bossData.razed as number | undefined) ?? 0;
  if (razed >= RAZE_MAX) return [];
  const cells = Array.from({ length: b.rules.rows }, (_, r) => r * b.rules.cols + razed);
  lockCells(b, cells);
  b.bossData.razed = razed + 1;
  return [{ t: 'bossAct', boss: 'deforestation', cells, what: 'raze' }];
}

export const BOSSES: BossDef[] = [
  {
    id: 'ocelot', name: 'Ocelot', art: 'leopard',
    desc: 'Les liens **en diagonale** sont interdits.',
    rules: (r) => { r.diagonals = false; },
  },
  {
    id: 'toucan', name: 'Toucan voleur', art: 'parrot',
    desc: 'Le fruit **le plus présent** du verger ne donne **ni Pulpe ni effet**.',
    onBranchStart: (run, b) => {
      const counts = deckCounts(run);
      b.bossData.kind = Object.entries(counts).sort((x, y) => y[1] - x[1])[0][0];
    },
    tileScores: (c, tile) => tile.kind !== c.branch.bossData.kind,
  },
  {
    id: 'fourmis', name: 'Fourmis légionnaires', art: 'ant',
    desc: 'Après chaque Cueillette, **2 fruits pourrissent** : ils ne se relient plus.',
    afterChain: (_run, b, _c, rand) => {
      const cells = shuffle(rand, boardCells(b, (t) => !t.rotten && !t.locked)).slice(0, 2);
      for (const cell of cells) b.board[cell]!.rotten = true;
      return [{ t: 'bossAct', boss: 'fourmis', cells, what: 'rot' }];
    },
  },
  {
    id: 'caiman', name: 'Caïman', art: 'crocodile',
    desc: 'La **rangée du bas** est sous l’eau : ses fruits sont bloqués.',
    // `usable` keeps previews and hand-built boards right; the flag also shields them from Balancers and explosions.
    usable: (_tile, cell, b) => Math.floor(cell / b.rules.cols) !== b.rules.rows - 1,
    onBranchStart: (_run, b) => lockCells(b, bottomRow(b)),
    afterChain: (_run, b) => lockCells(b, bottomRow(b)),
    afterToss: (_run, b) => lockCells(b, bottomRow(b)),
  },
  {
    id: 'harpie', name: 'Harpie féroce', art: 'eagle', minEtage: 2,
    desc: '**Une Cueillette de moins** par branche.',
    rules: (r) => { r.moves -= 1; },
  },
  {
    id: 'anaconda', name: 'Anaconda', art: 'snake', minEtage: 2,
    desc: 'Les chaînes de **moins de 5 fruits** ont un Zeste de **1**.',
    onScore: (c) => (c.length < 5 && c.zeste > 1 ? { zeste: 1 - c.zeste } : undefined),
  },
  {
    id: 'paresseux', name: 'Paresseux', art: 'sloth', minEtage: 2,
    desc: '**Pas de Balancer** dans cette branche.',
    rules: (r) => { r.tosses = 0; },
  },
  {
    id: 'hurleur', name: 'Singe hurleur', art: 'monkey', minEtage: 2,
    desc: 'À chaque Cueillette, un totem tiré au sort (désigné **avant** le coup) est **muet**.',
    totemMuted: (c, slot) => c.run.totems[slot]?.uid === c.branch.bossData.mute,
    onBranchStart: (run, b, rand) => pickMute(run, b, rand),
    afterChain: (run, b, _c, rand) => pickMute(run, b, rand),
  },
  {
    id: 'chauve_souris', name: 'Chauve-souris', art: 'bat', minEtage: 3,
    desc: 'Les fruits spéciaux **perdent leurs effets**.',
    noMods: true,
  },
  {
    id: 'pecari', name: 'Pécari', art: 'boar', minEtage: 3,
    desc: 'Le plateau **rétrécit** à 5×5.',
    rules: (r) => { r.cols = 5; r.rows = 5; },
  },
  {
    id: 'mygale', name: 'Mygale', art: 'spider', minEtage: 3,
    desc: '**5 fruits** sont pris dans sa toile (bloqués). La toile **se déplace** après chaque Cueillette.',
    onBranchStart: (_run, b, rand) => spin(b, rand),
    afterChain: (_run, b, _c, rand) => spin(b, rand),
  },
  {
    id: 'grenouille', name: 'Dendrobate', art: 'frog', minEtage: 4,
    desc: 'Le **premier fruit** de chaque chaîne est empoisonné : il **quitte le verger** pour toujours.',
    afterChain: (run, _b, c) => {
      const first = c.tiles[0];
      destroyTile(run, first.id);
      return [{ t: 'bossAct', boss: 'grenouille', cells: [c.path[0]], what: 'poison' }];
    },
  },
  {
    id: 'jaguar', name: 'Jaguar', art: 'tiger', minEtage: 4,
    desc: 'Une chaîne avec **moins de fruits** que la précédente marque **moitié moins**.',
    onScore: (c) => (c.prev && c.length < c.prev.length ? { pulpe: -c.pulpe / 2 } : undefined),
  },
  {
    id: 'braconnier', name: 'Le Braconnier', art: 'ninja', final: true,
    desc: 'Impossible de cueillir **deux fois de suite** le même fruit.',
    usable: (tile, _cell, b) => !b.last || tile.kind !== b.last.kind,
  },
  {
    id: 'deforestation', name: 'La Déforestation', art: 'carpentry_saw', final: true,
    desc: 'Après chaque Cueillette, la **colonne** debout la plus à gauche est rasée (bloquée), jusqu’à **3 colonnes**.',
    afterChain: (_run, b) => raze(b),
  },
  {
    id: 'secheresse', name: 'La Grande Sécheresse', art: 'cactus', final: true,
    desc: 'Tous les fruits comptent comme **niveau 1**.',
    flatLevels: true,
  },
];

