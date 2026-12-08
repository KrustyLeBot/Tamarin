import type { PuzzleDef } from '../../hub/types';
import Play from './Play.svelte';

const puzzle: PuzzleDef = {
  id: 'binairo',
  name: 'Binairo',
  tagline: 'Deux couleurs, trois règles',
  art: 'full_moon',
  color: 'var(--gold)',
  difficulties: [
    { id: 'facile', name: 'Facile · 6\u00a0×\u00a06' },
    { id: 'moyen', name: 'Moyen · 8\u00a0×\u00a08' },
    { id: 'difficile', name: 'Difficile · 10\u00a0×\u00a010' },
    { id: 'expert', name: 'Expert · 12\u00a0×\u00a012' },
  ],
  rules: [
    'Remplis la grille avec des soleils et des lunes : jamais trois symboles identiques à la suite, ni en ligne ni en colonne.',
    'Chaque ligne et chaque colonne contient autant de soleils que de lunes.',
    'Deux lignes ne sont jamais identiques, et deux colonnes non plus.',
  ],
  dailyDifficulty: (weekday) => (weekday === 1 || weekday === 2 ? 'facile' : weekday === 3 || weekday === 4 ? 'moyen' : weekday === 5 || weekday === 6 ? 'difficile' : 'expert'),
  Play,
};

export default puzzle;
