import type { ItemDef, ItemUse, ModId, RunState } from '../core/types';
import { addTile, destroyTile, editTile, levelUp, reshuffleBoard } from '../core/ops';
import { KINDS } from './kinds';

const ENGRAIS: ItemDef[] = KINDS.map((k) => ({
  id: `engrais_${k.id}`,
  name: `Engrais à ${k.name}`,
  desc: `Les **${k.plural}** gagnent **1 niveau** : **+4 Pulpe** par fruit et **+1 Zeste** par chaîne.`,
  art: k.art,
  family: 'engrais',
  cost: 3,
  target: 'none',
  where: 'any',
  use: (run) => levelUp(run, k.id),
}));

function chosenCells(run: RunState, use: ItemUse, min: number, max: number): number[] {
  const board = run.b!.board;
  const cells = [...new Set(use.cells ?? [])];
  if (cells.length < min || cells.length > max) throw new Error(min === max ? `Choisis ${min} fruit${min > 1 ? 's' : ''}` : `Choisis ${min} à ${max} fruits`);
  for (const cell of cells) if (!board[cell]) throw new Error('Fruit introuvable');
  return cells;
}

function chosenKind(run: RunState, use: ItemUse): string {
  if (!use.kind || !run.kinds.includes(use.kind)) throw new Error('Choisis un type de fruit');
  return use.kind;
}

const MODS_TABLE: { id: string; name: string; mod: ModId; count: number; cost: number; art: string; hint: string }[] = [
  { id: 'dorure', name: 'Dorure', mod: 'dore', count: 2, cost: 3, art: 'sparkles', hint: '**Doré**' },
  { id: 'arrosoir', name: 'Arrosoir', mod: 'juteux', count: 3, cost: 3, art: 'potable_water', hint: '**Juteux**' },
  { id: 'piment', name: 'Piment', mod: 'epice', count: 2, cost: 3, art: 'fire', hint: '**Épicé**' },
  { id: 'glacon', name: 'Glaçon', mod: 'givre', count: 1, cost: 4, art: 'ice', hint: '**Givré**' },
  { id: 'jumelage', name: 'Jumelage', mod: 'jumeau', count: 2, cost: 3, art: 'two_hearts', hint: '**Jumeau**' },
  { id: 'petard', name: 'Pétard', mod: 'explosif', count: 1, cost: 4, art: 'bomb', hint: '**Explosif**' },
  { id: 'mue', name: 'Mue', mod: 'cameleon', count: 1, cost: 4, art: 'lizard', hint: '**Caméléon**' },
  { id: 'graine', name: 'Graine', mod: 'murissant', count: 2, cost: 3, art: 'seedling', hint: '**Mûrissant**' },
];

const APPLICATORS: ItemDef[] = MODS_TABLE.map((m) => ({
  id: m.id,
  name: m.name,
  desc: `Rend jusqu’à **${m.count} fruit${m.count > 1 ? 's' : ''}** du plateau ${m.hint}, pour toujours.`,
  art: m.art,
  family: 'greffe',
  cost: m.cost,
  target: 'tiles',
  maxTiles: m.count,
  where: 'branch',
  use: (run, use) => {
    for (const cell of chosenCells(run, use, 1, m.count)) {
      editTile(run, run.b!.board[cell]!.id, (t) => { t.mod = m.mod; });
    }
  },
}));

/** Keeps the verger able to fill the board after a removal. */
const roomFor = (run: RunState, n: number): boolean => run.deck.length - n >= run.base.cols * run.base.rows;

export const ITEMS: ItemDef[] = [
  ...ENGRAIS,
  {
    id: 'tornade', name: 'Tornade', art: 'tornado', family: 'ruse', cost: 3, target: 'none', where: 'branch',
    desc: 'Redistribue **tout le plateau**.',
    use: (run) => reshuffleBoard(run),
  },
  {
    id: 'sablier', name: 'Sablier', art: 'hourglass_not_done', family: 'ruse', cost: 5, target: 'none', where: 'branch',
    desc: '**+1 Cueillette** pour cette branche.',
    use: (run) => { run.b!.movesLeft += 1; },
  },
  {
    id: 'lance_pierre', name: 'Lance-pierre', art: 'rock', family: 'ruse', cost: 3, target: 'none', where: 'branch',
    desc: '**+2 Balancers** pour cette branche.',
    use: (run) => { run.b!.tossesLeft += 2; },
  },
  {
    id: 'seve_doree', name: 'Sève dorée', art: 'honey_pot', family: 'ruse', cost: 4, target: 'none', where: 'branch',
    desc: 'La **prochaine chaîne** marque **le double**.',
    use: (run) => { run.b!.nextX *= 2; },
  },
  {
    id: 'bouture', name: 'Bouture', art: 'potted_plant', family: 'greffe', cost: 3, target: 'kind', where: 'any',
    desc: 'Ajoute **3 fruits** du type choisi au verger.',
    use: (run, use) => {
      const kind = chosenKind(run, use);
      for (let i = 0; i < 3; i++) addTile(run, kind);
    },
  },
  {
    id: 'machette', name: 'Machette', art: 'axe', family: 'greffe', cost: 4, target: 'kind', where: 'any',
    desc: 'Retire **4 fruits** du type choisi du verger, pour toujours.',
    canUse: (run) => roomFor(run, 4),
    use: (run, use, rand) => {
      const kind = chosenKind(run, use);
      const ids = run.deck.filter((t) => t.kind === kind).map((t) => t.id);
      for (let i = 0; i < 4 && ids.length; i++) destroyTile(run, ids.splice(Math.floor(rand() * ids.length), 1)[0]);
    },
  },
  {
    id: 'pinceau', name: 'Pinceau', art: 'paintbrush', family: 'greffe', cost: 4, target: 'tiles', maxTiles: 3, where: 'branch',
    desc: 'Transforme jusqu’à **3 fruits** du plateau en le type du **premier choisi**, pour toujours.',
    use: (run, use) => {
      const cells = [...new Set(use.cells ?? [])];
      chosenCells(run, { cells }, 2, 3);
      const kind = run.b!.board[cells[0]]!.kind;
      for (const cell of cells.slice(1)) editTile(run, run.b!.board[cell]!.id, (t) => { t.kind = kind; });
    },
  },
  {
    id: 'elagage', name: 'Élagage', art: 'scissors', family: 'greffe', cost: 4, target: 'tiles', maxTiles: 3, where: 'branch',
    desc: 'Détruit jusqu’à **3 fruits** du plateau, pour toujours.',
    canUse: (run) => roomFor(run, 3),
    use: (run, use) => {
      for (const cell of chosenCells(run, use, 1, 3)) destroyTile(run, run.b!.board[cell]!.id);
    },
  },
  {
    id: 'clonage', name: 'Clonage', art: 'busts_in_silhouette', family: 'greffe', cost: 5, target: 'tiles', maxTiles: 1, where: 'branch',
    desc: 'Ajoute **2 copies** d’un fruit du plateau au verger.',
    use: (run, use) => {
      const src = run.b!.board[chosenCells(run, use, 1, 1)[0]]!;
      for (let i = 0; i < 2; i++) {
        const copy = addTile(run, src.kind, src.mod);
        if (src.bonus) editTile(run, copy.id, (t) => { t.bonus = src.bonus; });
      }
    },
  },
  ...APPLICATORS,
];
