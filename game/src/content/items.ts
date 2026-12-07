import type { ItemDef } from '../core/types';
import { addTile, destroyTile, editTile, levelUp, reshuffleBoard } from '../core/ops';
import { KINDS } from './kinds';

const ENGRAIS: ItemDef[] = KINDS.map((k) => ({
  id: `engrais_${k.id}`,
  name: `Engrais à ${k.name}`,
  desc: `Les **${k.plural}** gagnent **1 niveau** : +4 Pulpe par fruit et +1 Zeste par chaîne.`,
  art: k.art,
  family: 'engrais',
  cost: 3,
  target: 'none',
  where: 'any',
  use: (run) => levelUp(run, k.id),
}));

export const ITEMS: ItemDef[] = [
  ...ENGRAIS,
  {
    id: 'tornade', name: 'Tornade', art: 'tornado', family: 'ruse', cost: 3, target: 'none', where: 'branch',
    desc: 'Redistribue **tout le plateau**.',
    use: (run) => reshuffleBoard(run),
  },
  {
    id: 'bouture', name: 'Bouture', art: 'potted_plant', family: 'greffe', cost: 3, target: 'kind', where: 'any',
    desc: 'Ajoute **3 fruits** du type choisi au verger.',
    use: (run, use) => { for (let i = 0; i < 3; i++) addTile(run, use.kind!); },
  },
  {
    id: 'machette', name: 'Machette', art: 'axe', family: 'greffe', cost: 4, target: 'kind', where: 'any',
    desc: 'Retire **4 fruits** du type choisi du verger, pour toujours.',
    use: (run, use, rand) => {
      const ids = run.deck.filter((t) => t.kind === use.kind).map((t) => t.id);
      for (let i = 0; i < 4 && ids.length; i++) destroyTile(run, ids.splice(Math.floor(rand() * ids.length), 1)[0]);
    },
  },
  {
    id: 'pinceau', name: 'Pinceau', art: 'paintbrush', family: 'greffe', cost: 4, target: 'tiles', maxTiles: 3, where: 'branch',
    desc: 'Transforme jusqu’à **3 fruits** du plateau en le type du **premier choisi**, pour toujours.',
    use: (run, use) => {
      const cells = use.cells ?? [];
      const first = run.b!.board[cells[0]];
      if (!first) return;
      for (const cell of cells.slice(1)) {
        const t = run.b!.board[cell];
        if (t) editTile(run, t.id, (x) => { x.kind = first.kind; });
      }
    },
  },
];
