// French one-line explanation of a solving step, shown by the hint.
import type { Step } from './techniques';

/** French typography: curly apostrophes, no-break space before : ; ! ?. */
const fr = (t: string): string => t.replace(/'/g, '’').replace(/ ([:;!?])/g, ' $1');

const list = (items: (number | string)[]): string =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}`;

export function houseName(h: number, demonstrative = false): string {
  const n = (h % 9) + 1;
  const kind = h < 9 ? 'ligne' : h < 18 ? 'colonne' : 'bloc';
  if (demonstrative) return h < 18 ? `cette ${kind}` : 'ce bloc';
  return `${h < 18 ? 'la' : 'le'} ${kind} ${n}`;
}

const nums = (houses: number[]): string => list(houses.map((h) => (h % 9) + 1));
const plural = (h: number): string => (h < 9 ? 'lignes' : h < 18 ? 'colonnes' : 'blocs');

export function explain(step: Step): string {
  const d = step.digits[0];
  const h = step.houses[0];
  switch (step.tech) {
    case 'naked-single':
      return fr(`Dans cette case, tous les autres chiffres sont exclus : c'est un ${d}.`);
    case 'hidden-single':
      return fr(`Dans ${houseName(h)}, le ${d} ne peut aller qu'à cet endroit.`);
    case 'pointing':
      return fr(`Dans ${houseName(h)}, le ${d} est aligné sur ${houseName(step.houses[1])} : on le retire des autres cases de ${houseName(step.houses[1], true)}.`);
    case 'claiming':
      return fr(`Dans ${houseName(h)}, le ${d} est enfermé dans ${houseName(step.houses[1])} : on le retire des autres cases de ${houseName(step.houses[1], true)}.`);
    case 'naked-pair':
    case 'naked-triple':
    case 'naked-quad': {
      const name = { 'naked-pair': 'Paire nue', 'naked-triple': 'Triplet nu', 'naked-quad': 'Quadruplet nu' }[step.tech];
      const k = { 'naked-pair': 'deux', 'naked-triple': 'trois', 'naked-quad': 'quatre' }[step.tech];
      return fr(`${name} dans ${houseName(h)} : ${list(step.digits)} ne peuvent aller que dans ces ${k} cases, on les retire des autres cases.`);
    }
    case 'hidden-pair':
    case 'hidden-triple':
    case 'hidden-quad': {
      const name = { 'hidden-pair': 'Paire cachée', 'hidden-triple': 'Triplet caché', 'hidden-quad': 'Quadruplet caché' }[step.tech];
      const k = { 'hidden-pair': 'deux', 'hidden-triple': 'trois', 'hidden-quad': 'quatre' }[step.tech];
      return fr(`${name} dans ${houseName(h)} : ${list(step.digits)} ne peuvent aller que dans ces ${k} cases, on y retire tous les autres chiffres.`);
    }
    case 'x-wing':
    case 'swordfish': {
      const n = step.tech === 'x-wing' ? 2 : 3;
      const base = step.houses.slice(0, n);
      const cover = step.houses.slice(n);
      return fr(`${n === 2 ? 'X-Wing' : 'Espadon'} sur le ${d} : dans les ${plural(base[0])} ${nums(base)}, le ${d} n'a de place que dans les ${plural(cover[0])} ${nums(cover)} ; on le retire du reste de ces ${plural(cover[0])}.`);
    }
    case 'xy-wing':
      return fr(`XY-Wing : l'une des deux ailes vaut forcément ${d}, quelle que soit la valeur du pivot. On retire le ${d} des cases qui voient les deux ailes.`);
    case 'xyz-wing':
      return fr(`XYZ-Wing : le pivot ou l'une des ailes vaut forcément ${d}. On retire le ${d} des cases qui voient les trois.`);
    case 'skyscraper':
      return fr(`Gratte-ciel sur le ${d} : l'une des deux cases libres contient forcément le ${d}. On le retire des cases qui voient les deux.`);
    case 'w-wing':
      return fr(`W-Wing : les deux cases ${step.digits[0]}/${step.digits[1]} sont reliées par une paire de ${step.digits[0]}, donc l'une porte le ${step.digits[1]}. On le retire des cases qui voient les deux.`);
    case 'colouring':
      return step.variant === 'wrap'
        ? fr(`Coloriage du ${d} : deux cases de même couleur se voient, cette couleur est donc fausse. On retire le ${d} de toutes ses cases.`)
        : fr(`Coloriage du ${d} : l'une des deux couleurs est forcément la bonne, et cette case voit les deux. On lui retire le ${d}.`);
  }
}

export { fr };
