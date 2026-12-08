import type { PuzzleDef } from '../../hub/types';
import Play from './Play.svelte';

const sudoku: PuzzleDef = {
  id: 'sudoku',
  name: 'Sudoku',
  tagline: 'Le classique, grilles à solution unique',
  art: 'hundred_points',
  color: 'var(--pulpe)',
  difficulties: [
    { id: 'facile', name: 'Facile' },
    { id: 'moyen', name: 'Moyen' },
    { id: 'difficile', name: 'Difficile' },
    { id: 'expert', name: 'Expert' },
  ],
  rules: [
    'Remplis la grille pour que chaque ligne, chaque colonne et chaque bloc de 3×3 contienne une seule fois les chiffres de 1 à 9.',
    'Touche une case puis un chiffre, ou verrouille un chiffre (touche-le, ou appuie longuement) puis touche les cases où le poser.',
    'Le mode Notes sert à noter les candidats ; « Notes auto » les remplit pour toi. Un chiffre faux apparaît en rouge.',
    'Chaque grille a une seule solution, trouvable sans jamais deviner. Un indice t’explique la prochaine technique.',
  ],
  dailyDifficulty: (weekday) => (weekday === 1 || weekday === 2 ? 'facile' : weekday === 3 || weekday === 4 ? 'moyen' : weekday === 5 || weekday === 6 ? 'difficile' : 'expert'),
  Play,
};

export default sudoku;
