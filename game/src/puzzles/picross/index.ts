import type { PuzzleDef } from '../../hub/types';
import Play from './Play.svelte';

const puzzle: PuzzleDef = {
  id: 'picross',
  name: 'Picross',
  tagline: 'Des chiffres qui dessinent',
  art: 'artist_palette',
  color: 'var(--leaf)',
  difficulties: [
    { id: 'facile', name: 'Facile · 5 × 5' },
    { id: 'moyen', name: 'Moyen · 8 × 8' },
    { id: 'difficile', name: 'Difficile · 10 × 10' },
    { id: 'expert', name: 'Expert · 12 × 12' },
  ],
  rules: [
    'Les nombres au bord de chaque ligne et de chaque colonne donnent la longueur des blocs de cases pleines, dans l’ordre.',
    'Deux blocs sont toujours séparés par au moins une case vide.',
    'Remplis les cases certaines et marque d’une croix celles qui sont vides : le dessin apparaît.',
    'Glisse le doigt pour peindre toute une ligne d’un coup.',
  ],
  dailyDifficulty: (weekday) => (weekday === 1 || weekday === 2 ? 'facile' : weekday === 3 || weekday === 4 ? 'moyen' : weekday === 5 || weekday === 6 ? 'difficile' : 'expert'),
  Play,
};

export default puzzle;
