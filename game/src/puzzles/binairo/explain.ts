import { other, type LineRef, type Step } from './types';

const NBSP = ' ';
const one = (v: number): string => (v === 1 ? 'un soleil' : 'une lune');
const many = (v: number): string => (v === 1 ? 'soleils' : 'lunes');
const placed = (v: number): string => (v === 1 ? 'posés' : 'posées');
const label = (l: LineRef): string => `${l.axis === 'row' ? 'Ligne' : 'Colonne'} ${l.k + 1}`;
const lower = (l: LineRef): string => `la ${l.axis === 'row' ? 'ligne' : 'colonne'} ${l.k + 1}`;

/** One French sentence saying why the step is forced. */
export function explain(step: Step, n: number): string {
  const v = step.sets[0].v;
  const o = other(v);
  switch (step.technique) {
    case 'pair':
      return `Deux ${many(o)} côte à côte${NBSP}: les cases voisines sont forcément des ${many(v)}.`;
    case 'sandwich':
      return `Entre deux ${many(o)}, il faut ${one(v)}${NBSP}: sinon trois ${many(o)} d'affilée.`;
    case 'count':
      return `${label(step.line)}${NBSP}: les ${n / 2} ${many(o)} sont ${placed(o)}, le reste ne peut être que des ${many(v)}.`;
    case 'force':
      return `${label(step.line)}${NBSP}: avec ${one(o)} ici, aucune façon de finir ${lower(step.line)} sans trois d'affilée ou sans compte juste. C'est donc ${one(v)}.`;
    case 'unique':
      return `${label(step.twin!)} est complète${NBSP}: ${lower(step.line)} ne peut pas lui être identique, ces deux cases sont donc inversées.`;
  }
}
