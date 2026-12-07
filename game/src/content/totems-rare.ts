import { editTile } from '../core/ops';
import { REG, kindDef } from '../core/registry';
import { pick, shuffle, stream } from '../core/rng';
import type { RunState, TotemDef } from '../core/types';
import { fr, num } from './totem-kit';

const COUNT_PREFIX = 'n_';

const usurier = (run: RunState): number => Math.min(3, 1 + 0.05 * run.noix);

export const RARES: TotemDef[] = [
  {
    id: 'echo', name: 'Écho', rarity: 'rare', cost: 8, art: 'bell',
    desc: 'Le **dernier fruit** de la chaîne compte **2 fois de plus**.',
    unlock: 'chain_9',
    retrigger: (c, _tile, index) => (index === c.count - 1 ? 2 : 0),
  },
  {
    id: 'greffon', name: 'Greffon', rarity: 'rare', cost: 8, art: 'herb',
    desc: 'Les **{a}** et les **{b}** se relient entre eux.',
    init: (run, rand) => {
      const a = pick(rand, run.kinds);
      const others = run.kinds.filter((k) => k !== a);
      return { a, b: others.length ? pick(rand, others) : a };
    },
    vars: (inst) => ({ a: kindDef(inst.data.a as string).plural, b: kindDef(inst.data.b as string).plural }),
    link: (a, b, inst) => a === inst.data.a && b === inst.data.b,
  },
  {
    id: 'saut_de_puce', name: 'Saut de puce', rarity: 'rare', cost: 8, art: 'kangaroo',
    desc: 'Une fois par chaîne, elle peut **sauter par-dessus un fruit**.',
    unlock: 'straight_6',
    rules: (r) => { r.jumps += 1; },
  },
  {
    id: 'tout_ou_rien', name: 'Tout ou rien', rarity: 'rare', cost: 8, art: 'slot_machine',
    desc: '**×3 Zeste**, mais **−2 Cueillettes** par branche.',
    unlock: 'last_gasp',
    onScore: () => ({ xZeste: 3 }),
    rules: (r) => { r.moves -= 2; },
  },
  {
    id: 'fruit_defendu', name: 'Fruit défendu', rarity: 'rare', cost: 9, art: 'prohibited',
    desc: '**×3 Zeste**, sauf pour les chaînes de **{k}** (type tiré au sort au début de chaque branche).',
    init: (run, rand) => ({ k: pick(rand, run.kinds) }),
    vars: (inst) => ({ k: kindDef(inst.data.k as string).plural }),
    badge: (inst) => kindDef(inst.data.k as string).plural,
    onBranchStart: (run, inst, rand) => { inst.data.k = pick(rand, run.kinds); },
    onScore: (c, inst) => (c.kind !== inst.data.k ? { xZeste: 3 } : undefined),
  },
  {
    id: 'vieux_sage', name: 'Vieux sage', rarity: 'rare', cost: 9, art: 'owl',
    desc: 'Gagne **×0,25 Zeste** pour toujours par **Prédateur repoussé** (départ ×1). (Actuellement **×{x}**.)',
    unlock: 'boss_5',
    init: () => ({ n: 0 }),
    vars: (inst) => ({ x: fr(1 + 0.25 * num(inst, 'n')) }),
    badge: (inst) => `×${fr(1 + 0.25 * num(inst, 'n'))}`,
    onScore: (_c, inst) => (num(inst, 'n') > 0 ? { xZeste: 1 + 0.25 * num(inst, 'n') } : undefined),
    onBranchEnd: (_run, inst, wasBoss) => {
      if (!wasBoss) return;
      inst.data.n = num(inst, 'n') + 1;
      return { changed: true };
    },
  },
  {
    id: 'boa', name: 'Appétit d’ogre', rarity: 'rare', cost: 8, art: 'ogre',
    desc: '**×0,15 Zeste** de plus par fruit de la chaîne **au-delà du 4e**.',
    unlock: 'chain_16',
    onScore: (c) => (c.length > 4 ? { xZeste: 1 + 0.15 * (c.length - 4) } : undefined),
  },
  {
    id: 'pollinisation', name: 'Pollinisation', rarity: 'rare', cost: 9, art: 'honeybee',
    desc: 'À la fin de chaque branche, **2 fruits** du verger prennent le type **le plus cueilli** pendant celle-ci, pour toujours.',
    unlock: 'kind_level_5',
    onBranchStart: (_run, inst) => {
      for (const key of Object.keys(inst.data)) if (key.startsWith(COUNT_PREFIX)) delete inst.data[key];
    },
    afterChain: (_run, c, inst) => {
      const key = COUNT_PREFIX + c.kind;
      inst.data[key] = num(inst, key) + c.count;
    },
    onBranchEnd: (run, inst) => {
      let best = '';
      let most = 0;
      for (const kind of run.kinds) {
        const n = num(inst, COUNT_PREFIX + kind);
        if (n > most) {
          most = n;
          best = kind;
        }
      }
      if (!best) return;
      const others = run.deck.filter((t) => t.kind !== best).map((t) => t.id);
      for (const id of shuffle(stream(run.rng, 'misc'), others).slice(0, 2)) editTile(run, id, (t) => { t.kind = best; });
      return { changed: true };
    },
  },
  {
    id: 'alchimiste', name: 'Alchimiste', rarity: 'rare', cost: 8, art: 'alembic',
    desc: 'À la fin de chaque branche, un fruit **ordinaire** du verger devient **spécial** (mutation au hasard), pour toujours.',
    onBranchEnd: (run) => {
      const plain = run.deck.filter((t) => !t.mod);
      if (plain.length === 0) return;
      const rand = stream(run.rng, 'misc');
      const mod = pick(rand, [...REG.mods.keys()]);
      editTile(run, pick(rand, plain).id, (t) => { t.mod = mod; });
    },
  },
  {
    id: 'horloger', name: 'Horloger', rarity: 'rare', cost: 9, art: 'alarm_clock',
    desc: 'Chaque **3e chaîne** : **×4 Zeste**. (Compteur : **{n}/3**.)',
    unlock: 'runs_10',
    init: () => ({ n: 0 }),
    vars: (inst) => ({ n: num(inst, 'n') }),
    badge: (inst) => `${num(inst, 'n')}/3`,
    onScore: (_c, inst) => (num(inst, 'n') === 2 ? { xZeste: 4 } : undefined),
    afterChain: (_run, _c, inst) => {
      inst.data.n = (num(inst, 'n') + 1) % 3;
      return { changed: true };
    },
  },
  {
    id: 'usurier', name: 'Usurier', rarity: 'rare', cost: 8, art: 'money_with_wings',
    desc: '**×0,05 Zeste** de plus par **noix** possédée (max ×3). (Actuellement **×{x}**.)',
    unlock: 'rich_30',
    vars: (_inst, run) => ({ x: fr(usurier(run)) }),
    badge: (_inst, run) => `×${fr(usurier(run))}`,
    onScore: (c) => (c.run.noix > 0 ? { xZeste: usurier(c.run) } : undefined),
  },
];
