import type { BossDef } from '../core/types';
import { boardCells } from '../core/ops';
import { shuffle } from '../core/rng';

export const BOSSES: BossDef[] = [
  {
    id: 'ocelot', name: 'Ocelot', art: 'leopard',
    desc: 'Les liens **en diagonale** sont interdits.',
    rules: (r) => { r.diagonals = false; },
  },
  {
    id: 'toucan', name: 'Toucan voleur', art: 'parrot',
    desc: 'Le fruit le plus présent dans le verger ne donne **aucune Pulpe**.',
    onBranchStart: (run, b) => {
      const counts: Record<string, number> = {};
      for (const t of run.deck) counts[t.kind] = (counts[t.kind] ?? 0) + 1;
      b.bossData.kind = Object.entries(counts).sort((x, y) => y[1] - x[1])[0][0];
    },
    tileScores: (c, tile) => tile.kind !== c.branch.bossData.kind,
  },
  {
    id: 'fourmis', name: 'Fourmis légionnaires', art: 'ant',
    desc: 'Après chaque cueillette, **2 fruits pourrissent** : ils ne se relient plus.',
    afterChain: (_run, b, _c, rand) => {
      const cells = shuffle(rand, boardCells(b, (t) => !t.rotten && !t.locked)).slice(0, 2);
      for (const cell of cells) b.board[cell]!.rotten = true;
      return [{ t: 'bossAct', boss: 'fourmis', cells, what: 'rot' }];
    },
  },
  {
    id: 'caiman', name: 'Caïman', art: 'crocodile',
    desc: 'La **rangée du bas** est sous l’eau : ses fruits sont bloqués.',
    usable: (_tile, cell, b) => Math.floor(cell / b.rules.cols) !== b.rules.rows - 1,
  },
  {
    id: 'braconnier', name: 'Le Braconnier', art: 'ninja', final: true,
    desc: 'Impossible de cueillir **deux fois de suite** le même fruit.',
    usable: (tile, _cell, b) => !b.last || tile.kind !== b.last.kind,
  },
];
