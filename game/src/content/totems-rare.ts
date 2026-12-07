import { editTile } from '../core/ops';
import { pick, stream } from '../core/rng';
import { REG } from '../core/registry';
import type { TotemDef } from '../core/types';
import { fr, num } from './totem-kit';

const GROWTH = 0.1;
const idole = (n: number): number => 1 + GROWTH * n;

export const RARES: TotemDef[] = [
  // Rules
  {
    id: 'longue_vue', name: 'Longue-vue', rarity: 'rare', cost: 9, art: 'magnifying_glass_tilted_left',
    desc: 'Les tamarins voient **1 case plus loin**.',
    rules: (r) => { r.sight += 1; },
  },
  {
    id: 'panier', name: 'Panier d’osier', rarity: 'rare', cost: 8, art: 'basket',
    desc: '**+1 fruit** en main.',
    rules: (r) => { r.hand += 1; },
  },
  {
    id: 'calendrier', name: 'Calendrier', rarity: 'rare', cost: 9, art: 'alarm_clock',
    desc: '**+1 jour** par branche.',
    unlock: 'first_climb',
    rules: (r) => { r.days += 1; },
  },
  {
    id: 'serre', name: 'Serre', rarity: 'rare', cost: 8, art: 'potted_plant',
    desc: 'Les fruits mûrissent **1 jour plus tôt**.',
    unlock: 'etage_5',
    ripen: (days) => days - 1,
  },
  // Retrigger
  {
    id: 'echo', name: 'Écho', rarity: 'rare', cost: 9, art: 'bell',
    desc: 'Le **premier fruit mangé** de chaque festin compte **deux fois**.',
    unlock: 'feast_5',
    retrigger: (_c, _e, index) => (index === 0 ? 1 : 0),
  },
  // Assortment
  {
    id: 'assortiment', name: 'Assortiment', rarity: 'rare', cost: 9, art: 'artist_palette',
    desc: 'Chaque **type de fruit différent** mangé après le premier : **×1,6 Zeste**.',
    unlock: 'rainbow_feast',
    onFeast: (c) => (c.kinds.length > 1 ? { xZeste: 1.6 ** (c.kinds.length - 1) } : undefined),
  },
  // Scaling counters
  {
    id: 'gardien', name: 'Gardien des festins', rarity: 'rare', cost: 8, art: 'trophy',
    desc: '**+1 Zeste** pour toujours à chaque **Grand festin** (3 mangeurs ou plus). (Compteur : **+{n}** Zeste.)',
    init: () => ({ n: 0 }),
    vars: (inst) => ({ n: num(inst, 'n') }),
    badge: (inst) => `+${num(inst, 'n')}`,
    onFeast: (_c, inst) => (num(inst, 'n') ? { zeste: num(inst, 'n') } : undefined),
    afterDay: (_run, day, inst) => {
      if (!day.feast || day.feast.eaters < 3) return;
      inst.data.n = num(inst, 'n') + 1;
      return { changed: true };
    },
  },
  {
    id: 'idole', name: 'Idole affamée', rarity: 'rare', cost: 9, art: 'moai',
    desc: 'Chaque festin ajoute **×0,1 Zeste** à tous les suivants. (Actuellement **×{x}**.)',
    unlock: 'beyond',
    init: () => ({ n: 0 }),
    vars: (inst) => ({ x: fr(idole(num(inst, 'n'))) }),
    badge: (inst) => `×${fr(idole(num(inst, 'n')))}`,
    onFeast: (_c, inst) => (num(inst, 'n') ? { xZeste: idole(num(inst, 'n')) } : undefined),
    afterDay: (_run, day, inst) => {
      if (!day.feast) return;
      inst.data.n = num(inst, 'n') + 1;
      return { changed: true };
    },
  },
  // Economy and verger
  {
    id: 'mine', name: 'Mine d’or', rarity: 'rare', cost: 8, art: 'pick',
    desc: 'Chaque festin de **3 mangeurs ou plus** rapporte **3 noix**.',
    unlock: 'noix_5000',
    afterDay: (_run, day) => (day.feast && day.feast.eaters >= 3 ? { noix: 3 } : undefined),
  },
  {
    id: 'alchimiste', name: 'Alchimiste', rarity: 'rare', cost: 8, art: 'alembic',
    desc: 'À la fin de chaque branche, un fruit **ordinaire** du verger devient **spécial** (mod au hasard), pour toujours.',
    unlock: 'deck_big',
    onBranchEnd: (run) => {
      const plain = run.deck.filter((t) => !t.mod);
      if (plain.length === 0) return;
      const rand = stream(run.rng, 'misc');
      const mod = pick(rand, [...REG.mods.keys()]);
      editTile(run, pick(rand, plain).id, (t) => { t.mod = mod; });
    },
  },
];
