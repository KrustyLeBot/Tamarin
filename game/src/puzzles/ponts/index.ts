import type { PuzzleDef } from '../../hub/types';
import Play from './Play.svelte';

const def: PuzzleDef = {
  id: 'ponts',
  name: 'Ponts',
  tagline: 'Relie toutes les îles',
  art: 'water_wave',
  color: 'var(--pulpe)',
  difficulties: [
    { id: 'facile', name: 'Facile' },
    { id: 'moyen', name: 'Moyen' },
    { id: 'difficile', name: 'Difficile' },
    { id: 'expert', name: 'Expert' },
  ],
  rules: [
    'Chaque île porte un nombre : c’est le nombre de ponts qui doivent y aboutir.',
    'Les ponts sont droits, horizontaux ou verticaux, au plus deux entre deux mêmes îles, et ne se croisent jamais.',
    'Toutes les îles doivent finir reliées entre elles en un seul groupe.',
    'Glisse d’une île vers sa voisine (ou touche les deux) pour poser un pont : un, deux, puis aucun.',
  ],
  dailyDifficulty: (weekday) => (weekday === 0 ? 'expert' : weekday <= 2 ? 'facile' : weekday <= 4 ? 'moyen' : 'difficile'),
  Play,
};

export default def;
