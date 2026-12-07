import { LEVEL_PULPE } from '../core/balance';
import { addTile, destroyTile, editTile, levelUp, removeFruit } from '../core/ops';
import { pick } from '../core/rng';
import type { ItemDef, ItemUse, ModId, RunState } from '../core/types';
import { KINDS } from './kinds';

/** Fewest fruits the verger may be thinned down to. */
export const MIN_VERGER = 8;

const ENGRAIS: ItemDef[] = KINDS.map((k) => ({
  id: `engrais_${k.id}`,
  name: `Engrais à ${k.name}`,
  desc: `Les **${k.plural}** gagnent **1 niveau** : **+${LEVEL_PULPE} Pulpe** par fruit.`,
  art: k.art,
  family: 'engrais',
  cost: 3,
  target: 'none',
  where: 'any',
  use: (run) => levelUp(run, k.id),
}));

/** Distinct hand slots chosen for an item, within `max`. */
function chosenHand(run: RunState, use: ItemUse, max: number): number[] {
  const hand = run.b!.hand;
  const slots = [...new Set(use.hand ?? [])];
  if (slots.length < 1 || slots.length > max) throw new Error(max === 1 ? 'Choisis 1 fruit' : `Choisis 1 à ${max} fruits`);
  for (const i of slots) if (!hand[i]) throw new Error('Fruit introuvable');
  return slots;
}

function chosenCells(use: ItemUse, max: number, valid: (cell: number) => boolean, what: string): number[] {
  const cells = [...new Set(use.cells ?? [])];
  if (cells.length < 1 || cells.length > max) throw new Error(max === 1 ? `Choisis 1 ${what}` : `Choisis 1 à ${max} ${what}s`);
  for (const cell of cells) if (!valid(cell)) throw new Error(`${what[0].toUpperCase()}${what.slice(1)} introuvable`);
  return cells;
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
  { id: 'rosee', name: 'Rosée', mod: 'precoce', count: 2, cost: 3, art: 'sunrise', hint: '**Précoce**' },
];

const GREFFES: ItemDef[] = MODS_TABLE.map((m) => ({
  id: m.id,
  name: m.name,
  desc: `Rend jusqu’à **${m.count} fruit${m.count > 1 ? 's' : ''}** de ta main ${m.hint}, pour toujours.`,
  art: m.art,
  family: 'greffe',
  cost: m.cost,
  target: 'hand',
  maxTargets: m.count,
  where: 'branch',
  use: (run, use) => {
    const ids = chosenHand(run, use, m.count).map((i) => run.b!.hand[i].id);
    for (const id of ids) editTile(run, id, (t) => { t.mod = m.mod; });
  },
}));

/** Kinds of the catalogue the verger does not grow yet. */
const missingKinds = (run: RunState): string[] => KINDS.map((k) => k.id).filter((id) => !run.kinds.includes(id));

const hasFruit = (run: RunState): boolean => !!run.b && run.b.fruits.some(Boolean);

const RUSES: ItemDef[] = [
  {
    id: 'soleil', name: 'Coup de soleil', art: 'sun_behind_cloud', family: 'ruse', cost: 4, target: 'none', where: 'branch',
    desc: '**Tous les fruits** de la clairière **mûrissent** aussitôt.',
    canUse: (run) => !!run.b && run.b.fruits.some((f) => f && f.wait > 0),
    use: (run) => {
      const cells: number[] = [];
      run.b!.fruits.forEach((f, cell) => {
        if (f && f.wait > 0) {
          f.wait = 0;
          cells.push(cell);
        }
      });
      return [{ t: 'ripen', cells }];
    },
  },
  {
    id: 'clepsydre', name: 'Clepsydre', art: 'hourglass_not_done', family: 'ruse', cost: 5, target: 'none', where: 'branch', unlock: 'last_gasp',
    desc: '**+2 jours** pour cette branche.',
    use: (run) => { run.b!.daysLeft += 2; },
  },
  {
    id: 'pioche', name: 'Pioche', art: 'pick', family: 'ruse', cost: 3, target: 'cells', maxTargets: 2, where: 'branch',
    desc: 'Retire jusqu’à **2 rochers** de la clairière.',
    canUse: (run) => !!run.b && run.b.rocks.some(Boolean),
    use: (run, use) => {
      const b = run.b!;
      for (const cell of chosenCells(use, 2, (c) => !!b.rocks[c], 'rocher')) b.rocks[cell] = false;
    },
  },
  {
    id: 'balai', name: 'Balai', art: 'broom', family: 'ruse', cost: 3, target: 'cells', maxTargets: 2, where: 'branch',
    desc: 'Retire jusqu’à **2 fruits** de la clairière (ils retournent à la défausse).',
    canUse: hasFruit,
    use: (run, use) => {
      const b = run.b!;
      for (const cell of chosenCells(use, 2, (c) => !!b.fruits[c], 'fruit')) removeFruit(run, cell);
    },
  },
  {
    id: 'seve_doree', name: 'Sève dorée', art: 'honey_pot', family: 'ruse', cost: 5, target: 'none', where: 'branch', unlock: 'score_1k',
    desc: 'Le **prochain festin** a son Zeste **×2**.',
    use: (run) => { run.b!.nextX = Math.max(run.b!.nextX, 2); },
  },
  {
    id: 'elagage', name: 'Élagage', art: 'scissors', family: 'ruse', cost: 4, target: 'hand', maxTargets: 2, where: 'branch',
    desc: `Détruit jusqu’à **2 fruits** de ta main, **pour toujours** (le verger garde au moins ${MIN_VERGER} fruits).`,
    canUse: (run) => run.deck.length > MIN_VERGER,
    use: (run, use) => {
      const slots = chosenHand(run, use, 2);
      if (run.deck.length - slots.length < MIN_VERGER) throw new Error(`Le verger doit garder ${MIN_VERGER} fruits`);
      for (const id of slots.map((i) => run.b!.hand[i].id)) destroyTile(run, id);
    },
  },
  {
    id: 'marcotte', name: 'Marcotte', art: 'seedling', family: 'ruse', cost: 5, target: 'hand', maxTargets: 1, where: 'branch', unlock: 'etage_3',
    desc: '**Copie** un fruit de ta main dans le verger (mod et bonus compris).',
    use: (run, use) => {
      const src = run.b!.hand[chosenHand(run, use, 1)[0]];
      const copy = addTile(run, src.kind, src.mod);
      if (src.bonus) editTile(run, copy.id, (t) => { t.bonus = src.bonus; });
    },
  },
  {
    id: 'berceuse', name: 'Berceuse', art: 'bell', family: 'ruse', cost: 4, target: 'none', where: 'branch',
    desc: '**Dégèle** tous les tamarins.',
    canUse: (run) => !!run.b && run.b.tamarins.some((t) => t.scared > 0),
    use: (run) => { for (const t of run.b!.tamarins) t.scared = 0; },
  },
  {
    id: 'torche', name: 'Torche', art: 'firecracker', family: 'ruse', cost: 4, target: 'none', where: 'branch', unlock: 'boss_1',
    desc: 'Les **chasseurs** quittent la clairière.',
    canUse: (run) => !!run.b && run.b.hunters.length > 0,
    use: (run) => {
      const b = run.b!;
      const cells = b.hunters.map((h) => h.cell);
      b.hunters = [];
      return [{ t: 'bossAct', boss: b.boss ?? '', cells, what: 'flee' }];
    },
  },
  {
    id: 'bouture', name: 'Bouture', art: 'herb', family: 'ruse', cost: 6, target: 'none', where: 'any', unlock: 'balancer_30',
    desc: 'Ajoute **3 fruits d’un type nouveau** (au hasard) au verger.',
    canUse: (run) => missingKinds(run).length > 0,
    use: (run, _use, rand) => {
      const kind = pick(rand, missingKinds(run));
      run.kinds.push(kind);
      run.kindLevels[kind] = 1;
      for (let i = 0; i < 3; i++) addTile(run, kind);
    },
  },
];

export const ITEMS: ItemDef[] = [...ENGRAIS, ...GREFFES, ...RUSES];
