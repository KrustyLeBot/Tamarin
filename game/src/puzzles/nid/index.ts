import type { PuzzleDef } from '../../hub/types';
import { LEVELS_PER_WORLD } from './levels';
import Play from './Play.svelte';

const nid: PuzzleDef = {
  id: 'nid',
  name: 'Le nid',
  tagline: 'Guide le tamarin jusqu’à son nid, une banane à la fois.',
  art: 'monkey_face',
  color: '#ffc94a',
  difficulties: [
    { id: 'sentier', name: 'Le sentier' },
    { id: 'rochers', name: 'Les rochers' },
    { id: 'ocelot', name: 'L’ocelot' },
    { id: 'meute', name: 'La meute' },
  ],
  rules: [
    'À chaque tour, pose une banane sur une case vide, ou attends.',
    'Le tamarin fait un pas vers la banane la plus proche, ou vers son nid s’il n’y en a plus. Il mange les bananes qu’il atteint.',
    'Les léopards font un pas vers lui. Piège ou léopard : perdu ; nid : gagné. Moins tu poses de bananes, plus tu gagnes d’étoiles.',
  ],
  // Predators from Sunday to Wednesday, a pack the rest of the week.
  dailyDifficulty: (weekday) => (weekday <= 3 ? 'ocelot' : 'meute'),
  count: () => LEVELS_PER_WORLD,
  Play,
};

export default nid;
