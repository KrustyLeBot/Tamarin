import { extremes } from './lines';
import type { Step } from './types';

const NBSP = ' ';
const label = (s: Step): string => `${s.line.axis === 'row' ? 'Ligne' : 'Colonne'} ${s.line.k + 1}`;
const plural = (c: number, one: string, many: string): string => (c > 1 ? many : one);
const ordinal = (j: number): string => (j === 0 ? '1er' : `${j + 1}e`);

/** One French sentence saying why the line forces its cells. */
export function explain(step: Step, n: number, clue: number[]): string {
  const head = `${label(step)}${NBSP}:`;
  switch (step.technique) {
    case 'zero':
      return `${head} aucun bloc, toute la ligne est vide.`;
    case 'exact':
      return `${head} les blocs et leurs espaces remplissent exactement la ligne.`;
    case 'complete':
      return `${head} tous les blocs sont posés, le reste est vide.`;
    case 'overlap': {
      const j = step.block ?? 0;
      const { left, right } = extremes(n, clue);
      const count = left[j] + clue[j] - right[j];
      if (clue.length === 1)
        return `${head} le bloc de ${clue[0]} couvre forcément ${count > 1 ? `les ${count} cases` : 'la case'} du milieu.`;
      return `${head} le ${ordinal(j)} bloc (${clue[j]}) couvre forcément ${count} ${plural(count, 'case', 'cases')}, où qu'il se place.`;
    }
    case 'advanced': {
      if (step.fill.length && step.empty.length) return `${head} en essayant chaque façon de placer les blocs, certaines cases sont toujours pleines, d'autres toujours vides.`;
      if (step.fill.length) return `${head} quelle que soit la façon de placer les blocs, ${plural(step.fill.length, 'cette case est', 'ces cases sont')} toujours ${plural(step.fill.length, 'pleine', 'pleines')}.`;
      return `${head} quelle que soit la façon de placer les blocs, ${plural(step.empty.length, 'cette case est', 'ces cases sont')} toujours ${plural(step.empty.length, 'vide', 'vides')}.`;
    }
  }
}
