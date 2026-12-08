// Logical solver: applies human techniques from the easiest tier up and records each deduction.
// Tier 1: saturation. Tier 2: "at least one bridge to each neighbour" bounds.
// Tier 3: isolation (never close a group). Tier 4: connectivity (a group's only way out).
import type { Grade, Puzzle } from './types';

export interface Step {
  tier: Grade;
  /** raise: the edge has at least `value` bridges; lower: at most `value`. */
  kind: 'raise' | 'lower';
  edge: number;
  value: number;
  /** Islands to highlight. */
  focus: number[];
  /** One line, French. */
  text: string;
}

export interface SolveResult {
  steps: Step[];
  lo: number[];
  hi: number[];
  solved: boolean;
  /** Hardest tier used (1 when nothing is needed). */
  grade: Grade;
}

const WORDS = ['aucune', 'une', 'deux', 'trois', 'quatre'];
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export function solve(p: Puzzle): SolveResult {
  const { islands, edges } = p;
  const inc: number[][] = islands.map(() => []);
  edges.forEach((e, i) => { inc[e.a].push(i); inc[e.b].push(i); });
  const lo = edges.map(() => 0);
  const hi = edges.map((e) => Math.min(2, islands[e.a].n, islands[e.b].n));
  const steps: Step[] = [];
  let grade: Grade = 1;

  const push = (s: Step) => {
    steps.push(s);
    if (s.tier > grade) grade = s.tier;
    if (s.kind === 'raise') lo[s.edge] = s.value;
    else hi[s.edge] = s.value;
  };
  const other = (e: number, i: number) => (edges[e].a === i ? edges[e].b : edges[e].a);

  const bounds = (partial: boolean): boolean => {
    let changed = false;
    islands.forEach((s, i) => {
      const open = inc[i].filter((e) => hi[e] > 0);
      let sumHi = 0;
      let sumLo = 0;
      for (const e of inc[i]) { sumHi += hi[e]; sumLo += lo[e]; }
      for (const e of inc[i]) {
        const raise = Math.min(s.n - (sumHi - hi[e]), hi[e]);
        const all = raise === hi[e];
        if (raise > lo[e] && (all || partial)) {
          const text = !all
            ? `Ce ${s.n} doit atteindre toutes ses voisines : au moins un pont vers celle-ci.`
            : open.length * 2 === s.n
              ? `Ce ${s.n} n’a que ${WORDS[open.length] ?? open.length} ${plural(open.length, 'voisine', 'voisines')} : deux ponts vers ${open.length === 1 ? 'elle' : 'chacune'}.`
              : `Ce ${s.n} a juste la place pour ${s.n} ponts : ils sont tous obligatoires.`;
          push({ tier: all ? 1 : 2, kind: 'raise', edge: e, value: raise, focus: [i, other(e, i)], text });
          changed = true;
          sumLo += raise - lo[e];
        }
      }
      for (const e of inc[i]) {
        const cap = Math.max(s.n - (sumLo - lo[e]), lo[e]);
        if (cap < hi[e]) {
          const text = cap === 0
            ? `Ce ${s.n} a déjà tous ses ponts : plus de pont ici.`
            : `Ce ${s.n} a déjà ${s.n - cap} ${plural(s.n - cap, 'pont', 'ponts')} ailleurs : au plus ${cap === 1 ? 'un' : cap} ici.`;
          push({ tier: 1, kind: 'lower', edge: e, value: cap, focus: [i, other(e, i)], text });
          changed = true;
        }
      }
    });
    return changed;
  };

  const crossings = (): boolean => {
    let changed = false;
    edges.forEach((e, i) => {
      if (lo[i] === 0) return;
      for (const c of e.crosses) {
        if (hi[c] > 0) {
          push({ tier: 1, kind: 'lower', edge: c, value: 0, focus: [edges[c].a, edges[c].b], text: 'Un pont déjà posé coupe le passage : aucun pont ici.' });
          changed = true;
        }
      }
    });
    return changed;
  };

  const groups = (extra = -1): number[] => {
    const root = islands.map((_, i) => i);
    const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])));
    edges.forEach((e, i) => {
      if (lo[i] + (i === extra ? 1 : 0) > 0) root[find(e.a)] = find(e.b);
    });
    return islands.map((_, i) => find(i));
  };

  const isolation = (): boolean => {
    let changed = false;
    edges.forEach((e, i) => {
      if (hi[i] <= lo[i]) return;
      const g = groups(i);
      const size = g.filter((r) => r === g[e.a]).length;
      if (size === islands.length) return;
      const sums = islands.map(() => 0);
      edges.forEach((f, j) => {
        const v = lo[j] + (j === i ? 1 : 0);
        sums[f.a] += v;
        sums[f.b] += v;
      });
      if (islands.every((s, k) => g[k] !== g[e.a] || sums[k] === s.n)) {
        push({ tier: 3, kind: 'lower', edge: i, value: lo[i], focus: [e.a, e.b], text: 'Relier ces deux îles fermerait un groupe, séparé des autres : pas de pont de plus ici.' });
        changed = true;
      }
    });
    return changed;
  };

  const connectivity = (): boolean => {
    const g = groups();
    const roots = new Set(g);
    if (roots.size === 1) return false;
    for (const r of roots) {
      const exits = edges.map((e, i) => i).filter((i) => hi[i] > lo[i] && (g[edges[i].a] === r) !== (g[edges[i].b] === r));
      if (exits.length === 1 && lo[exits[0]] === 0) {
        const e = exits[0];
        push({ tier: 4, kind: 'raise', edge: e, value: 1, focus: [edges[e].a, edges[e].b], text: 'Ce groupe d’îles n’a plus qu’une issue pour rejoindre les autres : il faut ce pont.' });
        return true;
      }
    }
    return false;
  };

  const rules = [() => bounds(false), crossings, () => bounds(true), isolation, connectivity];
  for (;;) {
    const before = steps.length;
    for (const rule of rules) {
      if (rule()) break;
    }
    if (steps.length === before) break;
  }
  const solved = edges.every((_, i) => lo[i] === hi[i]);
  return { steps, lo, hi, solved, grade };
}
